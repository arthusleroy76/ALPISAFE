/** Corrections après relecture : fermetures, cotations, longueur, recherche, envois. */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createRoutes } from "@/features/itineraires/donnees/routes";
import { lazyRoutes } from "@/features/itineraires/donnees/routes-lazy";
import { createSwiss } from "@/features/itineraires/donnees/swiss";
import { closuresNear, entersSwitzerland, parseClosures, periodState, type Closure } from "@/features/itineraires/logique/closures";
import { routesDisclosure } from "@/features/itineraires/logique/disclosure";
import { applyFilters, filterOptions, NO_FILTERS } from "@/features/itineraires/logique/filters";
import { lengthOf } from "@/features/itineraires/logique/route-compare";
import { parseSwissRoute } from "@/features/itineraires/logique/swiss";
import { routeWarning } from "@/features/itineraires/logique/warning";
import type { RouteDetails, RouteSummary } from "@/features/itineraires/logique/c2c";
import { fr } from "@/shared/i18n/fr";

const json = (name: string) => JSON.parse(readFileSync(`tests/fixtures/traces/${name}`, "utf8"));
const at = (lat: number, lon: number) => ({ lat, lon });
const closureOf = (...points: Array<[number, number]>): Closure => parseClosures({ results: [{ featureId: 1, geometry: { type: "LineString", coordinates: points.map(([lat, lon]) => [lon, lat]) }, properties: {} }] })![0];

describe("A. fermetures proches du tracé", () => {
  it("un segment de 1,1 km qui traverse un signalement de 150 m, sans sommet à côté, est retenu", () => {
    const closure = closureOf([45.9993, 7.0375], [46.0007, 7.0375]);
    const trace = [[0, 1, 2, 3, 4].map((i) => at(46, 7 + i * 0.0142))];
    expect(closuresNear([closure], trace).near).toHaveLength(1);
  });

  it("un détour qui revient de l'autre côté n'invente aucune corde", () => {
    const closure = closureOf([46, 7.0], [46, 7.001]);
    const trace = [[at(46.0015, 6.999), at(46.0015, 7.0005), at(46.01, 7.0005), at(46.01, 7.05), at(45.99, 7.05), at(45.99, 7.0005), at(45.9985, 7.0005), at(45.9985, 6.999)]];
    expect(closuresNear([closure], trace)).toMatchObject({ near: [], farther: 1 });
  });

  it("le rectangle demandé dépasse le tracé d'au moins 0,002° de chaque côté", async () => {
    const fetcher = vi.fn<(url: string) => Promise<Response>>(() => Promise.resolve(Response.json({ results: [] })));
    await createSwiss({ provider: { enabled: true, url: "https://geo.test" }, fetcher }).closures([[at(46.5001, 7.6001), at(46.5099, 7.6099)]]);
    const [west, south, east, north] = new URL(fetcher.mock.calls[0][0]).searchParams.get("geometry")!.split(",").map(Number);
    expect(west).toBeLessThanOrEqual(7.5981);
    expect(south).toBeLessThanOrEqual(46.4981);
    expect(east).toBeGreaterThanOrEqual(7.6119);
    expect(north).toBeGreaterThanOrEqual(46.5119);
  });

  it("le tronçon fermé et sa déviation font un seul signalement ; près de la déviation seule, c'est dit", () => {
    const closures = parseClosures(json("swiss-detour.json"))!;
    expect(closures.map((c) => c.id)).toEqual([2123176]);
    const detour = closuresNear(closures, [[at(46.505996, 7.7326), at(46.505996, 7.7336)]]);
    expect(detour.near.map((c) => c.id)).toEqual([2123176]);
    expect(detour.detourOnly).toEqual([2123176]);
    const [lon, lat] = json("swiss-detour.json").results[0].geometry.coordinates[20];
    expect(closuresNear(closures, [[at(lat, lon - 0.0002), at(lat, lon + 0.0002)]]).detourOnly).toEqual([]);
  });

  it("garde l'état écrit par la source", () => {
    const raw = json("swiss-closures.json");
    raw.results[0].properties.state_validate_fr = "provisoire";
    expect(parseClosures(raw)!.map((c) => c.state)).toEqual(["provisoire", "validé", "validé"]);
  });

  it("dit une période finie ou pas commencée seulement quand le champ porte deux dates", () => {
    expect(periodState("19.10.2026 – 28.05.2027", "2026-12-28")).toBeNull();
    expect(periodState("01.01.2026 – 30.06.2026", "2026-12-28")).toBe("ended");
    expect(periodState("01.03.2027 –  30.06.2027", "2026-12-28")).toBe("upcoming");
    expect(periodState("jusqu'au printemps", "2026-12-28")).toBeNull();
    expect(periodState("31.02.2026 – 30.06.2026", "2026-12-28")).toBeNull();
  });

  it("un tracé n'est en Suisse ou au Liechtenstein que s'il y entre : ni Chamonix, ni le Jura français", () => {
    const line = (lat: number, lon: number) => [[at(lat, lon), at(lat + 0.01, lon + 0.01)]];
    expect(entersSwitzerland(line(45.92, 6.87))).toBe(false);
    expect(entersSwitzerland(line(46.9, 6.35))).toBe(false);
    expect(entersSwitzerland(line(46.49, 7.56))).toBe(true);
    expect(entersSwitzerland(line(47.14, 9.52))).toBe(true);
    // Deux sommets en France, un segment qui passe par la Suisse.
    expect(entersSwitzerland([[at(46.2, 5.95), at(46.2, 6.5)]])).toBe(true);
  });
});

