import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseGpx } from "@/shared/gpx/parse";
import { buildGpx } from "@/features/preparation-sorties/logique/sortie/export-gpx";
import { parseC2cRoute, type RouteDetails, type RouteSummary } from "@/features/itineraires/logique/c2c";
import { parseOverpassRoute } from "@/features/itineraires/logique/osm";
import { routeToGpx } from "@/features/itineraires/logique/route-gpx";
import { ROUTES_WARNING, isOld, routesNear, shortList, sourceDay } from "@/features/itineraires/logique/routes";

const fixture = (name: string): unknown => JSON.parse(readFileSync(`tests/fixtures/routes/${name}.json`, "utf8"));
const details = parseC2cRoute(fixture("c2c-itineraire"), fixture("c2c-historique")) as RouteDetails;
const CENTER = { lat: 45.0, lng: 6.0 };

const summary = (over: Partial<RouteSummary>): RouteSummary => ({
  source: "c2c", id: 1, name: "x", activities: [], grades: [], heightDiffUp: null, elevationMax: null,
  hasGeometry: true, bbox: null, at: null, ...over,
});

describe("liste commune", () => {
  it("trie par distance seulement, la qualité de la fiche n'y change rien", () => {
    const loin = { ...summary({ id: 1, at: { lat: 45.05, lon: 6 } }), quality: "great" };
    const pres = { ...summary({ id: 2, at: { lat: 45.001, lon: 6 } }), quality: "draft" };
    expect(routesNear([[loin, pres]], CENTER).map((r) => r.id)).toEqual([2, 1]);
  });

  it("mélange les sources : point pour camptocamp, rectangle pour OpenStreetMap (0 dedans)", () => {
    const c2c = summary({ id: 1, at: { lat: 45.02, lon: 6 } });
    const dedans = summary({ source: "osm", id: 2, bbox: [5.9, 44.9, 6.1, 45.1] });
    const loin = summary({ source: "osm", id: 3, bbox: [6.0, 45.1, 6.1, 45.2] });
    const list = routesNear([[c2c], [dedans, loin]], CENTER);
    expect(list.map((r) => r.id)).toEqual([2, 1, 3]);
    expect(list[0].distanceM).toBe(0);
    expect(list[1].distanceM).toBeGreaterThan(2000);
  });

  it("met en dernier ce qui n'a ni point ni rectangle", () => {
    const sans = summary({ id: 1 });
    const avec = summary({ id: 2, at: { lat: 46, lon: 7 } });
    expect(routesNear([[sans, avec]], CENTER).map((r) => r.id)).toEqual([2, 1]);
  });

  it("garde 50 itinéraires au plus par source, avant de mélanger", () => {
    const many = (source: "c2c" | "osm", n: number) =>
      Array.from({ length: n }, (_, i) => summary({ source, id: i + 1, at: { lat: 45 + i / 1000, lon: 6 } }));
    const list = routesNear([many("c2c", 60), many("osm", 10)], CENTER);
    expect(list.filter((r) => r.source === "c2c")).toHaveLength(50);
    expect(list.filter((r) => r.source === "osm")).toHaveLength(10);
  });
});

