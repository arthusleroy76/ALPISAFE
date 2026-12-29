import { describe, expect, it, vi } from "vitest";
import type { Bulletin } from "@/features/meteo-avalanches/avalanches/logique/common";
import { findAreas } from "@/features/preparation-sorties/donnees/elsewhere-contour";
import { readTrackTerrain, type TerrainDeps } from "@/features/preparation-sorties/donnees/track-terrain";
import {
  glacierCrossings, glaciersUrl, parseIgnGlaciers, sampleTrack, steepPortions, terrainCoverage, terrainStep,
  type GlacierShape,
} from "@/features/preparation-sorties/logique/sortie/track-terrain";
import type { ParsedGpx } from "@/shared/gpx/types";

/** Trace fictive vers le nord : un degré de latitude vaut environ 111 km. */
const LAT = 45.9;
const LON = 6.9;
const M = 1 / 111_194.9;
const line = (meters: number, lat = LAT, lon = LON) => [{ lat, lon }, { lat: lat + meters * M, lon }];
const gpxOf = (...segments: Array<Array<{ lat: number; lon: number }>>) =>
  ({ segments: segments.map((points) => ({ points: points.map((p) => ({ ...p, ele: null, time: null })) })), waypoints: [] }) as unknown as ParsedGpx;

/** Relief fictif : monte vers l'est, donc versant ouest ; la raideur dépend de la distance au départ. */
const relief = (degreesAt: (meters: number) => number | null) => (at: { lat: number; lon: number }) => {
  const meters = (at.lat - LAT) / M;
  const degrees = degreesAt(meters);
  if (degrees === null) return null;
  const eastM = (at.lon - LON) * 111_320 * Math.cos((at.lat * Math.PI) / 180);
  return 2000 + eastM * Math.tan((degrees * Math.PI) / 180);
};
const between = (from: number, to: number, meters: number) => meters >= from && meters <= to;

describe("portions raides", () => {
  const track = sampleTrack([line(1000)], 20);

  it("garde les suites continues à 30° ou plus, avec km, altitudes, pente la plus forte et orientation", () => {
    const { portions, unreadM } = steepPortions(track, relief((m) => (between(200, 300, m) ? 35 : between(600, 650, m) ? 41 : 10)));
    expect(unreadM).toBe(0);
    expect(portions).toHaveLength(2);
    expect(portions[0].fromM).toBeGreaterThanOrEqual(190);
    expect(portions[0].toM).toBeLessThanOrEqual(310);
    expect(portions[0]).toMatchObject({ maxSlope: 35, aspects: ["W"], lowM: 2000, highM: 2000 });
    expect(portions[1].maxSlope).toBe(41);
  });

  it("lit un point tous les 20 m, et élargit seulement sur une très longue trace", () => {
    expect(terrainStep(8_000)).toBe(20);
    expect(terrainStep(300_000)).toBe(50);
  });

  it("compte la longueur à 30° ou plus, un point isolé valant un pas", () => {
    const { portions, steepM } = steepPortions(track, relief((m) => (between(290, 310, m) ? 35 : 5)));
    expect(portions).toHaveLength(1);
    // Une portion a un début et une fin distincts : au moins la longueur que son point représente.
    expect(portions[0].toM - portions[0].fromM).toBe(20);
    expect(steepM).toBe(20);
    expect(steepPortions(track, relief((m) => (between(195, 405, m) ? 35 : 5))).steepM).toBeCloseTo(220, -1);
  });

  it("fusionne un trou plus court que deux pas, pas un trou plus long", () => {
    // Un seul point sous 30° (260 m), puis deux (500 et 520 m).
    const gentle = (m: number) => between(250, 270, m) || between(490, 530, m);
    const { portions } = steepPortions(track, relief((m) => (between(150, 700, m) && !gentle(m) ? 35 : 5)));
    expect(portions).toHaveLength(2);
  });

  it("29° n'est pas retenu, 30,5° l'est", () => {
    expect(steepPortions(track, relief(() => 29)).portions).toEqual([]);
    expect(steepPortions(track, relief(() => 30.5)).portions).toHaveLength(1);
  });

  it("un relief manquant est compté comme non lu et coupe la portion", () => {
    const { portions, unreadM } = steepPortions(track, relief((m) => (between(400, 600, m) ? null : 35)));
    expect(portions).toHaveLength(2);
    expect(unreadM).toBeGreaterThan(150);
  });

  it("ne compte pas la coupure entre deux segments dans les km", () => {
    const points = sampleTrack([line(100), line(100, LAT + 5000 * M)], 20);
    expect(points.at(-1)!.atM).toBeCloseTo(200, -1);
    expect(steepPortions(points, relief(() => 35)).portions).toHaveLength(2);
  });
});

