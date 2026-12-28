import { describe, expect, it, vi } from "vitest";
import { traceBounds } from "@/features/zones-protegees/logique/zones";
import { createZones } from "@/features/zones-protegees/donnees/zones";

const line = (...points: Array<[number, number]>) => [{ points: points.map(([lon, lat]) => ({ lon, lat })) }];
/** Entre France et Suisse : les deux services sont interrogés. */
const TRACE = line([6.86123, 46.00456], [6.95, 46.049]);
const square = (lng: number, lat: number, half = 0.01) => ({
  type: "MultiPolygon",
  coordinates: [[[[lng - half, lat - half], [lng + half, lat - half], [lng + half, lat + half], [lng - half, lat + half], [lng - half, lat - half]]]],
});
const chZone = (id: number, kanton: string | null, lng = 6.95, properties: Record<string, unknown> = {}) => ({
  featureId: id, geometry: square(lng, 46.049),
  properties: { wrz_name: `Zone ${id}`, kanton, schutzs_fr: "recommandée", best_fr: "Règle fictive.", schutzzeit: "01.12. - 15.04.", url_kanton: null, ...properties },
});
const frZone = (id_mnhn: string, nom: string, id_local = "x", lng = 6.86123) => ({
  id: `z.${id_mnhn}`, geometry: square(lng, 46.00456), properties: { id_mnhn, id_local, nom, url: `https://inpn.mnhn.fr/espace/protege/${id_mnhn}` },
});

type Answers = { ch?: unknown; rnn?: unknown; rnc?: unknown; pn?: unknown };
const off = { enabled: false, url: "off" };
const fetcherFor = (answers: Answers) =>
  vi.fn(async (input: string) => {
    const url = new URL(input);
    const tranquillity = url.searchParams.get("layers") === "all:ch.bafu.wrz-wildruhezonen_portal";
    const key = (url.hostname === "api3.geo.admin.ch" ? (tranquillity ? "ch" : "autre") : url.pathname.split("/").pop()) as keyof Answers;
    const body = answers[key] ?? (url.hostname === "api3.geo.admin.ch" ? { results: [] } : { type: "FeatureCollection", features: [] });
    return body instanceof Response ? body.clone() : Response.json(body);
  });
const provider = {
  ch: { enabled: true, url: "https://api3.geo.admin.ch/rest/services" }, fr: { enabled: true, url: "https://apicarto.ign.fr/api" },
  frWfs: off, vorarlberg: off, bolzano: off, spain: off,
};
const ask = (answers: Answers, segments = TRACE) => {
  const fetcher = fetcherFor(answers);
  return createZones({ provider, fetcher }).find(segments).then((answer) => ({ answer, urls: fetcher.mock.calls.map(([url]) => url) }));
};

describe("rectangle envoyé", () => {
  it("est arrondi au centième de degré vers l'extérieur : il contient toute la trace, pas ses points", () => {
    expect(traceBounds(TRACE)).toEqual([6.86, 46, 6.95, 46.05]);
    expect(traceBounds([])).toBeNull();
  });
});

