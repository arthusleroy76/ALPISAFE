import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createRoutes } from "@/features/itineraires/donnees/routes";
import { createSwiss } from "@/features/itineraires/donnees/swiss";
import { closuresNear, parseClosures } from "@/features/itineraires/logique/closures";
import { applyFilters, filterOptions, NO_FILTERS } from "@/features/itineraires/logique/filters";
import { overpassListQuery, overpassRouteQuery, osmSearches, parseOverpassList, parseOverpassRoute } from "@/features/itineraires/logique/osm";
import { parseOverpassWay, parseOverpassWays } from "@/features/itineraires/logique/osm-ways";
import { lengthOf } from "@/features/itineraires/logique/route-compare";
import { routeToGpx } from "@/features/itineraires/logique/routes";
import { parseSwissDate, parseSwissList, parseSwissRoute } from "@/features/itineraires/logique/swiss";
import type { RouteDetails, RouteSummary } from "@/features/itineraires/logique/c2c";
import { parseGpx } from "@/shared/gpx/parse";
import { overpassQuery, overpassRequest } from "@/shared/osm/osm-server";
import { pageUrlOf, routeIdOf } from "@/shared/validation/links";

const file = (name: string) => readFileSync(`tests/fixtures/traces/${name}`, "utf8");
const json = (name: string) => JSON.parse(file(name));
const LEGEND = file("swiss-legend.html");
const area: [number, number, number, number] = [7.0, 46.0, 7.1, 46.1];
const way = (id: number) => ({ ...json("overpass-ways.json"), elements: json("overpass-ways.json").elements.filter((e: { id: number }) => e.id === id) });

describe("La Suisse à pied", () => {
  it("lit la liste sans géométrie : numéro, étape, aucune valeur inventée", () => {
    const list = parseSwissList(json("swiss-list.json"))!;
    expect(list.map((r) => [r.id, r.name])).toEqual([
      [2703, "27 · étape 3 · Swiss Tour Monte Rosa (Europahütte - Zermatt)"],
      [18600, "186 · 5-Seenweg Zermatt (Zermatt, Blauherd - Zermatt, Sunnegga)"],
      [25600, "256 · Furi-Weg (Zermatt, Furi - Zermatt)"],
    ]);
    expect(list[0]).toMatchObject({ source: "ch", activities: ["hiking"], grades: [], heightDiffUp: null, hasGeometry: true, bbox: null });
    expect(list[0].lengthM).toBeUndefined();
    expect(parseSwissList({})).toBeNull();
  });

  it("lit le tracé demandé, avec la date d'état de la couche et ses liens", () => {
    expect(parseSwissDate(LEGEND)).toBe("2026-02-25");
    expect(parseSwissDate("<p>rien</p>")).toBeNull();
    const route = parseSwissRoute(json("swiss-feature.json"), "2026-02-25")!;
    expect(route).toMatchObject({ source: "ch", id: 2703, modified: "2026-02-25", pageUrl: "https://map.geo.admin.ch/?ch.astra.wanderland=27.03&lang=fr" });
    expect(route.licence.name).toBe("Opendata BY");
    expect(route.links.map((l) => l.url)).toContain("https://schweizmobil.ch/fr/suisse-a-pied/route-27/etape-3");
    expect(route.segments[0].length).toBeGreaterThan(10);
    expect(lengthOf(route)!.from).toBe("trace");
    expect(parseSwissRoute({ feature: {} }, null)).toBeNull();
  });

  it("l'adresse de page se relit, et le GPX garde la provenance", () => {
    expect(routeIdOf("ch", pageUrlOf("ch", 2703))).toBe(2703);
    expect(routeIdOf("osm-way", pageUrlOf("osm-way", 54527234))).toBe(54527234);
    for (const route of [parseSwissRoute(json("swiss-feature.json"), "2026-02-25")!, parseOverpassWay(way(719998988))!]) {
      const gpx = parseGpx(routeToGpx(route, "2026-12-28"));
      expect(gpx.origin).toMatchObject({ source: route.source, id: route.id, pageUrl: route.pageUrl });
    }
  });

  it("un tracé officiel n'est pas dit « de contributeurs » dans le fichier", () => {
    const text = routeToGpx(parseSwissRoute(json("swiss-feature.json"), "2026-02-25")!, "2026-12-28");
    expect(text).toContain("OFROU");
    expect(text).not.toContain("Tracé de contributeurs");
  });
});