describe("B. cotations d'OpenStreetMap", () => {
  const scale = "piste:difficulty (OpenStreetMap)";
  const route = (id: number, value: string): RouteSummary => ({ source: "osm-way", id, name: `r${id}`, activities: [], grades: [{ scale, value }], heightDiffUp: null, elevationMax: null, hasGeometry: true, bbox: null, at: null });
  const list = ["freeride", "novice", "expert", "easy", "extreme", "advanced", "intermediate", "red"].map((value, i) => route(i + 1, value));

  it("range les pistes dans l'ordre du wiki, et compte les valeurs hors liste comme non cotées", () => {
    expect(filterOptions(list).scales[0].values).toEqual(["novice", "easy", "intermediate", "advanced", "expert", "freeride", "extreme"]);
    const out = applyFilters(list, { ...NO_FILTERS, scale, gradeFrom: "intermediate" });
    expect(out.shown.map((r) => r.grades[0].value).sort()).toEqual(["advanced", "expert", "extreme", "freeride", "intermediate"]);
    expect(out.missing.grade).toBe(1);
  });

  it("écrit la correspondance du wiki, ou l'échelle non identifiée", () => {
    expect(fr.routes.grade("intermediate", scale)).toBe("intermediate (OpenStreetMap) : le wiki OSM le rapproche de AD, échelle à ski du CAS");
    expect(fr.routes.grade("novice", scale)).toContain("de F,");
    expect(fr.routes.grade("extreme", scale)).toContain("de EX,");
    expect(fr.routes.grade("red", scale)).toBe("red (OpenStreetMap), échelle non identifiée");
    expect(fr.routes.grade("3", "via_ferrata_scale (OpenStreetMap)")).toBe("3, échelle OpenStreetMap de 0 à 6 (via_ferrata_scale)");
    expect(fr.routes.grade("K3", "via_ferrata_scale (OpenStreetMap)")).toBe("K3 · via_ferrata_scale (OpenStreetMap)");
    expect(fr.routes.grade("PD", "Alpinisme CAS")).toBe("PD · Alpinisme CAS");
  });
});

describe("C. longueur", () => {
  const base = { segments: [[at(46, 7), at(46.01, 7)]], lengthM: 9000 } as RouteDetails;

  it("la valeur annoncée passe en premier, la valeur calculée vient à côté", () => {
    expect(lengthOf(base)).toMatchObject({ meters: 9000, from: "source", computed: { partial: false } });
    expect(Math.round(lengthOf(base)!.computed!.meters)).toBe(1112);
    expect(lengthOf({ ...base, gaps: true })).toMatchObject({ from: "source", computed: { partial: true } });
    expect(lengthOf({ ...base, lengthM: null })).toMatchObject({ from: "trace", partial: false, computed: null });
    expect(lengthOf({ ...base, segments: [] })).toMatchObject({ from: "source", computed: null });
  });

  it("des parties qui se touchent ne font pas un tracé discontinu", () => {
    const feature = json("swiss-feature.json");
    const line = feature.feature.geometry.coordinates[0];
    const two = (second: number) => ({ feature: { ...feature.feature, geometry: { type: "MultiLineString", coordinates: [line.slice(0, 10), line.slice(second)] } } });
    expect(parseSwissRoute(two(9), null)!.gaps).toBe(false);
    expect(parseSwissRoute(two(20), null)!.gaps).toBe(true);
  });
});

const off = { enabled: false, url: "off" };
const on = (url: string) => ({ enabled: true, url });
const way = (id: number, lat: number, tags: Record<string, string> = {}) => ({
  type: "way", id, tags: { "piste:type": "skitour", ...tags }, geometry: [{ lat, lon: 7 }, { lat: lat + 0.001, lon: 7 }],
});
const c2cRoute = (id: number, activity: string): RouteSummary => ({ source: "c2c", id, name: `c${id}`, activities: [activity], grades: [], heightDiffUp: null, elevationMax: null, hasGeometry: true, bbox: null, at: null });
const answering = (c2c: RouteSummary[], elements: unknown[], ch: unknown[] = []) => (url: string) =>
  Promise.resolve(Response.json(
    url.startsWith("/api/itineraires") ? { status: "ok", routes: c2c } : url.startsWith("/api/osm") ? { status: "ok", data: { elements } } : { results: ch },
  ));