describe("zones protégées", () => {
  it("demande le seul rectangle, sans les points de la trace", async () => {
    const { urls } = await ask({});
    expect(urls).toHaveLength(6);
    expect(urls.join(" ")).not.toContain("6.86123");
    expect(urls.join(" ")).not.toContain("46.00456");
    expect(urls.find((url) => url.includes("geo.admin"))).toContain("geometry=6.86%2C46%2C6.95%2C46.05");
  });

  it("n'interroge pas un pays que le rectangle n'atteint pas, et le dit", async () => {
    const { answer, urls } = await ask({}, line([13.5, 47.5], [13.6, 47.6]));
    expect(urls).toEqual([]);
    expect(answer["ch-tranquillite"].status).toBe("outside");
    expect(answer["fr-mnhn"].status).toBe("outside");
  });

  it("garde les seules zones que le tracé touche, avec statut, règle et période telles que déclarées", async () => {
    const { answer } = await ask({ ch: { results: [chZone(1, "VS"), chZone(2, "VS", 6.9)] } });
    expect(answer["ch-tranquillite"]).toMatchObject({ status: "ok" });
    expect(answer["ch-tranquillite"].zones).toHaveLength(1);
    expect(answer["ch-tranquillite"].zones[0]).toMatchObject({ name: "Zone 1", status: "recommandée", rule: "Règle fictive.", period: "01.12. - 15.04.", canton: "VS" });
    expect(answer["ch-tranquillite"].zones[0].link).toContain("https://map.geo.admin.ch/");
  });

  it("écarte VD, NW, OW et tout canton inconnu, et ignore les chemins de la couche", async () => {
    const path = { featureId: 9, geometry: { type: "LineString", coordinates: [[6.9, 46], [7, 46.1]] }, properties: { wegtyp_fr: "Chemin fictif" } };
    const { answer } = await ask({ ch: { results: [chZone(1, "VD"), chZone(2, "NW"), chZone(3, "OW"), chZone(4, null), chZone(5, "XX"), chZone(7, "SG"), path, chZone(6, "FR")] } });
    expect(answer["ch-tranquillite"].zones.map((zone) => zone.name)).toEqual(["Zone 6"]);
  });

  it("une zone non affichée que le tracé touche est signalée sans aucun détail", async () => {
    for (const canton of ["VD", "NW", "OW", "SG", "XX", null]) {
      const { answer } = await ask({ ch: { results: [chZone(1, canton)] } });
      expect(answer["ch-tranquillite"], String(canton)).toEqual({ status: "ok", zones: [], hidden: true });
    }
    const { answer } = await ask({ ch: { results: [chZone(1, "VD", 6.9), chZone(2, "VS")] } });
    expect(answer["ch-tranquillite"].hidden).toBe(false);
  });

  it("un tracé nord-sud ou est-ouest pile sur un centième envoie un rectangle non vide", () => {
    expect(traceBounds(line([6.9, 46], [6.95, 46]))).toEqual([6.9, 45.99, 6.95, 46.01]);
    expect(traceBounds(line([6.9, 46.01], [6.9, 46.03]))).toEqual([6.89, 46.01, 6.91, 46.03]);
    expect(traceBounds(line([6.9, 46]))).toEqual([6.89, 45.99, 6.91, 46.01]);
  });

  it("période ou statut absents : aucune valeur inventée ; seul un lien https est suivi", async () => {
    const { answer } = await ask({ ch: { results: [chZone(1, "VS", 6.95, { schutzzeit: null, schutzs_fr: " ", url_kanton: "javascript:alert(1)" })] } });
    expect(answer["ch-tranquillite"].zones[0]).toMatchObject({ period: null, status: null });
    expect(answer["ch-tranquillite"].zones[0].link).toContain("https://map.geo.admin.ch/");
  });

  it("France : réserves et cœurs de parc, jamais l'aire d'adhésion", async () => {
    const { answer } = await ask({
      rnn: { features: [frZone("FR3600018", "Réserve Fictive"), frZone("FR9500135", "Périmètre De Protection De La Réserve Fictive")] },
      pn: { features: [frZone("FR3300001", "Parc Fictif", "coeur_X"), frZone("FR3400001", "Parc Fictif [Aire D'Adhésion]", "AA_X")] },
    });
    expect(answer["fr-mnhn"].status).toBe("ok");
    expect(answer["fr-mnhn"].zones.map((zone) => zone.kind)).toEqual(["reserve-nationale", "perimetre-reserve", "coeur-parc"]);
    expect(answer["fr-mnhn"].zones.map((zone) => zone.name)).not.toContain("Parc Fictif [Aire D'Adhésion]");
    expect(answer["fr-mnhn"].zones[0]).toMatchObject({ status: "protection réglementaire", rule: null, period: null, link: "https://inpn.mnhn.fr/espace/protege/FR3600018" });
  });

  it("une source en échec n'est jamais lue comme « aucune zone », l'autre reste lue", async () => {
    for (const broken of [new Response("", { status: 500 }), new Response("<html>"), { erreur: true }]) {
      const { answer } = await ask({ ch: broken });
      expect(answer["ch-tranquillite"]).toEqual({ status: "failed", zones: [], hidden: false });
      expect(answer["fr-mnhn"].status).toBe("ok");
    }
    const { answer } = await ask({ rnc: new Response("", { status: 503 }), rnn: { features: [frZone("FR3600018", "Réserve Fictive")] } });
    expect(answer["fr-mnhn"].status).toBe("failed");
  });

  it("Suisse : lit les pages suivantes, et refuse une liste qui reste coupée", async () => {
    const full = (offset: number) => ({ results: Array.from({ length: 200 }, (_, i) => chZone(offset + i, "VS", 6.9)) });
    let calls = 0;
    const fetcher = vi.fn(async (input: string) => {
      if (!input.includes("wildruhezonen")) return Response.json({ features: [], results: [] });
      calls += 1;
      return Response.json(calls === 1 ? full(0) : { results: [chZone(900, "VS")] });
    });
    const answer = await createZones({ provider, fetcher }).find(TRACE);
    expect(answer["ch-tranquillite"].zones.map((zone) => zone.name)).toEqual(["Zone 900"]);
    expect(fetcher.mock.calls.some(([url]) => url.includes("offset=200"))).toBe(true);
    const endless = createZones({ provider, fetcher: async (input: string) => Response.json(input.includes("wildruhezonen") ? full(0) : { features: [], results: [] }) });
    expect((await endless.find(TRACE))["ch-tranquillite"].status).toBe("failed");
  });

  it("Suisse : lit toutes les pages de zones et s'arrête quand il ne reste que des chemins", async () => {
    const path = { featureId: "p", geometry: { type: "LineString", coordinates: [[6.9, 46], [7, 46.1]] }, properties: {} };
    const paths = Array.from({ length: 200 }, () => path);
    let calls = 0;
    const fetcher = vi.fn(async (input: string) => {
      if (!input.includes("wildruhezonen")) return Response.json({ features: [], results: [] });
      const page = calls++;
      const zones = page < 5 ? Array.from({ length: 200 }, (_, i) => chZone(page * 200 + i, "VS", 6.9)) : [chZone(5000, "VS")];
      return Response.json({ results: [...zones, ...paths] });
    });
    const answer = await createZones({ provider, fetcher }).find(TRACE);
    expect(answer["ch-tranquillite"].status).toBe("ok");
    expect(answer["ch-tranquillite"].zones.map((zone) => zone.name)).toEqual(["Zone 5000"]);
    expect(calls).toBe(6);
  });

  it("France : une réponse coupée à la limite est un échec", async () => {
    const { answer } = await ask({ rnn: { features: Array.from({ length: 1000 }, () => frZone("FR3600018", "Réserve Fictive")) } });
    expect(answer["fr-mnhn"].status).toBe("failed");
  });

  it("un fournisseur coupé n'est pas appelé", async () => {
    const fetcher = fetcherFor({});
    const answer = await createZones({ provider: { ...provider, ch: off }, fetcher }).find(TRACE);
    expect(answer["ch-tranquillite"].status).toBe("off");
    expect(fetcher.mock.calls.every(([url]) => url.includes("apicarto"))).toBe(true);
  });
});