describe("via ferrata et ski de randonnée d'OpenStreetMap", () => {
  it("les demande selon l'activité", () => {
    expect(["via-ferrata", "ski", ""].map((a) => osmSearches(a as never))).toEqual([true, true, true]);
    expect(osmSearches("alpinisme")).toBe(false);
    expect(overpassListQuery(area, "via-ferrata")).toContain('way["highway"="via_ferrata"]');
    expect(overpassListQuery(area, "via-ferrata")).not.toContain("skitour");
    expect(overpassListQuery(area, "via-ferrata")).not.toContain("relation");
    expect(overpassListQuery(area, "ski")).toContain('way["piste:type"="skitour"]');
    expect(overpassListQuery(area, "ski")).not.toContain("via_ferrata");
    expect(overpassListQuery(area, "randonnee")).not.toContain("way[");
    expect(overpassListQuery(area, "")).toContain("relation");
    expect(overpassRouteQuery(5, area, true)).toBe("[out:json][timeout:25];way(5);out meta geom;");
    const asked = overpassRequest(new URLSearchParams({ kind: "routes", bbox: area.join(","), activity: "", id: "5", element: "way" }))!;
    expect(overpassQuery(asked)).toBe("[out:json][timeout:25];way(5);out meta geom;");
  });

  it("cotation seulement quand elle est écrite, longueur sur le tronçon, copie de camptocamp repérée", () => {
    const ways = parseOverpassWays(json("overpass-ways.json"));
    expect(ways.map((w) => w.id)).toEqual([719998988, 441792850, 54527234, 152197881]);
    expect(ways[0]).toMatchObject({ source: "osm-way", name: "Via Ferrata des Evettes", activities: ["via_ferrata"], grades: [{ scale: "via_ferrata_scale (OpenStreetMap)", value: "3" }], lengthFrom: "trace" });
    expect(ways[1].grades).toEqual([{ scale: "piste:difficulty (OpenStreetMap)", value: "intermediate" }]);
    expect(ways[2].grades).toEqual([]);
    expect(ways[2].name).toBe("Trace de ski de randonnée sans nom (chemin n° 54527234)");
    expect(ways[0].lengthM).toBeGreaterThan(100);
    expect(ways.map((w) => w.copiesC2c ?? false)).toEqual([false, false, false, true]);
    const other = { type: "way", id: 9, tags: { highway: "path" }, geometry: [{ lat: 46, lon: 7 }, { lat: 46.01, lon: 7 }] };
    expect(parseOverpassWays({ elements: [other] })).toEqual([]);
    // Les relations ne sont pas des chemins, et inversement.
    expect(parseOverpassList(json("overpass-ways.json"))!.map((r) => r.source)).toEqual(["osm"]);
  });

  it("la distance écrite dans la relation est une longueur annoncée", () => {
    const relation = (distance: string) => ({ elements: [{ type: "relation", id: 1, tags: { name: "Tour", distance } }] });
    expect(parseOverpassList(relation("12.5"))![0]).toMatchObject({ lengthM: 12500, lengthFrom: "source" });
    expect(parseOverpassList(relation("170 km"))![0].lengthM).toBe(170000);
    for (const unread of ["environ 12", "7 miles", "0", ""]) expect(parseOverpassList(relation(unread))![0].lengthM).toBeUndefined();
    const cut = parseOverpassRoute({ elements: [
      { type: "relation", id: 1, tags: { name: "Tour", distance: "170" }, members: [{ type: "way", ref: 2 }, { type: "way", ref: 3 }] },
      { type: "way", id: 2, geometry: [{ lat: 46.05, lon: 7.05 }, { lat: 46.06, lon: 7.05 }] },
    ] }, area)!;
    expect(lengthOf(cut)).toMatchObject({ meters: 170000, from: "source" });
  });

  const answers = (c2cStatus: "ok" | "failed") => (url: string) => {
    if (url.startsWith("/api/itineraires")) return Promise.resolve(Response.json(c2cStatus === "ok" ? { status: "ok", routes: [] } : { status: "failed" }));
    if (url.startsWith("/api/osm")) return Promise.resolve(Response.json({ status: "ok", data: json("overpass-ways.json") }));
    return Promise.reject(new TypeError("réseau"));
  };
  const providers = { c2c: { enabled: true, url: "https://c2c.test" }, osm: { enabled: true, url: "https://osm.test" }, ch: { enabled: false, url: "off" } };

  it("un tracé recopié de camptocamp ne se répète pas quand camptocamp a répondu", async () => {
    const found = await createRoutes({ provider: providers, fetcher: answers("ok") }).list({ lat: 46, lng: 7 }, "");
    expect(found.routes.map((r) => r.id)).not.toContain(152197881);
    expect(found.copies).toBe(1);
    const without = await createRoutes({ provider: providers, fetcher: answers("failed") }).list({ lat: 46, lng: 7 }, "");
    expect(without.routes.map((r) => r.id)).toContain(152197881);
    expect(without.copies).toBe(0);
  });
});

