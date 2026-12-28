import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  cleanHtml, groupHgRecords, officialId, officialKeyOf, officialTouched, parseHgRoute, parseNavarre, parsePacaList, parsePacaRoute,
} from "@/features/itineraires/logique/official";
import { createOfficialServer } from "@/features/itineraires/donnees/official-server";
import { createRoutes } from "@/features/itineraires/donnees/routes";
import { routeToGpx } from "@/features/itineraires/logique/route-gpx";
import { lengthOf, toggleSelection } from "@/features/itineraires/logique/route-compare";
import { parseGpx } from "@/shared/gpx/parse";
import { routeIdOf } from "@/shared/validation/links";

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const paca = fixture("paca-wfs.json");
const hgRecords = fixture("hg-records.json");
const hgExport = fixture("hg-export.json");
const navarre = fixture("navarre-wfs.json");

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const off = { enabled: false, url: "" };
const on = (url: string) => ({ enabled: true, url });
const PROVIDER = { c2c: off, osm: off, ch: off, paca: on("/x"), hg: on("/x"), nav: on("/data/nav.json") };
const QUEYRAS = { lat: 44.7, lng: 6.87 };
const LUCHON = { lat: 42.76, lng: 0.6 };
const RONCAL = { lat: 42.86, lng: -0.92 };

describe("territoire de chaque source", () => {
  const touched = (lat: number, lng: number) => officialTouched([lng - 0.06, lat - 0.045, lng + 0.06, lat + 0.045]);
  it("ne retient que les sources dont le territoire touche la zone", () => {
    expect(touched(QUEYRAS.lat, QUEYRAS.lng)).toEqual(["paca"]);
    expect(touched(LUCHON.lat, LUCHON.lng)).toEqual(["hg"]);
    expect(touched(RONCAL.lat, RONCAL.lng)).toEqual(["nav"]);
    expect(touched(45.92, 6.87)).toEqual([]);
  });
});

describe("Chemins des Parcs", () => {
  it("lit la liste, écarte les fiches d'un tiers", () => {
    const list = parsePacaList(paca)!;
    expect(list.map((r) => r.name)).toEqual(["SAINT-VÉRAN - Grand circuit de la mine", "MOLINES - La Gardiole de l'Alp"]);
    expect(list[0]).toMatchObject({ source: "off", lengthM: 15210.92, lengthFrom: "source", heightDiffUp: null, elevationMax: null, publisher: "Chemins des Parcs" });
    expect(list[0].grades).toEqual([{ value: "Moyen", scale: "niveau de randonnée selon le parc" }]);
    expect(list[0].bbox).not.toBeNull();
  });
  it("lit une fiche : date de la fiche, conseil nettoyé, attribution avec le parc", () => {
    const route = parsePacaRoute({ features: [paca.features[0]] })!;
    expect(route.modified).toBe("2025-11-12");
    expect(route.advice).toContain("RISQUE INCENDIE : le feu est l’ennemi de la forêt…");
    expect(route.advice).not.toMatch(/<|&[a-z]+;/);
    expect(route.licence.name).toContain("PNR Queyras");
    expect(route.licence.name).toContain("Licence Ouverte 2.0");
    expect(routeIdOf("off", route.pageUrl)).toBe(route.id);
  });
  it("réponse illisible : null, pas une zone vide", () => {
    expect(parsePacaList({})).toBeNull();
  });
});

describe("Haute-Garonne", () => {
  it("un itinéraire par nom", () => {
    const list = groupHgRecords(hgRecords)!;
    expect(list).toHaveLength(hgRecords.results.length);
    expect(list.map((r) => r.name)).toEqual([...list.map((r) => r.name)].sort((a, b) => a.localeCompare(b, "fr")));
    expect(list[0]).toMatchObject({ source: "off", bbox: null, hasGeometry: true });
    expect(officialKeyOf(list[0].id)).toBe("hg");
  });
  it("réunit les tronçons, les raccorde et retire la géométrie répétée", () => {
    const route = parseHgRoute(hgExport, "Le lac vert", "2026-12-27")!;
    const parts: unknown[][] = hgExport.features.flatMap((f: { geometry: { coordinates: unknown[][] } }) => f.geometry.coordinates);
    // Le dernier tronçon de la fixture répète le premier ; les points communs des raccords ne sont comptés qu'une fois.
    const distinct = new Set(parts.flat().map((p) => JSON.stringify(p)));
    const kept = new Set(route.segments.flat().map((p) => JSON.stringify([p.lon, p.lat])));
    expect([...kept].every((p) => distinct.has(p))).toBe(true);
    // Seuls des bouts plus courts que la tolérance de raccord peuvent manquer.
    expect(distinct.size - kept.size).toBeLessThanOrEqual(2);
    expect(route.segments.length).toBeLessThan(parts.length - 1);
    expect(route.modified).toBe("2026-12-27");
    expect(route.note).toContain("jeu entier");
    expect(route.id).toBe(officialId("hg", "Le lac vert"));
    expect(route.licence.name).toContain("Conseil départemental de la Haute-Garonne");
  });
});

