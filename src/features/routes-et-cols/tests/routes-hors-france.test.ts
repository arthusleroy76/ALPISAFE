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
import { colsQuery, outsideFrance, parseCols, readDeclaration } from "@/features/routes-et-cols/logique/osm-cols";
import { overpassQuery, overpassRequest } from "@/shared/osm/osm-server";

const file = (name: string) => readFileSync(path.join(__dirname, "../../../../tests/fixtures/routes-et-cols", name), "utf8");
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

  it("rattache les tronçons au col, garde le texte brut, et la date de la base", () => {
    const read = parseCols(JSON.parse(file("osm-cols-furka.json")), furka)!;
    expect(read.dataDate).toBe("2026-12-27T21:21:36Z");
    const pass = read.list.find((entry) => entry.pass === "Furkapass")!;
    expect(pass).toMatchObject({ ele: "2429", roads: ["19 Furkastrasse"], declarations: [{ key: "access:conditional", value: "no @ (Oct-May)" }] });
    expect(pass.distanceM).toBeLessThan(1000);
    expect(read.list.find((entry) => entry.pass === "Sustenpass")!.roads).toEqual(["11 Sustenstrasse"]);
    // Hors de tout col : la route, par son numéro ou son nom ; un horaire de navette n'est pas saisonnier.
    expect(read.list.some((entry) => entry.pass === null && entry.roads[0] === "561 Tremolastrasse")).toBe(true);
    expect(JSON.stringify(read.list)).not.toContain("09:50");
    expect(read.list.some((entry) => entry.declarations.some((one) => one.value.includes("Dec-Mar")))).toBe(true);
    expect(read.list.map((entry) => entry.distanceM)).toEqual([...read.list.map((entry) => entry.distanceM)].sort((a, b) => a - b));
  });

  it("garde un col qui porte lui-même la restriction", () => {
    const node = { type: "node", id: 9, lat: 46.57, lon: 8.42, tags: { mountain_pass: "yes", name: "Col fictif", "access:winter": "no" } };
    expect(parseCols(answer([node]), furka)!.list).toMatchObject([{ pass: "Col fictif", declarations: [{ key: "access:winter", value: "no" }] }]);
  });

  it("écarte ce qui est au-delà du rayon et les valeurs non saisonnières", () => {
    const list = parseCols(answer([
      way(2, { "access:conditional": "no @ winter" }, { lat: 47.5, lon: 8.42 }),
      way(3, { "access:conditional": "no @ (20:00-07:00)" }),
      way(4, { "access:winter": "yes" }),
      way(5, { seasonal: "no" }),
    ]), furka)!.list;
    expect(list).toEqual([]);
  });

  it("écarte le côté français (BD TOPO), garde un col frontière ou des limites non lues", () => {
    const entry = (id: number) => ({ id, point: furka, pass: null, ele: null, roads: [], declarations: [], distanceM: 1 });
    const list = [1, 2, 3].map(entry);
    expect(outsideFrance(list, [["france"], ["france", "italie"], ["suisse"]]).map((one) => one.id)).toEqual([2, 3]);
    expect(outsideFrance(list, null)).toHaveLength(3);
  });

  it("réponse illisible : null", () => {
    expect(parseCols({ remark: "x" }, furka)).toBeNull();
    expect(parseCols(null, furka)).toBeNull();
  });

  it("requête bornée, point arrondi, type fermé", () => {
    const query = colsQuery({ lat: 46.5701234, lng: 8.4201234 });
    expect(query).toContain("[bbox:46.30,8.03,46.84,8.81]");
    expect(query).not.toContain("46.5701234");
    for (const key of ["access:conditional", "motor_vehicle:conditional", "access:winter", "motor_vehicle:winter", "seasonal"]) expect(query).toContain(`["${key}"]`);
    const asked = overpassRequest(new URLSearchParams({ kind: "cols", lat: "46.57", lng: "8.42" }))!;
    expect(overpassQuery(asked)).toBe(colsQuery(furka));
    expect(overpassRequest(new URLSearchParams({ kind: "cols", lat: "146", lng: "8" }))).toBeNull();
  });
});

const csv = () => file("navarre.csv");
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
const providers = { bison: off, ign: off, bolzano: off, osm: { enabled: true } };

describe("lecture hors de France", () => {
  it("ne demande les nouvelles sources que dans leur secteur", async () => {
    const urls: string[] = [];
    const fetcher = async (url: string) => { urls.push(url); return Response.json(url.startsWith("/api/osm") ? { status: "ok", data: answer([]) } : { status: "ok", events: [], updated: null, readAt: NOW }); };
    const roads = createRoads({ providers, fetcher });
    await roads.find({ lat: 46.5701234, lng: 8.4201234 });
    expect(urls).toEqual(["/api/osm?kind=cols&lat=46.57&lng=8.42"]);
    urls.length = 0;
    await roads.find(larrau);
    expect(urls.sort()).toEqual(["/api/osm?kind=cols&lat=42.91&lng=-1.09", "/api/routes/navarre"]);
    urls.length = 0;
    expect(await roads.find(grenoble)).toMatchObject({ osm: null, navarre: null });
    expect(urls).toEqual([]);
  });

  it("panne et saturation dites, sans effacer l'autre source", async () => {
    const roads = createRoads({ providers, fetcher: async (url) => (url.startsWith("/api/osm") ? Response.json({ status: "busy" }, { status: 429 }) : new Response("x", { status: 502 })) });
    expect(await roads.find(larrau)).toMatchObject({ osm: { status: "busy" }, navarre: { status: "failed" } });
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
  const limit = "le Port de Larrau n’en porte pas";

  it("déclaré dans OpenStreetMap : texte brut, date de la base, jamais « ouvert » ni réouverture", () => {
    const html = show({ osm: { status: "ok", ...parseCols(JSON.parse(file("osm-cols-furka.json")), furka)! } }, furka);
    expect(html).toContain("Déclaré dans OpenStreetMap");
    expect(html).toContain("Accès interdit d’octobre à mai");
    expect(html).toContain("access:conditional = no @ (Oct-May)");
    expect(html).toContain("Base du 27 décembre 2026");
    expect(html).toContain("Forme non interprétée");
    expect(html).toContain(limit);
    expect(html).not.toMatch(/réouverture le|route ouverte\b|col ouvert/i);
  });

  it("rien trouvé : la limite reste affichée ; panne et saturation dites", () => {
    const empty = show({ osm: { status: "ok", list: [], dataDate: null } }, furka);
    expect(empty).toContain("Aucune restriction saisonnière trouvée");
    expect(empty).toContain(limit);
    expect(show({ osm: { status: "failed" } }, furka)).toContain("OpenStreetMap n’a pas répondu.");
    expect(show({ osm: { status: "busy" } }, furka)).toContain("saturé");
  });

  it("Navarre : espagnol gardé, traduction des seules valeurs connues, heure lue sans fraîcheur", () => {
    const file = parseNavarre(csv())!;
    const html = show({ navarre: { status: "ok", ...file, readAt: NOW } }, larrau);
    expect(html).toContain("Carretera cortada (route coupée)");
    expect(html).toContain("NIEVE EN CALZADA (neige sur la chaussée)");
    expect(html).toContain('lang="es"');
    expect(html).toContain("28 Dec 2026 06:34");
    expect(html).toContain("fuseau non précisé");
    expect(html).toContain("Fuente de los datos: Gobierno de Navarra");
    expect(html).toContain("n’est pas dite ouverte");
    expect(show({ navarre: { status: "failed" } }, larrau)).toContain("La Navarre n’a pas répondu.");
  });
});