/* Couverture réelle : le rectangle du fichier suisse contient des glaciers français. */
describe("zones réelles", () => {
  it("sur la Mer de Glace, c'est l'IGN qui est lu, pas seulement le fichier suisse", async () => {
    const areas = await findAreas([{ lat: 45.9, lng: 6.935 }]);
    const { sources } = terrainCoverage(sampleTrack([line(100, 45.9, 6.935)], 20), () => areas![0]);
    expect(sources).toContain("ign");
    expect(sources).not.toContain("suisse");
  });
});

const square = (fromM: number, toM: number): number[][][][] => {
  const [s, n] = [LAT + fromM * M, LAT + toM * M];
  return [[[[LON - 0.001, s], [LON + 0.001, s], [LON + 0.001, n], [LON - 0.001, n], [LON - 0.001, s]]]];
};
const glacier: GlacierShape = { key: "a", name: "Glacier fictif", source: "ign", year: 2024, polygons: square(300, 500) };

describe("glaciers traversés", () => {
  it("donne les km d'entrée et de sortie", () => {
    const [found] = glacierCrossings(sampleTrack([line(1000)], 20), [glacier]);
    expect(found).toMatchObject({ name: "Glacier fictif", source: "ign", year: 2024 });
    expect(found.fromM).toBeCloseTo(300, -2);
    expect(found.toM).toBeCloseTo(500, -2);
  });

  it("ne cite pas un glacier que la trace ne traverse pas", () => {
    expect(glacierCrossings(sampleTrack([line(200)], 20), [glacier])).toEqual([]);
  });
});

describe("BD TOPO de l'IGN", () => {
  it("n'envoie qu'un rectangle arrondi vers l'extérieur, jamais la trace", () => {
    const url = new URL(glaciersUrl("https://exemple.test/wfs", sampleTrack([line(1000, 45.9012, 6.8987)], 20), 0));
    const filter = url.searchParams.get("CQL_FILTER")!;
    expect(filter).toBe("nature = 'Glacier, névé' AND BBOX(geometrie,6.89,45.9,6.9,45.92,'CRS:84')");
    expect(url.searchParams.has("BBOX")).toBe(false);
    expect(url.searchParams.get("TYPENAMES")).toBe("BDTOPO_V3:surface_hydrographique");
  });

  const feature = (nature: string, name: string | null) => ({
    properties: { cleabs: "X1", nature, cpx_toponyme_de_plan_d_eau: name, date_modification: "2024-06-05T13:08:08Z" },
    geometry: { type: "MultiPolygon", coordinates: square(300, 500) },
  });

  it("lit les glaciers, leur nom et l'année de la fiche", () => {
    const read = parseIgnGlaciers({ features: [feature("Glacier, névé", null), feature("Lac", "Lac fictif")], numberMatched: 2, numberReturned: 2 });
    expect(read?.shapes).toMatchObject([{ key: "X1", name: "", source: "ign", year: 2024 }]);
    expect(read).toMatchObject({ matched: 2, returned: 2 });
  });

  it("une réponse illisible n'est pas une réponse vide", () => {
    expect(parseIgnGlaciers({ exceptions: "x" })).toBeNull();
    expect(parseIgnGlaciers(null)).toBeNull();
  });
});

describe("couverture des contours", () => {
  const points = sampleTrack([line(1000)], 20);

  it("France, Suisse et Haut-Adige : la source de chacun", () => {
    expect(terrainCoverage(points, () => ["france"])).toMatchObject({ sources: ["ign"], uncovered: [], border: [] });
    expect(terrainCoverage(points, () => ["suisse"]).sources).toEqual(["suisse"]);
    expect(terrainCoverage(points, () => ["italie", "sud-tyrol"])).toMatchObject({ sources: ["haut-adige"], uncovered: [] });
  });

  it("ailleurs, et près d'une frontière non couverte, la portion est dite non couverte", () => {
    for (const zones of [["italie", "val-aoste"], ["autriche"], []]) {
      const { uncovered } = terrainCoverage(points, () => zones);
      expect(uncovered).toHaveLength(1);
      expect(uncovered[0].toM).toBeCloseTo(1000, -2);
    }
  });

  it("près d'une frontière, une source lue n'est pas dite non disponible : le pays voisin est nommé", () => {
    expect(terrainCoverage(points, () => ["france", "italie", "val-aoste"])).toMatchObject({ sources: ["ign"], uncovered: [], border: ["Italie"] });
    expect(terrainCoverage(points, () => ["suisse", "autriche"])).toMatchObject({ uncovered: [], border: ["Autriche"] });
    expect(terrainCoverage(points, () => ["italie", "sud-tyrol", "trentin"])).toMatchObject({ sources: ["haut-adige"], border: ["Italie"] });
  });
});