describe("Navarre, GR 11", () => {
  it("une étape par tronçon, attribution imposée et titulaire cités", () => {
    const routes = parseNavarre(navarre)!;
    expect(routes.map((r) => r.name)).toEqual(expect.arrayContaining([expect.stringContaining("Isaba")]));
    expect(routes[0]).toMatchObject({ lengthFrom: "source", modified: "2024-10-23" });
    expect(routes[0].licence.name).toContain("Fuente de los datos: SITNA – Gobierno de Navarra");
    expect(routes[0].licence.name).toContain("Federación Navarra");
    expect(routes[0].links[0].url).toMatch(/^https:\/\/senderos\.nafarmendi\.org\//);
  });
});

describe("cleanHtml", () => {
  it("retire les balises et lit les entités", () => {
    expect(cleanHtml("<p>A&nbsp;&eacute;t&#233; &amp; l&rsquo;eau<br />suite</p>")).toBe("A été & l’eau suite");
  });
});

describe("relais du serveur", () => {
  const paths = { paca: on("https://paca.test/ows"), hg: on("https://hg.test/ds") };
  it("Chemins des Parcs : pratique à pied, parcs de montagne, sans tiers, rectangle en longitude, latitude ; réponse gardée", async () => {
    const fetcher = vi.fn(async () => json(paca));
    const server = createOfficialServer({ providers: paths, fetcher });
    const box = [6.8, 44.6, 6.9, 44.7] as const;
    expect((await server.list("paca", [...box])).status).toBe("ok");
    await server.list("paca", [...box]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const url = new URL(String(fetcher.mock.calls[0][0 as never]));
    const cql = url.searchParams.get("cql_filter")!;
    expect(cql).toContain("practice='À pied'");
    expect(cql).toContain("'PNR Préalpes d''Azur'");
    expect(cql).toContain("source IS NULL OR source=''");
    expect(cql).toContain("BBOX(geometry,6.8,44.6,6.9,44.7,'EPSG:4326')");
  });
  it("Haute-Garonne : un nom avec guillemet reste dans la chaîne ODSQL", async () => {
    const fetcher = vi.fn(async (url: string) => json(url.includes("exports") ? hgExport : { metas: { default: { modified: "2026-12-27T08:00:00+00:00" } } }));
    await createOfficialServer({ providers: paths, fetcher }).hgRoute('a" or 1=1 or nom_itineraire="b');
    const asked = fetcher.mock.calls.map((call) => new URL(call[0])).find((url) => url.pathname.endsWith("geojson"))!;
    expect(asked.searchParams.get("where")).toBe('nom_itineraire="a\\" or 1=1 or nom_itineraire=\\"b"');
  });
  it("source en échec : dit « failed », rien n'est gardé", async () => {
    const fetcher = vi.fn(async () => json({}, 500));
    const server = createOfficialServer({ providers: paths, fetcher });
    expect((await server.list("hg", [0.5, 42.7, 0.6, 42.8])).status).toBe("failed");
    await server.list("hg", [0.5, 42.7, 0.6, 42.8]);
    // La liste et la date du jeu, redemandées : aucun échec n'est gardé.
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
});

describe("recherche", () => {
  const answering = (over: Partial<Record<"paca" | "hg" | "nav", () => Promise<Response>>> = {}) =>
    vi.fn(async (url: string) => {
      if (url.includes("source=paca")) return (over.paca ?? (async () => json({ status: "ok", routes: parsePacaList(paca) })))();
      if (url.includes("source=hg")) return (over.hg ?? (async () => json({ status: "ok", routes: groupHgRecords(hgRecords) })))();
      return (over.nav ?? (async () => json(navarre)))();
    });
  it("ne demande que la source du territoire", async () => {
    const fetcher = answering();
    const found = await createRoutes({ provider: PROVIDER, fetcher }).list(QUEYRAS, "");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(found.routes).toHaveLength(2);
    expect(found.officialAsked).toEqual(["Chemins des Parcs"]);
    await createRoutes({ provider: PROVIDER, fetcher }).list({ lat: 45.9, lng: 6.87 }, "");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("rien hors de la randonnée", async () => {
    const fetcher = answering();
    await createRoutes({ provider: PROVIDER, fetcher }).list(QUEYRAS, "ski");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("source coupée ou lente : les autres réponses restent, l'absence est dite", async () => {
    const hang = () => Promise.reject(new DOMException("trop long", "TimeoutError"));
    const c2cRoute = { source: "c2c", id: 1, name: "X", activities: ["hiking"], grades: [], heightDiffUp: null, elevationMax: null, hasGeometry: false, bbox: null, at: null };
    const fetcher = vi.fn(async (url: string) => (url.includes("source=paca") ? hang() : json({ status: "ok", routes: [c2cRoute], cut: false })));
    const found = await createRoutes({ provider: { ...PROVIDER, c2c: on("x") }, fetcher }).list(QUEYRAS, "");
    expect(found.routes.map((r) => r.source)).toEqual(["c2c"]);
    expect(found.notes).toEqual([expect.stringContaining("Chemins des Parcs")]);
  });
  it("Navarre : fichier du site, seules les étapes de la zone ; la fiche ne redemande rien", async () => {
    const fetcher = answering();
    const client = createRoutes({ provider: PROVIDER, fetcher });
    const found = await client.list(RONCAL, "");
    expect(found.routes.length).toBeGreaterThan(0);
    const sheet = await client.details(found.routes[0], { bbox: [-1, 42.8, -0.8, 42.9] });
    expect(sheet.status).toBe("ok");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});

describe("Préparer puis Relire, et comparateur", () => {
  it("le GPX garde source, date, attribution et page", () => {
    const route = parsePacaRoute({ features: [paca.features[0]] })!;
    const read = parseGpx(routeToGpx(route, "2026-12-28"));
    expect(read.origin).toMatchObject({ source: "off", id: route.id, modified: "2025-11-12", pageUrl: route.pageUrl, licence: route.licence });
  });
  it("deux sources officielles différentes se comparent, longueurs distinctes", () => {
    const a = parsePacaRoute({ features: [paca.features[0]] })!;
    const b = parseHgRoute(hgExport, "Le lac vert", null)!;
    expect(toggleSelection(toggleSelection([], a), b)).toHaveLength(2);
    expect(lengthOf(a)!.from).toBe("source");
    expect(lengthOf(b)!.from).toBe("trace");
  });
});
