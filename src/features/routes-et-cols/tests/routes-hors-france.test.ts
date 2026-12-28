import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import RoutesSection from "@/features/routes-et-cols/composants/RoutesSection";
import type { RoadsNearby } from "@/features/routes-et-cols/composants/useRoads";
import { createNavarreRelay } from "@/features/routes-et-cols/donnees/navarre-server";
import { createRoads, type Roads } from "@/features/routes-et-cols/donnees/roads";
import { nearbyEvents, sectorsFor } from "@/features/routes-et-cols/logique/events";
import { parseNavarre } from "@/features/routes-et-cols/logique/navarre";
import { buildCols, TILES, tileQuery } from "@/features/routes-et-cols/logique/cols-build";
import { colsNear, isOldBase, onlyFrance, readColsFile, readDeclaration, type ColsFile } from "@/features/routes-et-cols/logique/osm-cols";
import boundaries from "@/features/preparation-sorties/donnees/limites-administratives.json";
import { overpassRequest } from "@/shared/osm/osm-server";

const fixtureText = (name: string) => readFileSync(path.join(__dirname, "../../../../tests/fixtures/routes-et-cols", name), "utf8");
const NOW = Date.parse("2026-12-28T07:00:00+01:00");
const furka = { lat: 46.57, lng: 8.42 };
const larrau = { lat: 42.91, lng: -1.09 };
const grenoble = { lat: 45.19, lng: 5.72 };
const way = (id: number, tags: Record<string, string>, center = { lat: 46.57, lon: 8.42 }) => ({ type: "way", id, center, tags: { highway: "primary", ...tags } });
const answer = (elements: unknown[]) => ({ osm3s: { timestamp_osm_base: "2026-12-27T21:21:36Z" }, elements });