const center = { lat: 46.5, lng: 7 };

describe("D. recherche", () => {
  const provider = { c2c: on("https://c2c.test"), osm: on("https://osm.test"), ch: off };

  it("garde les 50 chemins les plus proches, et dit la coupe", async () => {
    const far = Array.from({ length: 50 }, (_, i) => way(i + 1, 46.53 + i * 0.0001));
    const found = await createRoutes({ provider, fetcher: answering([], [...far, way(99, 46.5)]) }).list(center, "ski");
    expect(found.routes[0].id).toBe(99);
    expect(found.routes).toHaveLength(50);
    expect(found.waysCut).toBe(true);
    expect((await createRoutes({ provider, fetcher: answering([], [way(1, 46.5)]) }).list(center, "ski")).waysCut).toBe(false);
  });

  it("garde la copie de camptocamp quand sa liste n'a rien de la même activité, ou est coupée", async () => {
    const copy = way(5, 46.5, { source: "camptocamp.org" });
    const list = async (c2c: RouteSummary[]) => createRoutes({ provider, fetcher: answering(c2c, [copy]) }).list(center, "");
    expect((await list([])).routes.map((r) => r.id)).toContain(5);
    expect((await list([c2cRoute(1, "rock_climbing")])).routes.map((r) => r.id)).toContain(5);
    expect((await list(Array.from({ length: 50 }, (_, i) => c2cRoute(i + 10, "skitouring")))).routes.map((r) => r.id)).toContain(5);
    const hidden = await list([c2cRoute(1, "skitouring")]);
    expect(hidden.routes.map((r) => r.id)).not.toContain(5);
    expect(hidden.copies).toBe(1);
  });

  it("garde les 50 premiers itinéraires officiels et compte les autres", async () => {
    const results = Array.from({ length: 51 }, (_, i) => ({ featureId: `${i + 1}.00`, properties: { chmobil_title: `t${i}` } }));
    const found = await createRoutes({ provider: { c2c: off, osm: off, ch: on("https://geo.test") }, fetcher: answering([], [], results) }).list(center, "");
    expect(found.routes).toHaveLength(50);
    expect(found.swissCut).toBe(51);
  });

  it("ouvre la fiche d'un chemin seul par son numéro de chemin", async () => {
    const fetcher = vi.fn<(url: string) => Promise<Response>>(answering([], [way(7, 46.5)]));
    const sheet = await createRoutes({ provider, fetcher }).details({ source: "osm-way", id: 7 } as RouteSummary, { bbox: [6.9, 46.4, 7.1, 46.6] });
    expect(new URL(fetcher.mock.calls[0][0], "https://alpisafe.test").searchParams.get("element")).toBe("way");
    expect(sheet).toMatchObject({ status: "ok", route: { source: "osm-way", id: 7, pageUrl: "https://www.openstreetmap.org/way/7" } });
  });

  it("un client qui ne se charge pas est une source manquante, pas une recherche bloquée", async () => {
    const client = lazyRoutes(() => Promise.reject(new Error("morceau absent")));
    const list = await client.list(center, "");
    expect(list.routes).toEqual([]);
    expect(list.missing.length).toBeGreaterThan(0);
    expect(await client.search("x", "")).toEqual({ status: "failed" });
    expect(await client.details({ source: "c2c", id: 1 } as RouteSummary, { bbox: [6, 46, 7, 47] })).toEqual({ status: "failed" });
  });
});

describe("E. ce qui part, et ce que vaut le tracé", () => {
  it("dit que le rectangle part chez geo.admin.ch aussi près de la Suisse, France comprise", () => {
    const text = routesDisclosure({ c2c: true, osm: true, ch: true })!;
    expect(text.sent).toContain("France comprise");
    expect(text.guarantee).toContain("officiel");
    expect(text.guarantee).toContain("une fois par an");
    expect(routesDisclosure({ c2c: true, osm: true })!.guarantee).not.toContain("officiel");
  });

  it("les avertissements disent les limites du terrain", () => {
    expect(routeWarning("ch")).toContain("blanc-bleu-blanc");
    expect(routeWarning("osm-way")).toContain("crevasses");
    expect(routeWarning("osm-way")).toContain("câbles");
    expect(routeWarning("c2c")).toContain("Tracé de contributeurs");
  });
});