describe("filtre de longueur", () => {
  const route = (id: number, lengthM?: number): RouteSummary => ({
    source: "osm", id, name: `r${id}`, activities: [], grades: [], heightDiffUp: null, elevationMax: null, hasGeometry: true, bbox: null, at: null,
    ...(lengthM === undefined ? {} : { lengthM, lengthFrom: "source" }),
  });
  const list = [route(1, 3000), route(2, 8000), route(3, 15000), route(4)];

  it("propose la plage en km et compte à part les itinéraires sans longueur", () => {
    expect(filterOptions(list).lengthKm).toEqual({ min: 3, max: 15 });
    expect(filterOptions([route(4)]).lengthKm).toBeNull();
    const out = applyFilters(list, { ...NO_FILTERS, lengthKm: { min: 5, max: 10 } });
    expect(out.shown.map((r) => r.id)).toEqual([2]);
    expect(out.missing.length).toBe(1);
    expect(applyFilters(list, { ...NO_FILTERS, lengthKm: { min: null, max: 8 }, showMissing: { length: true } }).shown.map((r) => r.id)).toEqual([1, 2, 4]);
  });

  it("la géométrie entière passe devant la valeur annoncée, sinon l'annonce, sinon le tracé partiel", () => {
    const base = { segments: [[{ lat: 46, lon: 7 }, { lat: 46.01, lon: 7 }]], lengthM: 9000 } as RouteDetails;
    expect(lengthOf(base)).toMatchObject({ from: "trace", partial: false, announced: 9000 });
    expect(lengthOf({ ...base, gaps: true })).toMatchObject({ from: "source", meters: 9000 });
    expect(lengthOf({ ...base, gaps: true, lengthM: null })).toMatchObject({ from: "trace", partial: true });
  });
});

describe("fermetures et déviations", () => {
  const closures = parseClosures(json("swiss-closures.json"))!;
  const first = json("swiss-closures.json").results[0].geometry.coordinates[0] as [number, number];
  const trace = [[{ lat: first[1], lon: first[0] - 0.001 }, { lat: first[1], lon: first[0] + 0.001 }]];

  it("garde le français de la source en entier, l'allemand à portée, et le lien officiel", () => {
    expect(closures).toHaveLength(3);
    expect(closures[0]).toMatchObject({ type: "Fermeture", title: "Adelboden: Cholerenschlucht", duration: "jusqu'au printemps", abstract: "La gorge de Choleren n'est pas accessible en hiver." });
    expect(closures[0].german.abstract).toBe("Die Cholerenschlucht ist im Winter nicht begehbar.");
    expect(closures[0].link).toBe("https://map.geo.admin.ch/?ch.astra.wanderland-sperrungen_umleitungen=2123406&lang=fr");
    expect(parseClosures({ results: "x" })).toBeNull();
    expect(parseClosures({ results: [{ geometry: { type: "Point" } }] })).toBeNull();
  });

  it("sépare celles qui passent près du tracé des autres signalements du rectangle", () => {
    const { near, farther } = closuresNear(closures, trace, 100);
    expect(near.map((c) => c.id)).toEqual([2123406]);
    expect(farther).toBe(2);
  });

  const provider = { enabled: true, url: "https://geo.test/rest/services" };

  it("demande le rectangle de la trace, page par page, et dit quand la liste est coupée", async () => {
    const full = { results: Array.from({ length: 200 }, () => json("swiss-closures.json").results[0]) };
    const fetcher = vi.fn<(url: string) => Promise<Response>>(() => Promise.resolve(Response.json(full)));
    const found = await createSwiss({ provider, fetcher }).closures(trace);
    expect(fetcher).toHaveBeenCalledTimes(5);
    expect(new URL(fetcher.mock.calls[1][0]).searchParams.get("offset")).toBe("200");
    expect(found).toMatchObject({ status: "ok", truncated: true });
  });

  it("un rejet du réseau est un échec, jamais une liste vide", async () => {
    const swiss = createSwiss({ provider, fetcher: () => Promise.reject(new TypeError("réseau")) });
    expect(await swiss.closures(trace)).toEqual({ status: "failed" });
    expect(await swiss.list(area)).toEqual({ status: "failed" });
    expect(await swiss.route(2703)).toEqual({ status: "failed" });
  });

  it("hors du rectangle suisse, rien n'est demandé", async () => {
    const fetcher = vi.fn(() => Promise.reject(new Error("interdit")));
    expect(await createSwiss({ provider, fetcher }).closures([[{ lat: 45, lon: 6 }, { lat: 45.01, lon: 6 }]])).toEqual({ status: "outside" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("hors de Suisse, La Suisse à pied n'est pas dite cherchée", () => {
  const off = { enabled: false, url: "off" };
  const list = (lat: number) =>
    createRoutes({ provider: { c2c: off, osm: off, ch: { enabled: true, url: "https://geo.test" } }, fetcher: () => Promise.resolve(Response.json({ results: [] })) }).list({ lat, lng: 7 }, "");

  it("ne figure dans les sources demandées que si le rectangle a été envoyé", async () => {
    expect((await list(46.5)).asked).toEqual(["ch"]);
    expect((await list(45)).asked).toEqual([]);
  });
});
