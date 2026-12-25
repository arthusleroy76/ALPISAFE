import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { haversineM } from "@/shared/trace/stats";
import { CLIP_MARGIN_M, widen, type Bbox } from "@/shared/geo/geo";
import { GAP_M, clip, overpassListQuery, overpassRouteQuery, overpassTimedOut, overpassUrl, parseOverpassList, parseOverpassRoute, stitch } from "@/features/itineraires/logique/osm";

const fixture = (name: string): unknown => JSON.parse(readFileSync(`tests/fixtures/routes/${name}.json`, "utf8"));
/** Réponses réelles d'Overpass, enregistrées le 8 décembre 2026 : la liste (36 relations, 14 nommées) et le GR 54 (relation 2909096). */
const liste = fixture("overpass-liste");
const relation = fixture("overpass-relation");
/** Overpass a dépassé son délai : code 200, mais `remark` et rien (liste) ou la relation sans ses chemins (fiche). Bâties sur les réponses réelles. */
const listeDelai = fixture("overpass-liste-delai");
const relationDelai = fixture("overpass-relation-delai");

const AREA: Bbox = [6.35, 45.0, 6.45, 45.1];
const at = (lat: number, lon: number) => ({ lat, lon });
/** Un point à `m` mètres au nord de (45, 6). */
const north = (m: number) => at(45 + m / 111_195, 6);

describe("demandes Overpass", () => {
  it("écrit la requête de liste, selon l'activité", () => {
    expect(overpassListQuery(AREA, "randonnee")).toBe(
      '[out:json][timeout:25];relation["type"="route"]["route"~"^(hiking|foot)$"](45,6.35,45.1,6.45);out tags bb 50;',
    );
    expect(overpassListQuery(AREA, "vtt")).toContain('["route"~"^(mtb)$"]');
    expect(overpassListQuery(AREA, "")).toContain('["route"~"^(hiking|foot|mtb)$"]');
  });

  it("reconnaît un circuit VTT, et le lie à sa carte Waymarked Trails", () => {
    const vtt = { elements: [{ type: "relation", id: 5, tags: { route: "mtb", name: "Circuit fictif" }, bounds: { minlat: 45, minlon: 6.35, maxlat: 45.1, maxlon: 6.45 } }] };
    expect(parseOverpassList(vtt)![0].activities).toEqual(["mountain_biking"]);
    const sheet = parseOverpassRoute({ elements: [{ type: "relation", id: 5, tags: { route: "mtb", name: "Circuit fictif" }, members: [] }] }, AREA)!;
    expect(sheet.activities).toEqual(["mountain_biking"]);
    expect(sheet.links).toEqual([{ label: "Waymarked Trails", url: "https://mtb.waymarkedtrails.org/#route?id=5" }]);
    const hiking = parseOverpassRoute({ elements: [{ type: "relation", id: 6, tags: { route: "hiking", name: "Sentier fictif" }, members: [] }] }, AREA)!;
    expect(hiking.links[0].url).toBe("https://hiking.waymarkedtrails.org/#route?id=6");
  });

  it("demande la relation puis ses chemins dans la zone élargie", () => {
    const [w, s, e, n] = widen(AREA, CLIP_MARGIN_M);
    const query = overpassRouteQuery(2909096, AREA);
    expect(query).toContain("relation(2909096);out meta;");
    expect(query).toContain("way(r)(");
    expect(query).toContain("out geom;");
    const box = /way\(r\)\(([^)]*)\)/.exec(query)![1].split(",").map(Number);
    expect(box[0]).toBeCloseTo(s, 4);
    expect(box[1]).toBeCloseTo(w, 4);
    expect(box[2]).toBeCloseTo(n, 4);
    expect(box[3]).toBeCloseTo(e, 4);
  });

  it("met la requête dans ?data=", () => {
    const url = overpassUrl("https://overpass-api.de/api/interpreter", "[out:json];");
    expect(url).toBe("https://overpass-api.de/api/interpreter?data=%5Bout%3Ajson%5D%3B");
  });
});

describe("parseOverpassList", () => {
  it("garde les relations avec un nom ou une réf", () => {
    const routes = parseOverpassList(liste)!;
    expect(routes).toHaveLength(14);
    const gr54 = routes.find((r) => r.id === 2909096)!;
    expect(gr54.name).toBe("GR 54 · Tour de l'Oisans et Écrins");
    expect(gr54).toMatchObject({ source: "osm", grades: [], hasGeometry: true, at: null, heightDiffUp: null, elevationMax: null });
    expect(gr54.bbox).toEqual([6.0277606, 44.7600933, 6.5091205, 45.0928975]);
  });

  it("n'accepte pas une réponse illisible", () => {
    expect(parseOverpassList({})).toBeNull();
    expect(parseOverpassList(null)).toBeNull();
  });
});