describe("liste courte de la zone", () => {
  const many = (source: "c2c" | "osm", n: number, lat: number) =>
    Array.from({ length: n }, (_, i) => summary({ source, id: i + 1, at: { lat: lat + i / 1000, lon: 6 } }));
  const count = (list: Array<{ source: string }>, source: string) => list.filter((r) => r.source === source).length;

  it("laisse sa moitié à camptocamp même quand les sentiers sont tous plus proches, sans changer l'ordre par distance", () => {
    const all = routesNear([many("c2c", 20, 45.1), many("osm", 30, 45)], CENTER);
    const shown = shortList(all, 12);
    expect([count(shown, "c2c"), count(shown, "osm")]).toEqual([6, 6]);
    expect(shown.map((r) => r.distanceM)).toEqual(shown.map((r) => r.distanceM).sort((a, b) => a - b));
    expect(shown.filter((r) => r.source === "c2c").map((r) => r.id)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("donne à l'autre source les places qu'une source ne remplit pas", () => {
    const shown = shortList(routesNear([many("c2c", 2, 45.1), many("osm", 30, 45)], CENTER), 12);
    expect([count(shown, "c2c"), count(shown, "osm")]).toEqual([2, 10]);
  });

  it("rend tout quand la liste tient", () => {
    const all = routesNear([many("c2c", 3, 45.1), many("osm", 4, 45)], CENTER);
    expect(shortList(all, 12)).toEqual(all);
    expect(shortList([], 12)).toEqual([]);
  });
});

describe("ancienneté", () => {
  it("signale au-delà de 5 ans seulement", () => {
    expect(isOld("2017-01-30", 2026)).toBe(true);
    expect(isOld("2024-05-01", 2026)).toBe(false);
    expect(isOld(null, 2026)).toBe(false);
  });
});

describe("GPX d'un itinéraire en ligne", () => {
  const gpx = routeToGpx(details, "2026-12-08");

  it("se relit : un segment de 65 points, le nom, la provenance", () => {
    const parsed = parseGpx(gpx);
    expect(parsed.segments).toHaveLength(1);
    expect(parsed.segments[0].source).toBe("track");
    expect(parsed.segments[0].points).toHaveLength(65);
    expect(parsed.name).toBe(details.name);
    expect(parsed.origin).toEqual({
      source: "c2c", id: details.id, name: details.name, pageUrl: details.pageUrl, licence: details.licence,
      modified: details.modified, copied: "2026-12-08", grades: details.grades, cut: false, gaps: false, authors: details.authors,
    });
  });

  it("se relit aussi pour un sentier OpenStreetMap, provenance entière", () => {
    const osm = parseOverpassRoute(fixture("overpass-relation"), [6.35, 45.0, 6.45, 45.1])!;
    const parsed = parseGpx(routeToGpx(osm, "2026-12-08"));
    expect(parsed.origin).toEqual({
      source: "osm", id: osm.id, name: osm.name, pageUrl: osm.pageUrl, licence: osm.licence,
      modified: osm.modified, copied: "2026-12-08", grades: osm.grades, cut: osm.cut, gaps: osm.gaps,
    });
  });

  it("garde une provenance relisible quand camptocamp renvoie une adresse inattendue", () => {
    const odd = parseC2cRoute(
      { ...(fixture("c2c-itineraire") as object), license: { id: "CC-BY-SA-3.0", url: "https://exemple.org/licence", attribution_url: "https://exemple.org/histoire" } },
      fixture("c2c-historique"),
    ) as RouteDetails;
    expect(odd.licence.url).toBe("https://creativecommons.org/licenses/by-sa/3.0/");
    expect(odd.licence.attributionUrl).toBe(`https://www.camptocamp.org/routes/history/${odd.id}/fr`);
    expect(parseGpx(routeToGpx(odd, "2026-12-08")).origin?.licence).toEqual(odd.licence);
  });

  it("porte l'avertissement, la licence et la date de copie", () => {
    expect(gpx).toContain('creator="AlpiSafe"');
    expect(gpx).toContain('xmlns:alpisafe="https://alpisafe.fr/gpx/1"');
    expect(gpx).toContain(`<desc>${ROUTES_WARNING}</desc>`);
    expect(gpx).toContain(`<link href="${details.pageUrl}"`);
    expect(gpx).toContain("<license>");
    expect(gpx).toContain("2026-12-08");
    expect(gpx).not.toContain("<rte>");
  });

  it("ne dit ni « sûr » ni « recommandé »", () => {
    expect(gpx).not.toMatch(/sûr|recommandé/i);
  });

  it("écrit un trkseg par segment, sans les relier", () => {
    const a = [{ lat: 45, lon: 6 }, { lat: 45.001, lon: 6 }];
    const b = [{ lat: 45.01, lon: 6.01 }, { lat: 45.011, lon: 6.01 }];
    const out = routeToGpx({ ...details, segments: [a, b] }, "2026-12-08", [[1000, 1010], [null, 1100]]);
    expect(out.match(/<trkseg>/g)).toHaveLength(2);
    const parsed = parseGpx(out);
    expect(parsed.segments.map((s) => s.points.length)).toEqual([2, 2]);
    expect(parsed.segments[0].points[0].ele).toBe(1000);
    expect(parsed.segments[1].points[0].ele).toBeNull();
  });

  it("garde cut et gaps, et protège le texte des contributeurs", () => {
    const rude = { ...details, name: 'Col <b>"x"</b> & co', cut: true, gaps: true, grades: [{ scale: 'T "CAS"', value: "T<2" }] };
    const out = routeToGpx(rude, "2026-12-08");
    expect(out).not.toContain("<b>");
    const origin = parseGpx(out).origin;
    expect(origin?.name).toBe('Col <b>"x"</b> & co');
    expect(origin?.cut).toBe(true);
    expect(origin?.gaps).toBe(true);
    expect(origin?.grades).toEqual([{ scale: 'T "CAS"', value: "T<2" }]);
  });

  it("garde la provenance quand AlpiSafe réécrit le fichier", () => {
    const parsed = parseGpx(gpx);
    const again = parseGpx(buildGpx({ name: parsed.name, gpx: parsed, checkpoints: [] }));
    expect(again.origin).toEqual(parsed.origin);
    expect(again.origin).toBeDefined();
  });

  it("relit les apostrophes de la provenance", () => {
    const route = { ...details, name: "Col d'Arsine", grades: [{ scale: "échelle d'essai", value: "T'2" }], licence: { ...details.licence, name: "licence d'essai" } };
    const parsed = parseGpx(routeToGpx(route, "2026-12-08"));
    expect(parsed.name).toBe("Col d'Arsine");
    expect(parsed.origin?.name).toBe("Col d'Arsine");
    expect(parsed.origin?.grades).toEqual([{ scale: "échelle d'essai", value: "T'2" }]);
    expect(parsed.origin?.licence.name).toBe("licence d'essai");
  });
});

describe("date de la source à l'écran", () => {
  it("écrit un vrai jour en toutes lettres", () => {
    expect(sourceDay("2020-11-06")).toBe("6 novembre 2020");
    expect(sourceDay("2024-02-29")).toBe("29 février 2024");
    expect(sourceDay("2022-12-01")).toBe("1er décembre 2022");
  });

  it("ne lève jamais pour un jour impossible ou absent : rien à afficher", () => {
    for (const day of ["2020-13-01", "2023-02-29", "2020-00-10", "x", "", null]) expect(sourceDay(day)).toBeNull();
  });
});

describe("ordre des métadonnées GPX 1.1", () => {
  it("écrit name, desc, copyright, link puis time, et la relecture garde la provenance", () => {
    const gpx = routeToGpx(details, "2026-12-08");
    const metadata = gpx.slice(gpx.indexOf("<metadata>"), gpx.indexOf("</metadata>"));
    const at = (tag: string) => metadata.indexOf(`<${tag}`);
    for (const tag of ["name", "desc", "copyright", "link", "time"]) expect(at(tag)).toBeGreaterThan(-1);
    expect(at("name")).toBeLessThan(at("desc"));
    expect(at("desc")).toBeLessThan(at("copyright"));
    expect(at("copyright")).toBeLessThan(at("link"));
    expect(at("link")).toBeLessThan(at("time"));
    expect(parseGpx(gpx).origin?.pageUrl).toBe(details.pageUrl);
  });
});

describe("contributeurs camptocamp dans le GPX exporté", () => {
  const metadata = (gpx: string) => gpx.slice(gpx.indexOf("<metadata>"), gpx.indexOf("</metadata>"));
  const named = { ...details, authors: ['Alice <a> & "Bob"', "Zoé, guide"] };

  it("les nomme un par un dans copyright, avec la licence de la fiche et le lien", () => {
    const head = metadata(routeToGpx(named, "2026-12-08"));
    expect(head).toContain('<copyright author="Alice &lt;a&gt; &amp; &quot;Bob&quot;, Zoé, guide (contributeurs de camptocamp.org)">');
    expect(head).toContain(`<license>${details.licence.url}</license>`);
    expect(head).toContain(`<link href="${details.pageUrl}"/>`);
  });

  it("les garde à la relecture et à la réécriture, virgules comprises", () => {
    const parsed = parseGpx(routeToGpx(named, "2026-12-08"));
    expect(parsed.origin?.authors).toEqual(named.authors);
    expect(parseGpx(buildGpx({ name: parsed.name, gpx: parsed, checkpoints: [] })).origin?.authors).toEqual(named.authors);
  });

  it("sans noms lus, renvoie vers la page camptocamp", () => {
    for (const authors of [[], undefined]) {
      const gpx = routeToGpx({ ...details, authors }, "2026-12-08");
      expect(metadata(gpx)).toContain('<copyright author="contributeurs : voir la page camptocamp">');
      expect(metadata(gpx)).toContain(`<link href="${details.pageUrl}"/>`);
      expect(parseGpx(gpx).origin?.authors).toBeUndefined();
    }
  });
});