describe("restrictions saisonnières d'OpenStreetMap", () => {
  it("lit la forme des mois, en majuscules ou non, avec ou sans jour", () => {
    expect(readDeclaration("access:conditional", "no @ (Nov-May)")).toEqual({ kind: "months", from: { month: 11 }, to: { month: 5 } });
    expect(readDeclaration("motor_vehicle:conditional", "no @ (nov-may)")).toEqual({ kind: "months", from: { month: 11 }, to: { month: 5 } });
    expect(readDeclaration("access:conditional", "no @ Nov 15-May 01")).toEqual({ kind: "months", from: { month: 11, day: 15 }, to: { month: 5, day: 1 } });
  });

  it("lit « winter » sans mois, access:winter et seasonal=yes", () => {
    expect(readDeclaration("access:conditional", "no @ winter")).toEqual({ kind: "winter" });
    expect(readDeclaration("access:winter", "no")).toEqual({ kind: "winter" });
    expect(readDeclaration("motor_vehicle:winter", "no")).toEqual({ kind: "winter" });
    expect(readDeclaration("seasonal", "yes")).toEqual({ kind: "seasonal" });
  });

  it("ne devine jamais une forme qu'il ne comprend pas", () => {
    for (const [key, value] of [
      ["access:conditional", "no @ (Nov-Apr; May 19:30-06:00)"], ["access:conditional", "no @ (Dec-Mar Mo-Su 00:00-24:00)"],
      ["access:conditional", "destination @ (Nov-May)"], ["access:winter", "impassable"], ["seasonal", "summer"], ["access:conditional", "no @ snow"],
    ]) expect(readDeclaration(key, value)).toBeNull();
  });

  const build = (...responses: unknown[]) => buildCols(responses, boundaries, "2026-12-28")!;
  const near = (file: ColsFile, from = furka) => colsNear(file, from);

  it("prépare : tronçons rattachés au col, texte brut, identifiant OSM, date de la base", () => {
    const file = build(JSON.parse(fixtureText("osm-cols-furka.json")));
    expect(file).toMatchObject({ osm: "2026-12-27T21:21:36Z", prepared: "2026-12-28" });
    const list = near(readColsFile(JSON.parse(JSON.stringify(file)))!);
    const pass = list.find((entry) => entry.pass === "Furkapass")!;
    expect(pass).toMatchObject({ id: "n1457531552", ele: "2429", roads: ["19 Furkastrasse"], declarations: [{ key: "access:conditional", value: "no @ (Oct-May)" }] });
    expect(pass.distanceM).toBeLessThan(1000);
    expect(list.find((entry) => entry.pass === "Sustenpass")!.roads).toEqual(["11 Sustenstrasse"]);
    // Hors de tout col : la route, par son numéro ou son nom ; un horaire de navette n'est pas saisonnier.
    expect(list.some((entry) => entry.pass === null && entry.roads[0] === "561 Tremolastrasse" && entry.id.startsWith("w"))).toBe(true);
    expect(JSON.stringify(list)).not.toContain("09:50");
    expect(list.some((entry) => entry.declarations.some((one) => one.value.includes("Dec-Mar")))).toBe(true);
    expect(list.map((entry) => entry.distanceM)).toEqual([...list.map((entry) => entry.distanceM)].sort((a, b) => a - b));
  });

  it("garde un col qui porte lui-même la restriction", () => {
    const node = { type: "node", id: 9, lat: 46.57, lon: 8.42, tags: { mountain_pass: "yes", name: "Col fictif", "access:winter": "no" } };
    expect(near(build(answer([node])))).toMatchObject([{ pass: "Col fictif", declarations: [{ key: "access:winter", value: "no" }] }]);
  });

  it("ne réunit que les tronçons voisins d'un même numéro, sans doubler ceux vus dans deux carreaux", () => {
    const tags = { ref: "11", "access:winter": "no" };
    const tile = answer([way(1, tags), way(2, tags, { lat: 46.58, lon: 8.42 }), way(3, tags, { lat: 47.2, lon: 9.9 })]);
    const file = build(tile, tile);
    expect(file.entries).toHaveLength(2);
    // Deux points par tronçon regroupé : la distance ne part pas d'un seul bout.
    expect(near(file)[0].distanceM).toBeLessThan(100);
    expect(near(file, { lat: 46.58, lng: 8.42 })[0].distanceM).toBeLessThan(100);
  });

  it("ne répète pas une même route : le tronçon le plus proche suffit", () => {
    const at = (lat: number) => ({ lat, lon: 8.42 });
    const file = build(answer([
      way(1, { ref: "19", name: "Furkastrasse", "access:winter": "no" }, at(46.57)),
      way(2, { ref: "19", "access:winter": "no" }, at(46.65)),
      way(3, { ref: "19", seasonal: "yes" }, at(46.7)),
      way(4, { "access:winter": "no" }, at(46.6)), way(5, { "access:winter": "no" }, at(46.66)),
    ]));
    expect(near(file).map((entry) => entry.id)).toEqual(["w1", "w4", "w5", "w3"]);
  });

  it("écarte ce qui n'est qu'en France, au-delà du rayon, ou non saisonnier", () => {
    const file = build(answer([
      way(1, { "access:winter": "no" }, { lat: 45.19, lon: 5.72 }),
      way(2, { "access:conditional": "no @ winter" }, { lat: 47.5, lon: 8.42 }),
      way(3, { "access:conditional": "no @ (20:00-07:00)" }),
      way(4, { "access:winter": "yes" }),
      way(5, { seasonal: "no" }),
    ]));
    expect(file.entries).toHaveLength(1);
    expect(near(file)).toEqual([]);
  });

  it("côté français : la BD TOPO suffit ; un col frontière reste", () => {
    expect(onlyFrance(["france"])).toBe(true);
    expect(onlyFrance(["france", "savoie", "italie"])).toBe(false);
    expect(onlyFrance(["andorre"])).toBe(false);
    expect(onlyFrance([])).toBe(false);
  });

  it("dit qui est interdit, la route non déneigée, et la mention venue d'une route voisine", () => {
    const file = build(answer([way(1, { "vehicle:winter": "no" }), way(2, { winter_service: "no", ref: "2" }), way(3, { "motorcar:conditional": "no @ winter", ref: "3" }), way(4, { snowplowing: "yes", ref: "4" })]));
    const html = show({ osm: { status: "ok", list: near(file), dataDate: file.osm } }, furka);
    expect(html).toContain("Interdit aux véhicules, vélos compris, en hiver (mois non précisés)");
    expect(html).toContain("Déclarée non déneigée dans OpenStreetMap");
    expect(html).toContain("Interdit aux voitures en hiver");
    expect(html).not.toContain("snowplowing = yes");
    expect(html).not.toContain("Mention relevée");
    const fromRoad = build(JSON.parse(fixtureText("osm-cols-furka.json")));
    expect(show({ osm: { status: "ok", list: near(fromRoad), dataDate: fromRoad.osm } }, furka)).toContain("Mention relevée sur une route à moins de 1,5 km du col.");
    expect(tileQuery(TILES[0])).toContain('["winter_service"="no"]');
  });

  it("hors de l'emprise du fichier : rien n'est annoncé", () => {
    for (const from of [{ lat: 48.2, lng: 16.4 }, { lat: 44, lng: 12 }]) expect(sectorsFor(from).osm).toBe(false);
  });

  it("réponse ou fichier illisibles : null", () => {
    expect(buildCols([{ remark: "x" }], boundaries, "2026-12-28")).toBeNull();
    expect(buildCols([{ elements: [], remark: "Query timed out" }], boundaries, "2026-12-28")).toBeNull();
    expect(readColsFile(null)).toBeNull();
    expect(readColsFile({ osm: "2026-12-27T21:21:36Z", entries: [["x"]] })).toBeNull();
  });

  it("dit le fichier ancien au-delà de 12 mois", () => {
    expect(isOldBase("2026-12-27T21:21:36Z", Date.parse("2027-12-27T00:00:00Z"))).toBe(false);
    expect(isOldBase("2026-12-27T21:21:36Z", Date.parse("2027-12-29T00:00:00Z"))).toBe(true);
  });

  it("carreaux bornés, filtres de clé, et plus aucun type « cols » au relais", () => {
    expect(TILES.length * 3).toBeLessThanOrEqual(60);
    const query = tileQuery(TILES[0]);
    expect(query).toContain(`[bbox:${TILES[0].join(",")}]`);
    for (const key of ["access:conditional", "motor_vehicle:conditional", "access:winter", "motor_vehicle:winter", "seasonal"]) expect(query).toContain(`["${key}"]`);
    expect(overpassRequest(new URLSearchParams({ kind: "cols", lat: "46.57", lng: "8.42" }))).toBeNull();
  });

  it("le fichier publié se lit, tient sous 300 Ko et garde les grands cols suisses", () => {
    const written = readFileSync(path.join(process.cwd(), "public/data/cols/cols-osm.json"), "utf8");
    expect(Buffer.byteLength(written)).toBeLessThan(300 * 1024);
    const file = readColsFile(JSON.parse(written))!;
    expect(near(file).map((entry) => entry.pass)).toContain("Furkapass");
    expect(JSON.parse(written).licence).toContain("ODbL");
  });
});