const ring: Array<[number, number]> = [[6, 45], [8, 45], [8, 47], [6, 47], [6, 45]];
const hour = (day: number, h: number) => new Date(2027, 0, day, h).getTime();
const bulletin = (from: number, to: number): Bulletin => ({
  id: "b", publishedAt: from, validFrom: from, validTo: to, nextUpdate: null, regions: ["Zone fictive"], ratings: [], rings: [[ring]],
  problems: [{ label: "Neige soufflée", period: "all_day", elevation: null, aspects: ["O"], text: "" }],
});

/** Zone selon la latitude : la Suisse au sud de 300 m, ailleurs au nord. */
const zonesBy = (south: string[], north: string[], meters = 300) => async (list: Array<{ lat: number }>) => list.map((p) => (p.lat < LAT + meters * M ? south : north));
const reading = (segments: Array<Array<{ lat: number; lon: number }>>, day: string, patch?: Partial<TerrainDeps>) =>
  readTrackTerrain(gpxOf(...segments), { key: "k", day, ign: { enabled: true, url: "https://exemple.test/wfs" } }, deps(patch));
const slfOnly = (b: Bulletin) => ({ slf: async () => ({ status: "ok" as const, bulletins: [b], receivedAt: 0 }), euregio: vi.fn(), massifs: async () => [] });

describe("rien de partiel ne passe pour entier", () => {
  it("garde la limite de la forêt, même quand un autre problème correspond", async () => {
    const two = bulletin(hour(4, 17), hour(5, 17));
    two.problems.push({ label: "Neige ancienne", period: "all_day", elevation: null, aspects: ["O"], text: "", elevationRange: { lower: null, upper: null, treeline: true } });
    const read = await run("2027-01-05", { zones: async (list) => swiss(list), bulletins: slfOnly(two) });
    expect(read.bulletin?.portions.length).toBeGreaterThan(0);
    expect(read.bulletin?.treeline).toBe(true);
  });

  it("dit les secteurs non comparés : hors bulletin, sans réponse ou sans relief", async () => {
    const half = bulletin(hour(4, 17), hour(5, 17));
    half.rings = [[[[6, 45], [8, 45], [8, LAT + 500 * M], [6, LAT + 500 * M], [6, 45]]]];
    const read = await run("2027-01-05", { zones: async (list) => swiss(list), bulletins: slfOnly(half) });
    expect(read.bulletin?.uncompared).toHaveLength(1);
    expect(read.bulletin?.uncompared[0].fromM).toBeCloseTo(500, -2);
    expect(read.bulletin?.uncomparedM).toBeCloseTo(500, -2);

    const spain = await run("2027-01-05", { zones: async (list) => list.map(() => ["espagne"]) });
    expect(spain.bulletin?.uncomparedM).toBeCloseTo(1000, -2);

    const blind = await run("2027-01-05", { zones: async (list) => swiss(list), tiles: async () => relief((m) => (m > 500 ? null : 35)) });
    expect(blind.bulletin?.uncomparedM).toBeCloseTo(500, -2);
  });

  it("au-delà de 200 passages, la coupe est comptée", async () => {
    const many = Array.from({ length: 230 }, (_, i): GlacierShape => ({ key: String(i), name: `G${i}`, source: "suisse", year: 2023, polygons: square(i * 100, i * 100 + 30) }));
    const read = await reading([line(25_000)], "", { zones: async (list) => swiss(list), inventory: async () => many });
    expect(read.glaciers.crossed).toHaveLength(200);
    expect(read.glaciers.crossedTotal).toBe(230);
  });

  it("cherche les zones dans le même segment, début et fin compris", async () => {
    // Deux segments qui se suivent en distance mais pas sur le terrain : 100 m en France, puis 100 m en Espagne.
    const read = await reading([line(100), line(100, LAT + 5000 * M)], "", { zones: zonesBy(["france"], ["espagne"], 1000) });
    expect(read.glaciers.uncovered).toHaveLength(1);
    expect(read.glaciers.uncovered[0].fromM).toBeGreaterThanOrEqual(90);
  });

  it("cherche les zones par distance, quel que soit le nombre de points du fichier", async () => {
    const dense = Array.from({ length: 2001 }, (_, i) => ({ lat: LAT + i * 0.5 * M, lon: LON }));
    const zones = vi.fn(async (list: unknown[]) => list.map(() => ["france"]));
    await reading([dense], "", { zones });
    expect(zones.mock.calls[0][0].length).toBeLessThanOrEqual(7);
  });

  it("évalue le bulletin à midi à Paris, pas à l'heure de l'appareil", async () => {
    // Valable de 10 h 30 à 11 h 30 UTC : midi à Paris en janvier (11 h UTC), pas midi UTC.
    const short = bulletin(Date.UTC(2027, 0, 5, 10, 30), Date.UTC(2027, 0, 5, 11, 30));
    const read = await run("2027-01-05", { zones: async (list) => swiss(list), bulletins: slfOnly(short) });
    expect(read.bulletin?.status).toBe("ok");
  });

  it("date la lecture de son début", async () => {
    let clock = 1000;
    const read = await run("", { now: () => clock, tiles: async () => { clock = 9000; return relief(() => 35); } });
    expect(read.readAt).toBe(1000);
  });
});

