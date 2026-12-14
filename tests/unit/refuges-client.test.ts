import { describe, expect, it } from "vitest";
import { areaAroundCenter } from "@/domain/refuges/refuges";
import { createRefuges } from "@/lib/refuges";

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
    const commented = {
      features: [{ geometry: { coordinates: [6.9, 45.9] }, properties: { id: 1, nom: "Refuge Fictif", commentaires: [{ id: 7, texte: "Bon accueil", auteur: "Quelqu'un" }] } }],
    };
    const { calls, fetcher } = replies(() => Response.json(commented));
    const refuges = createRefuges({ provider, fetcher });
    expect(await refuges.comments(1)).toMatchObject({ status: "ok", truncated: false, comments: [{ id: 7, text: "Bon accueil", author: "Quelqu'un" }] });
    expect(new URL(calls[0].url).searchParams.get("detail")).toBe("fiche");
  });

  it("une panne des commentaires ne dit rien de la fiche", async () => {
    const refuges = createRefuges({ provider, fetcher: async () => new Response("", { status: 500 }) });
    expect(await refuges.comments(1)).toEqual({ status: "failed" });
  });
});