const csv = () => fixtureText("navarre.csv");
const HEADER = csv().split("\n")[0];

describe("fichier de Navarre", () => {
  it("lit BOM, guillemets et textes sur plusieurs lignes ; convertit les coordonnées", () => {
    const read = parseNavarre(csv())!;
    expect(read.updated).toBe("28 Dec 2026 06:34");
    expect(read.events).toHaveLength(4);
    const port = read.events[0];
    expect(port).toMatchObject({ source: "navarre", lang: "es", road: "NA-2011", place: "NA-2011 SALAZAR - FRANCIA PK 6", end: null, terms: ["Carretera cortada", "Meteorológicas", "NIEVE EN CALZADA"] });
    expect(port.text[0]).toContain("Port de Larrau");
    expect(port.natures).toEqual(["closed"]);
    expect(new Date(port.start!).toISOString().slice(0, 10)).toBe("2026-12-18");
    expect(port.points[0].lat).toBeCloseTo(42.95, 1);
    expect(port.points[0].lng).toBeCloseTo(-1.02, 1);
    expect(read.events.find((event) => event.road === "NA-1210")!.text[0]).toContain("Durante el horario nocturno");
    expect(nearbyEvents(read.events, larrau, NOW).map((event) => event.road)).toContain("NA-2011");
  });

  it("garde un guillemet doublé", () => {
    const row = `"28 Dec 2026 06:34","Aviso","NA-1 ""Alto""","18 Dec 2026","Leve","Carretera cortada","Obras","OBRAS","x","661911","4757855","NA-1","1"`;
    expect(parseNavarre(`${HEADER}\n${row}`)!.events[0].place).toBe('NA-1 "Alto"');
  });

  it("date illisible : ni heure ni début inventés", () => {
    const row = `"hier","Aviso","NA-1","bientôt","Leve","Carretera cortada","Obras","OBRAS","x","661911","4757855","NA-1","1"`;
    const read = parseNavarre(`${HEADER}\n${row}`)!;
    expect(read.updated).toBeNull();
    expect(read.events[0].start).toBeNull();
  });

  it("fichier vide, colonne manquante, coordonnées toutes illisibles : null ; en-tête seul : aucune ligne", () => {
    expect(parseNavarre("")).toBeNull();
    expect(parseNavarre("\ufeff")).toBeNull();
    expect(parseNavarre("<html>panne</html>")).toBeNull();
    expect(parseNavarre(csv().replace("Coord_X_en_EPSG_25830", "X"))).toBeNull();
    expect(parseNavarre(`${HEADER}\n"a","b","c","d","e","f","g","h","i","","","NA-1","1"`)).toBeNull();
    expect(parseNavarre(HEADER)!.events).toEqual([]);
  });

  const url = "https://navarre.example/incidencias.csv";
  it("relais : un seul appel pour tous pendant 15 min ; échec, délai et fichier trop gros retentés après 1 min", async () => {
    let now = NOW;
    const fetcher = vi.fn(async () => new Response(csv()));
    const relay = createNavarreRelay({ url, fetcher, now: () => now });
    await Promise.all([relay.read(), relay.read()]);
    now += 14 * 60_000;
    expect(await relay.read()).toMatchObject({ status: "ok", readAt: NOW });
    expect(fetcher).toHaveBeenCalledTimes(1);

    for (const bad of [
      async () => new Response("panne", { status: 503 }),
      async (): Promise<Response> => { throw new DOMException("trop long", "TimeoutError"); },
      async () => new Response(`${csv()}\n${"x".repeat(3_000_000)}`),
    ]) expect(await createNavarreRelay({ url, fetcher: bad, now: () => now }).read()).toEqual({ status: "failed" });
  });

  it("relais coupé par configuration : rien n'est appelé", async () => {
    const fetcher = vi.fn(async () => new Response(csv()));
    expect(await createNavarreRelay({ url: "off", fetcher }).read()).toEqual({ status: "off" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});

const off = { enabled: false, url: "" };
const providers = { bison: off, ign: off, bolzano: off };
const published = () => Response.json({ osm: "2026-12-27T21:21:36Z", prepared: "2026-12-28", entries: [] });

describe("lecture hors de France", () => {
  it("charge le fichier préparé, sans envoyer le point, et la Navarre dans son secteur", async () => {
    const urls: string[] = [];
    const roads = createRoads({ providers, fetcher: async (url) => { urls.push(url); return url.startsWith("/data") ? published() : Response.json({ status: "ok", events: [], updated: null, readAt: NOW }); } });
    expect(await roads.find(furka)).toMatchObject({ osm: { status: "ok", list: [], dataDate: "2026-12-27T21:21:36Z" } });
    expect(urls).toEqual(["/data/cols/cols-osm.json"]);
    urls.length = 0;
    await roads.find(larrau);
    expect(urls.sort()).toEqual(["/api/routes/navarre", "/data/cols/cols-osm.json"]);
  });

  it("départ français, même près d'une frontière : le fichier n'est pas chargé", async () => {
    const urls: string[] = [];
    const roads = createRoads({ providers, fetcher: async (url) => { urls.push(url); return published(); } });
    for (const from of [grenoble, { lat: 45.05, lng: 6.4 }]) expect((await roads.find(from)).osm).toBeNull();
    expect(urls).toEqual([]);
  });

  it("fichier absent ou illisible : échec dit, sans effacer l'autre source", async () => {
    for (const bad of [new Response("x", { status: 404 }), new Response("<html>")]) {
      const roads = createRoads({ providers, fetcher: async (url) => (url.startsWith("/data") ? bad : Response.json({ status: "ok", events: [], updated: null, readAt: NOW })) });
      expect(await roads.find(larrau)).toMatchObject({ osm: { status: "failed" }, navarre: { status: "ok" } });
    }
  });

  it("secteurs : OpenStreetMap hors de France, Navarre autour de la Navarre", () => {
    expect(sectorsFor(larrau)).toMatchObject({ navarre: true, osm: true });
    expect(sectorsFor(furka)).toMatchObject({ navarre: false, osm: true, france: false });
    expect(sectorsFor(grenoble)).toMatchObject({ navarre: false, osm: false });
    // Près de la frontière, côté français : le versant voisin est lu aussi.
    expect(sectorsFor({ lat: 45.68, lng: 6.88 })).toMatchObject({ france: true, osm: true });
  });
});

const show = (roads: Partial<Roads>, at: { lat: number; lng: number }) => {
  const search: RoadsNearby["search"] = { step: "found", from: at, askedAt: NOW, roads: { bison: null, ign: null, bolzano: null, navarre: null, osm: null, ...roads } };
  return renderToStaticMarkup(createElement(RoutesSection, { point: at, roads: { find: async () => {}, search } }));
};

describe("ce que l'écran dit hors de France", () => {
  const limit = "le 28/12/2026, le Port de Larrau (D26, NA-2011) n’en portait aucune";

  it("déclaré dans OpenStreetMap : texte brut, date de la base, jamais « ouvert » ni réouverture", () => {
    const html = show({ osm: { status: "ok", list: colsNear(buildCols([JSON.parse(fixtureText("osm-cols-furka.json"))], boundaries, "2026-12-28")!, furka), dataDate: "2026-12-27T21:21:36Z" } }, furka);
    expect(html).toContain("Saisi par des contributeurs d’OpenStreetMap, parfois depuis longtemps.");
    expect(html).toContain("Accès interdit d’octobre à mai");
    expect(html).toContain("access:conditional = no @ (Oct-May)");
    expect(html).toContain("Copie de la base du 27 décembre 2026.");
    expect(html).toContain("Forme non interprétée");
    expect(html).toContain(limit);
    expect(html).not.toMatch(/réouverture le|route ouverte\b|col ouvert/i);
  });

  it("rien trouvé : la limite reste affichée ; panne et fichier ancien dits", () => {
    const empty = show({ osm: { status: "ok", list: [], dataDate: "2026-12-27T21:21:36Z" } }, furka);
    expect(empty).toContain("Aucune restriction saisonnière trouvée dans OpenStreetMap à moins de 30 km du départ.");
    expect(empty).not.toContain("Le côté français");
    expect(show({ osm: { status: "ok", list: [], dataDate: "2026-12-27T21:21:36Z" } }, { lat: 45.68, lng: 6.88 })).toContain("Le côté français n’est pas repris ici : voir les fermetures de l’IGN.");
    expect(empty).toContain(limit);
    expect(show({ osm: { status: "failed" } }, furka)).toContain("Le fichier des restrictions déclarées n’a pas chargé.");
    expect(show({ osm: { status: "failed" } }, furka)).not.toContain("Aucune restriction saisonnière trouvée dans OpenStreetMap à moins de 30 km du départ.");
    expect(empty).not.toContain("Le côté français");
    expect(show({ osm: { status: "ok", list: [], dataDate: "2026-12-27T21:21:36Z" } }, { lat: 45.68, lng: 6.88 })).toContain("Le côté français n’est pas repris ici : voir les fermetures de l’IGN.");
    expect(show({ osm: { status: "ok", list: [], dataDate: "2024-01-01T00:00:00Z" } }, furka)).toContain("plus de 12 mois");
  });

  it("Navarre : espagnol gardé, traduction des seules valeurs connues, heure lue sans fraîcheur", () => {
    const read = parseNavarre(csv())!;
    const html = show({ navarre: { status: "ok", ...read, readAt: NOW } }, larrau);
    expect(html).toContain("Carretera cortada (route coupée)");
    expect(html).toContain("NIEVE EN CALZADA (neige sur la chaussée)");
    expect(html).toContain('lang="es"');
    expect(html).toContain("28 Dec 2026 06:34");
    expect(html).toContain("fuseau non précisé");
    expect(html).toContain("Fuente de los datos: Gobierno de Navarra");
    expect(html).toContain("Ça ne veut pas dire que la route est ouverte.");
    expect(html).toContain("une « route coupée » peut ne viser que certains véhicules");
    expect(show({ navarre: { status: "ok", ...read, readAt: NOW }, osm: { status: "ok", list: [], dataDate: "2026-12-27T21:21:36Z" } }, larrau)).toContain("Ce n’est pas ton trajet");
    expect(html).not.toContain("plus d’un jour");
    expect(show({ navarre: { status: "ok", ...read, updated: "26 Dec 2026 06:00", readAt: NOW } }, larrau)).toContain("Fichier ancien (plus d’un jour)");
    expect(show({ navarre: { status: "failed" } }, larrau)).toContain("La Navarre n’a pas répondu.");
  });
});