const deps = (patch: Partial<TerrainDeps> = {}): TerrainDeps => ({
  tiles: async () => relief(() => 35),
  zones: async (list) => list.map(() => ["france"]),
  fetcher: async () => new Response(JSON.stringify({ features: [], numberMatched: 0, numberReturned: 0 })),
  inventory: vi.fn(async () => []),
  bulletins: { slf: vi.fn(async () => ({ status: "ok" as const, bulletins: [bulletin(hour(4, 17), hour(5, 17))], receivedAt: 0 })), euregio: vi.fn(), massifs: async () => [] },
  now: () => hour(4, 20),
  ...patch,
});
const swiss = (list: unknown[]) => list.map(() => ["suisse"]);
const run = (day: string, patch?: Partial<TerrainDeps>) => readTrackTerrain(gpxOf(line(1000)), { key: "k", day, ign: { enabled: true, url: "https://exemple.test/wfs" } }, deps(patch));

describe("lecture complète", () => {
  it("croise le bulletin à un instant pris dans le jour de la sortie, pas à maintenant", async () => {
    const read = await run("2027-01-05", { zones: async (list) => swiss(list), now: () => hour(4, 10) });
    expect(read.bulletin?.status).toBe("ok");
    expect(read.bulletin?.used).toMatchObject([{ source: "SLF (Suisse)", validFrom: hour(4, 17), validTo: hour(5, 17) }]);
    expect(read.bulletin?.portions[0]).toMatchObject({ problems: ["Neige soufflée"] });
  });

  it("annonce le bulletin qui ne couvre pas le jour, sans le croiser", async () => {
    const read = await run("2027-01-08", { zones: async (list) => swiss(list) });
    expect(read.bulletin).toMatchObject({ status: "no-bulletin", portions: [] });
    expect(read.bulletin?.outside).toEqual([{ source: "SLF (Suisse)", validFrom: hour(4, 17), validTo: hour(5, 17) }]);
  });

  it("sans jour choisi, ne demande aucun bulletin", async () => {
    const slf = vi.fn();
    const read = await run("", { zones: async (list) => swiss(list), bulletins: { slf, euregio: vi.fn(), massifs: async () => [] } });
    expect(read.bulletin).toBeNull();
    expect(slf).not.toHaveBeenCalled();
  });

  it("IGN en panne : dit en échec, jamais aucun glacier", async () => {
    const read = await run("", { fetcher: async () => new Response("", { status: 502 }) });
    expect(read.glaciers.failed).toEqual(["ign"]);
    expect(read.slopes.status).toBe("ok");
  });

  it("IGN suit la pagination, et dit une réponse restée tronquée", async () => {
    const page = (matched: number) => vi.fn(async () => new Response(JSON.stringify({ features: [{ properties: { cleabs: "X", nature: "Glacier, névé" }, geometry: { type: "Polygon", coordinates: square(300, 500)[0] } }], numberMatched: matched, numberReturned: 1 })));
    const two = page(2);
    expect((await run("", { fetcher: two })).glaciers.truncated).toBe(false);
    expect(two).toHaveBeenCalledTimes(2);
    const huge = page(100_000);
    expect((await run("", { fetcher: huge })).glaciers.truncated).toBe(true);
    expect(huge.mock.calls.length).toBeLessThan(20);
  });

  it("relief illisible ou trace trop étendue : les pentes le disent, les glaciers restent lus", async () => {
    expect((await run("", { tiles: async () => null })).slopes.status).toBe("too-wide");
    const failed = await run("", { tiles: async () => () => null });
    expect(failed.slopes.status).toBe("failed");
    expect(failed.glaciers.asked).toEqual(["ign"]);
  });

  it("limites illisibles : rien n'est dit couvert", async () => {
    const read = await run("", { zones: async () => null });
    expect(read.glaciers.asked).toEqual([]);
    expect(read.glaciers.uncovered).toHaveLength(1);
  });
});
