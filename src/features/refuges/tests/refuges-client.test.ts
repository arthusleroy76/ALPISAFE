import { describe, expect, it, vi } from "vitest";
import { areaAroundCenter } from "@/features/refuges/logique/refuges";
import { createRefuges } from "@/features/refuges/donnees/refuges";

const provider = { enabled: true, url: "https://www.refuges.info" };
const area = areaAroundCenter({ lat: 45.9, lng: 6.9 });
/** Hébergement inventé, au centre de la zone. */
const body = {
  features: [{ geometry: { coordinates: [6.9, 45.9] }, properties: { id: 1, nom: "Refuge Fictif", type: { valeur: "refuge gardé" }, coord: { alt: 2000 }, places: { valeur: 10 }, etat: { valeur: "" }, lien: "https://www.refuges.info/point/1/" } }],
};
const replies = (...responses: Array<() => Response>) => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetcher = async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return responses[Math.min(calls.length, responses.length) - 1]();
  };
  return { calls, fetcher };
};
const ok = () => Response.json(body);

describe("demandes à refuges.info", () => {
  it("envoie une demande sans témoin, et ne la renvoie pas pour la même zone", async () => {
    const { calls, fetcher } = replies(ok);
    const refuges = createRefuges({ provider, fetcher, now: () => 5000 });
    const first = await refuges.list(area);
    expect(first).toMatchObject({ status: "ok", truncated: false, askedAt: 5000 });
    expect(first.status === "ok" && first.huts.map((hut) => hut.name)).toEqual(["Refuge Fictif"]);
    await refuges.list(area);
    expect(calls).toHaveLength(1);
    expect(calls[0].init).toMatchObject({ credentials: "omit", referrerPolicy: "origin" });
  });

  it("dit la panne, ne la retient pas, et n'invente aucune liste", async () => {
    const { calls, fetcher } = replies(() => new Response("", { status: 500 }), ok);
    const refuges = createRefuges({ provider, fetcher });
    expect(await refuges.list(area)).toEqual({ status: "failed" });
    expect(await refuges.list(area)).toMatchObject({ status: "ok" });
    expect(calls).toHaveLength(2);
  });

  it("une réponse illisible ou injoignable est une panne", async () => {
    expect(await createRefuges({ provider, fetcher: async () => Response.json({}) }).list(area)).toEqual({ status: "failed" });
    expect(await createRefuges({ provider, fetcher: async () => { throw new TypeError("réseau"); } }).list(area)).toEqual({ status: "failed" });
  });

  it("lit une fiche à la demande", async () => {
    const { calls, fetcher } = replies(ok);
    const refuges = createRefuges({ provider, fetcher });
    expect(await refuges.details(1)).toMatchObject({ status: "ok", hut: { name: "Refuge Fictif" } });
    await refuges.details(1);
    expect(calls.map((call) => new URL(call.url).searchParams.get("id"))).toEqual(["1"]);
    expect(await createRefuges({ provider, fetcher: async () => Response.json({ features: [] }) }).details(2)).toEqual({ status: "failed" });
  });

  it("coupé, rien ne part", async () => {
    const { calls, fetcher } = replies(ok);
    const refuges = createRefuges({ provider: { enabled: false, url: "off" }, fetcher });
    expect(await refuges.list(area)).toEqual({ status: "failed" });
    expect(await refuges.details(1)).toEqual({ status: "failed" });
    expect(await refuges.comments(1)).toEqual({ status: "failed" });
    expect(calls).toHaveLength(0);
  });

  it("lit les commentaires dans une demande séparée de la fiche", async () => {
    const commented = { 0: { id_point: 1, id_commentaire: 7, date_commentaire: "2026-05-02 10:00:00+02", texte_commentaire: "Bon accueil", auteur_commentaire: "Quelqu'un" }, copyright: "refuges.info" };
    const { calls, fetcher } = replies(() => Response.json(commented));
    const refuges = createRefuges({ provider, fetcher });
    expect(await refuges.comments(1)).toMatchObject({ status: "ok", truncated: false, comments: [{ id: 7, text: "Bon accueil", author: "Quelqu'un", day: "2026-05-02" }] });
    expect(new URL(calls[0].url).pathname).toBe("/api/commentaires");
  });

  it("une panne des commentaires ne dit rien de la fiche", async () => {
    const refuges = createRefuges({ provider, fetcher: async () => new Response("", { status: 500 }) });
    expect(await refuges.comments(1)).toEqual({ status: "failed" });
  });
});

describe("période déclarée, lue chez Overpass par le relais du serveur", () => {
  const overpass = { enabled: true, url: "https://overpass-api.de/api/interpreter" };
  const relayed = (data: unknown) => Response.json({ status: "ok", data });
  const hut = { name: "Refuge Fictif", kind: "Refuge gardé", lat: 45.9, lng: 6.9 };
  const found = () => relayed({ elements: [{ type: "node", id: 9, lat: 45.9, lon: 6.9, timestamp: "2025-01-02T00:00:00Z", tags: { tourism: "alpine_hut", name: "Refuge Fictif" } }] });

  it("demande sans témoin, rapproche, et garde la réponse le temps de la page", async () => {
    const { calls, fetcher } = replies(found);
    const refuges = createRefuges({ provider, overpass, fetcher });
    expect(await refuges.opening(hut)).toMatchObject({ status: "ok", match: { id: 9 } });
    await refuges.opening(hut);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("/api/osm?kind=refuge-opening&lat=45.9&lng=6.9");
    expect(calls[0].init).toMatchObject({ credentials: "same-origin" });
  });

  it("dit la panne ou le délai dépassé, sans les retenir", async () => {
    const { calls, fetcher } = replies(() => Response.json({ status: "busy" }, { status: 429 }), () => Response.json({ status: "failed" }, { status: 502 }), found);
    const refuges = createRefuges({ provider, overpass, fetcher });
    expect(await refuges.opening(hut)).toEqual({ status: "failed" });
    expect(await refuges.opening(hut)).toEqual({ status: "failed" });
    expect(await refuges.opening(hut)).toMatchObject({ status: "ok" });
    expect(calls).toHaveLength(3);
  });

  it("un morceau de code qui ne se charge pas est une panne, pas une attente sans fin", async () => {
    vi.resetModules();
    vi.doMock("@/features/refuges/logique/opening", () => {
      throw new Error("chunk");
    });
    const { createRefuges: create } = await import("@/features/refuges/donnees/refuges");
    const { calls, fetcher } = replies(found);
    expect(await create({ provider, overpass, fetcher }).opening(hut)).toEqual({ status: "failed" });
    expect(calls).toHaveLength(0);
    vi.doUnmock("@/features/refuges/logique/opening");
    vi.resetModules();
  });

  it("aucun objet n'est pas une panne ; Overpass coupé, rien ne part", async () => {
    const empty = replies(() => relayed({ elements: [] }));
    expect(await createRefuges({ provider, overpass, fetcher: empty.fetcher }).opening(hut)).toMatchObject({ status: "ok", match: null });
    const off = replies(found);
    expect(await createRefuges({ provider, overpass: { enabled: false, url: "" }, fetcher: off.fetcher }).opening(hut)).toEqual({ status: "failed" });
    expect(off.calls).toHaveLength(0);
  });
});