describe("stitch", () => {
  const A = at(45, 6), B = at(45.001, 6), C = at(45.002, 6);

  it("colle deux chemins bout à bout", () => {
    const ways = new Map([[1, [A, B]], [2, [B, C]]]);
    expect(stitch([1, 2], ways)).toEqual([[A, B, C]]);
  });

  it("retourne un chemin donné à l'envers", () => {
    const ways = new Map([[1, [A, B]], [2, [C, B]]]);
    expect(stitch([1, 2], ways)).toEqual([[A, B, C]]);
  });

  it("coupe à plus de 20 m et colle à 15 m", () => {
    expect(GAP_M).toBe(20);
    const far = new Map([[1, [north(0), north(100)]], [2, [north(125), north(300)]]]);
    expect(stitch([1, 2], far)).toHaveLength(2);
    const near = new Map([[1, [north(0), north(100)]], [2, [north(115), north(300)]]]);
    expect(stitch([1, 2], near)).toHaveLength(1);
    expect(haversineM(north(100), north(125))).toBeGreaterThan(GAP_M);
  });

  it("coupe quand un chemin de l'ordre est hors de la carte", () => {
    const ways = new Map([[1, [A, B]], [3, [B, C]]]);
    expect(stitch([1, 2, 3], ways)).toEqual([[A, B], [B, C]]);
  });
});

describe("clip", () => {
  const box: Bbox = [0, 0, 10, 10];
  const line = [at(5, 1), at(5, 5), at(5, 20), at(5, 30), at(6, 5), at(6, 8)].map(({ lat, lon }) => ({ lat, lon }));

  it("coupe une ligne qui sort puis revient", () => {
    const result = clip([line], box);
    expect(result.cut).toBe(true);
    expect(result.segments).toHaveLength(2);
    const original = new Set(line.map((p) => `${p.lat},${p.lon}`));
    for (const p of result.segments.flat()) expect(original.has(`${p.lat},${p.lon}`)).toBe(true);
  });

  it("ne coupe rien quand tout est dedans", () => {
    expect(clip([[at(1, 1), at(2, 2)]], box)).toEqual({ segments: [[at(1, 1), at(2, 2)]], cut: false });
  });

  it("fait disparaître un segment de moins de 2 points", () => {
    expect(clip([[at(1, 1), at(50, 50)]], box)).toEqual({ segments: [], cut: true });
  });
});

describe("parseOverpassRoute", () => {
  it("lit le GR 54 autour de la zone", () => {
    const area: Bbox = [6.35, 45.0, 6.45, 45.1];
    const route = parseOverpassRoute(relation, area)!;
    expect(route.id).toBe(2909096);
    expect(route.name).toBe("GR 54 · Tour de l'Oisans et Écrins");
    expect(route.modified).toBe("2026-12-08");
    expect(route.pageUrl).toBe("https://www.openstreetmap.org/relation/2909096");
    expect(route.links).toContainEqual({ label: expect.any(String), url: "https://hiking.waymarkedtrails.org/#route?id=2909096" });
    expect(route.licence.name).toBe("ODbL");
    expect(route.licence.attributionUrl).toBe(route.pageUrl);
    expect(route.hasGeometry).toBe(true);
    expect(route.segments.length).toBeGreaterThan(0);
    expect(route.cut).toBe(true);
    const [w, s, e, n] = widen(area, CLIP_MARGIN_M);
    for (const p of route.segments.flat()) {
      expect(p.lon).toBeGreaterThanOrEqual(w);
      expect(p.lon).toBeLessThanOrEqual(e);
      expect(p.lat).toBeGreaterThanOrEqual(s);
      expect(p.lat).toBeLessThanOrEqual(n);
    }
  });

  it("sans aucun chemin dans la zone : pas de géométrie", () => {
    const only = { elements: [(relation as { elements: unknown[] }).elements[0]] };
    const route = parseOverpassRoute(only, AREA)!;
    expect(route.segments).toEqual([]);
    expect(route.hasGeometry).toBe(false);
    expect(route.cut).toBe(true);
  });

  it("un horodatage de relation impossible ne donne aucune date", () => {
    const [first, ...rest] = (relation as { elements: Array<Record<string, unknown>> }).elements;
    const odd = { elements: [{ ...first, timestamp: "2026-13-08T11:24:06Z" }, ...rest] };
    expect(parseOverpassRoute(odd, AREA)!.modified).toBeNull();
  });

  it("n'accepte pas une réponse sans relation", () => {
    expect(parseOverpassRoute({ elements: [] }, AREA)).toBeNull();
    expect(parseOverpassRoute("x", AREA)).toBeNull();
  });
});

describe("délai dépassé chez Overpass", () => {
  it("une liste vide avec une erreur d'exécution n'est pas une zone sans sentier", () => {
    expect(overpassTimedOut(listeDelai, "relation")).toBe(true);
    expect(overpassTimedOut(liste, "relation")).toBe(false);
    expect(overpassTimedOut({ elements: [] }, "relation")).toBe(false);
  });

  it("une relation sans ses chemins, avec une erreur d'exécution, n'est pas une relation hors zone", () => {
    expect(overpassTimedOut(relationDelai, "way")).toBe(true);
    expect(overpassTimedOut(relation, "way")).toBe(false);
    expect(overpassTimedOut({ elements: [(relation as { elements: unknown[] }).elements[0]] }, "way")).toBe(false);
  });

  it("toute remarque sans rien de demandé compte comme un dépassement ; une remarque avec des résultats non", () => {
    expect(overpassTimedOut({ elements: [], remark: "Query ran out of memory" }, "relation")).toBe(true);
    expect(overpassTimedOut({ ...(liste as object), remark: "runtime remark: rien de grave" }, "relation")).toBe(false);
    expect(overpassTimedOut({ ...(liste as object), remark: "runtime error: Query timed out" }, "relation")).toBe(true);
  });
});
