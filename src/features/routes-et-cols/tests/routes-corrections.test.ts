import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import RoutesSection from "@/features/routes-et-cols/composants/RoutesSection";
import type { RoadsNearby } from "@/features/routes-et-cols/composants/useRoads";
import { createNavarreRelay } from "@/features/routes-et-cols/donnees/navarre-server";
import { createRoads, type Roads } from "@/features/routes-et-cols/donnees/roads";
import { distanceM, nearbyEvents, sectorsFor } from "@/features/routes-et-cols/logique/events";
import { parseNavarre } from "@/features/routes-et-cols/logique/navarre";
import { buildCols, TILES, tileQuery } from "@/features/routes-et-cols/logique/cols-build";
import { colsNear, readColsFile, readDeclaration, type ColsFile, type Packed } from "@/features/routes-et-cols/logique/osm-cols";
import boundaries from "@/features/preparation-sorties/donnees/limites-administratives.json";
import { frRoutes } from "@/shared/i18n/fr-routes";

const NOW = Date.parse("2026-12-28T07:00:00+01:00");
const BASE = "2026-12-27T21:21:36Z";
const furka = { lat: 46.57, lng: 8.42 };
const larrau = { lat: 42.91, lng: -1.09 };
const off = { enabled: false, url: "" };
const providers = { bison: off, ign: off, bolzano: off };
const written = () => readFileSync(path.join(process.cwd(), "public/data/cols/cols-osm.json"), "utf8");
const published = () => readColsFile(JSON.parse(written()))!;
const way = (id: number, tags: Record<string, string>, center = { lat: 46.57, lon: 8.42 }) => ({ type: "way", id, center, tags: { highway: "primary", ...tags } });
const answer = (elements: unknown[]) => ({ osm3s: { timestamp_osm_base: BASE }, elements });
const build = (...elements: unknown[]) => buildCols([answer(elements)], boundaries, "2026-12-28")!;
const csv = () => readFileSync(path.join(__dirname, "../../../../tests/fixtures/routes-et-cols/navarre.csv"), "utf8");
const HEADER = csv().split("\n")[0];
const row = ({ date = "18 Dec 2026", effect = "Carretera cortada", category = "Obras", kind = "OBRAS", x = "661911", y = "4757855" } = {}) =>
  `"28 Dec 2026 06:34","Aviso","NA-1","${date}","Leve","${effect}","${category}","${kind}","x","${x}","${y}","NA-1","1"`;

const show = (roads: Partial<Roads>, at = furka) => {
  const search: RoadsNearby["search"] = { step: "found", from: at, askedAt: NOW, roads: { bison: null, ign: null, bolzano: null, navarre: null, osm: null, ...roads } };
  return renderToStaticMarkup(createElement(RoutesSection, { point: at, roads: { find: async () => {}, search } }));
};
const status = (html: string) => /<p role="status"[^>]*>(.*?)<\/p>/.exec(html)?.[1];
const osm = (list: ReturnType<typeof colsNear> = [], dataDate = BASE) => ({ status: "ok" as const, list, dataDate });
const navarre = (file: ReturnType<typeof parseNavarre>) => ({ status: "ok" as const, ...file!, readAt: NOW });
const open = "Ça ne veut pas dire que la route est ouverte.";

describe("départ en France, près d'une frontière : le vrai fichier est chargé et cherché", () => {
  it.each([
    ["Chamonix", { lat: 45.9237, lng: 6.8694 }, "Grand-Saint-Bernard"],
    ["Modane", { lat: 45.2, lng: 6.66 }, ""],
    ["Briançon", { lat: 44.9, lng: 6.64 }, ""],
    ["Bourg-Saint-Maurice", { lat: 45.618, lng: 6.769 }, "Petit-Saint-Bernard"],
  ])("%s", async (_, from, pass) => {
    const fetcher = vi.fn(async (url: string) => (url.startsWith("/data") ? new Response(written()) : Response.json({ status: "ok", events: [], updated: null, unlocated: 0, readAt: NOW })));
    const read = (await createRoads({ providers, fetcher }).find(from)).osm;
    expect(read?.status).toBe("ok");
    const list = read?.status === "ok" ? read.list : [];
    expect(list.length).toBeGreaterThan(0);
    expect(JSON.stringify(list)).toContain(pass);
    const html = show({ osm: read }, from);
    expect(html).toContain(frRoutes.osm.frenchSide);
    expect(status(html)).toContain("OpenStreetMap : ");
  });
});

describe("Navarre", () => {
  it("un incident daté du jour n'est jamais « Prévu » ; celui du lendemain le reste", () => {
    const read = (date: string) => parseNavarre(`${HEADER}\n${row({ date })}`)!.events;
    for (const at of ["2026-12-28T00:30:00+01:00", "2026-12-28T07:00:00+01:00"]) {
      expect(nearbyEvents(read("28 Dec 2026"), larrau, Date.parse(at))[0].planned).toBe(false);
      expect(nearbyEvents(read("29 Dec 2026"), larrau, Date.parse(at))[0].planned).toBe(true);
    }
    // En été, minuit à Madrid tombe à 22 h UTC la veille.
    expect(nearbyEvents(read("15 Jul 2027"), larrau, Date.parse("2027-07-15T00:10:00+02:00"))[0].planned).toBe(false);
    const html = show({ navarre: navarre(parseNavarre(`${HEADER}\n${row({ date: "28 Dec 2026" })}`)) }, larrau);
    expect(html).toContain("Depuis le 28 décembre 2026");
    expect(html).not.toContain("Prévu");
  });

  it("les lignes sans position sont comptées, dites à l'écran et dans le résumé", () => {
    const read = parseNavarre(`${HEADER}\n${row()}\n${row({ x: "" })}\n${row({ y: "?" })}`)!;
    expect(read.unlocated).toBe(2);
    expect(parseNavarre(csv())!.unlocated).toBe(0);
    const html = show({ navarre: navarre(read) }, larrau);
    expect(html).toContain("2 annonces sans position ne sont pas affichées : certaines peuvent être à moins de 30 km du départ.");
    expect(status(html)).toBe("Navarre : 1 incident, 2 annonces sans position.");
    expect(show({ navarre: navarre({ ...read, unlocated: 1 }) }, larrau)).toContain("1 annonce sans position n’est pas affichée : elle peut être à moins de 30 km du départ.");
    expect(show({ navarre: navarre(parseNavarre(csv())) }, larrau)).not.toContain("sans position");
  });

  it("valeurs espagnoles balisées comme telles, traduction hors du balisage", () => {
    const html = show({ navarre: navarre(parseNavarre(csv())) }, larrau);
    expect(html).toContain('<span lang="es">Carretera cortada</span> (route coupée)');
    expect(html).toContain('<span lang="es">NIEVE EN CALZADA</span> (neige sur la chaussée)');
  });

  it("« Ça » seulement quand la liste est vide ; sinon une phrase complète", () => {
    const listed = show({ navarre: navarre(parseNavarre(csv())) }, larrau);
    expect(listed).toContain("Une route absente de cette liste peut quand même être fermée.");
    expect(listed).not.toContain(`>${open}<`);
    const none = show({ navarre: navarre({ updated: null, unlocated: 0, events: [] }) }, larrau);
    expect(none).toContain(`>${open}<`);
  });

  it("sans valeur dans les trois colonnes : « Mesure de circulation »", () => {
    const html = show({ navarre: navarre(parseNavarre(`${HEADER}\n${row({ effect: "", category: "", kind: "" })}`)) }, larrau);
    expect(html).toContain("<strong>Mesure de circulation</strong>");
  });

  it("résumé : nombre d'incidents, fichier ancien, rien de publié, panne", () => {
    const file = parseNavarre(csv())!;
    expect(status(show({ navarre: navarre({ ...file, updated: null }) }, larrau))).toMatch(/^Navarre : \d+ incidents\.$/);
    expect(status(show({ navarre: navarre({ updated: "26 Dec 2026 06:00", unlocated: 0, events: [] }) }, larrau))).toBe(`Navarre : rien de publié à moins de 30 km, fichier ancien. ${open}`);
    expect(status(show({ navarre: { status: "failed" } }, larrau))).toBe("Navarre : pas de réponse.");
  });

  it("source coupée par configuration : absente, pas en panne", async () => {
    const roads = createRoads({ providers, fetcher: async (url) => (url.startsWith("/data") ? new Response(written()) : Response.json({ status: "off" })) });
    expect((await roads.find(larrau)).navarre).toBeNull();
  });

  it("le relais pose un délai sur son appel", async () => {
    const fetcher = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>().mockResolvedValue(new Response(csv()));
    await createNavarreRelay({ url: "https://navarre.example/x.csv", fetcher }).read();
    expect(fetcher.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("conversion UTM au cent mètres près", () => {
    const { lat, lng } = parseNavarre(csv())!.events[0].points[0];
    expect(lat).toBeCloseTo(42.956, 3);
    expect(lng).toBeCloseTo(-1.015, 3);
  });

  it("emprise : près de ses quatre bords", () => {
    for (const from of [{ lat: 42.06, lng: -1.6 }, { lat: 42.85, lng: -2.8 }, { lat: 43.55, lng: -1.5 }, { lat: 41.7, lng: -1.5 }, { lat: 42.6, lng: -0.4 }]) expect(sectorsFor(from).navarre).toBe(true);
    for (const from of [{ lat: 42.85, lng: -2.95 }, { lat: 43.65, lng: -1.5 }, { lat: 41.55, lng: -1.5 }, { lat: 42.6, lng: -0.25 }]) expect(sectorsFor(from).navarre).toBe(false);
  });
});

describe("fermetures datées et horaires : écartées à la préparation", () => {
  const kept = (value: string) => build(way(1, { "access:conditional": value })).entries.length === 1;

  it.each([
    "no @ (2024 Nov 11 - 2025 Mar 15)", "no @ (2023 Jul-2024 Dec)", "no @ (2024 May 06-2024 Jun 07)", "no @ (2026 Sep 01-2026 Nov 30)", "no @ (2027 Jan-Mar)",
    "Sep-Jun Mo-Fr 08:15-08:45", "no @ (Sep-Jun Mo-Fr 08:15-08:45)", "no @ (Nov-Mar 18:00-06:00)", "no @ (Jun-Sep Sa,Su)",
  ])("écarte « %s »", (value) => expect(kept(value)).toBe(false));

  it.each([
    "no @ (Nov-May)", "no @ (Dec-Mar Mo-Su 00:00-24:00)", "no @ (Nov-Apr; May 19:30-06:00)", "no @ (2024 Jun 01-2024 Jun 07; Nov-Apr)",
    "no @ snow", "no @ (winter)", "no @ (Nov 15-May 15)",
  ])("garde « %s »", (value) => expect(kept(value)).toBe(true));

  it("le fichier publié n'en porte plus", () => {
    const month = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|winter|snow|summer)\b/i;
    const year = /\b20\d\d\b/;
    const only = published().entries.flatMap(([, , , , declared]) => declared.map(([, value]) => value)).filter((value) => year.test(value) && !value.split(";").some((rule) => !year.test(rule) && month.test(rule)));
    expect(only).toEqual([]);
    expect(written()).not.toContain("08:15-08:45");
    expect(written()).not.toContain("2024 Nov 11");
  });
});

describe("bord de l'emprise du fichier", () => {
  it("dit quand une partie du rayon n'a pas été cherchée", () => {
    for (const from of [{ lat: 44.4, lng: 8.3 }, { lat: 41.93, lng: 2.25 }, { lat: 48.2, lng: 16.37 }]) expect(sectorsFor(from)).toMatchObject({ osm: true, osmPartial: true });
    for (const from of [furka, { lat: 45.9237, lng: 6.8694 }, larrau]) expect(sectorsFor(from)).toMatchObject({ osm: true, osmPartial: false });
    for (const from of [{ lat: 48.6, lng: 16.4 }, { lat: 44, lng: 12 }, { lat: 45.19, lng: 5.72 }]) expect(sectorsFor(from)).toMatchObject({ osm: false, osmPartial: false });
    const vic = { lat: 41.93, lng: 2.25 };
    const html = show({ osm: osm() }, vic);
    expect(html).toContain("Une partie du rayon de 30 km sort de la zone couverte par le fichier : elle n’a pas été cherchée.");
    expect(status(html)).toBe(`OpenStreetMap : aucune restriction saisonnière trouvée, rayon cherché en partie. ${open}`);
    expect(show({ osm: osm() })).not.toContain("Une partie du rayon");
  });

  it("grands cols du fichier publié, région par région", () => {
    const names = published().entries.map(([, pass, , roads]) => `${pass} ${roads.join(" ")}`).join("\n");
    for (const name of ["Furkapass", "Stelvio", "Hochtor", "Srednja vas", "A-135"]) expect(names).toContain(name);
  });

  it("rayon borné à 30 km", () => {
    const at = (lat: number): Packed => [`w${lat}`, null, null, [], [["seasonal", "yes"]], [[lat, 8.42]]];
    const file: ColsFile = { osm: BASE, prepared: "2026-12-28", entries: [at(46.838), at(46.842)] };
    expect(distanceM(furka, { lat: 46.838, lng: 8.42 })).toBeLessThan(30_000);
    expect(distanceM(furka, { lat: 46.842, lng: 8.42 })).toBeGreaterThan(30_000);
    expect(colsNear(file, furka).map((entry) => entry.id)).toEqual(["w46.838"]);
  });
});

describe("une même route", () => {
  const at = (lat: number) => ({ lat, lon: 8.42 });
  const listed = (...ways: unknown[]) => colsNear(build(...ways), furka);

  it("un seul tronçon du même numéro à moins de 5 km, les autres noms gardés", () => {
    const list = listed(way(1, { ref: "413", name: "Passo della Novena", "access:winter": "no" }), way(2, { ref: "413", name: "Nufenenstrasse", "access:winter": "no" }, at(46.61)));
    expect(list).toHaveLength(1);
    expect(list[0].roads).toEqual(["413 Passo della Novena", "413 Nufenenstrasse"]);
    expect(show({ osm: osm(list) })).toContain("<strong>413 Passo della Novena, 413 Nufenenstrasse</strong>");
  });

  it("au-delà de 5 km, ou sans numéro, chaque tronçon reste", () => {
    expect(listed(way(1, { ref: "19", "access:winter": "no" }), way(2, { ref: "19", "access:winter": "no" }, at(46.62)))).toHaveLength(2);
    expect(listed(way(1, { name: "Via Alta", "access:winter": "no" }), way(2, { name: "Via Alta", "access:winter": "no" }, at(46.615)))).toHaveLength(2);
  });
});

describe("lecture d'une période", () => {
  it.each(["no @ (Nov 15-May)", "no @ (Nov-May 15)", "no @ (Nov 45-May)", "no @ (Nov 0-May 3)", "no @ (Apr 31-May 3)"])("« %s » : texte brut, pas de phrase fausse", (value) => {
    expect(readDeclaration("access:conditional", value)).toBeNull();
  });
});

describe("ce que l'écran dit des restrictions déclarées", () => {
  it("avant le clic, hors secteur publié : pas la phrase des événements publiés", () => {
    const html = renderToStaticMarkup(createElement(RoutesSection, { point: furka, roads: { find: async () => {}, search: { step: "idle" } } }));
    expect(html).toContain(frRoutes.osm.only);
    expect(html).not.toContain(frRoutes.intro);
  });

  it("résumé : compte, rien trouvé, panne, fichier ancien", () => {
    const list = colsNear(build(way(1, { "access:winter": "no" })), furka);
    expect(status(show({ osm: osm(list) }))).toBe("OpenStreetMap : 1 ligne de restriction saisonnière déclarée.");
    expect(status(show({ osm: osm() }))).toBe(`OpenStreetMap : aucune restriction saisonnière trouvée. ${open}`);
    expect(status(show({ osm: { status: "failed" } }))).toBe("OpenStreetMap : pas de réponse.");
    expect(status(show({ osm: osm(list, "2024-01-01T00:00:00Z") }))).toBe("OpenStreetMap : 1 ligne de restriction saisonnière déclarée, fichier ancien.");
  });

  it("deux étiquettes qui se lisent pareil : une phrase, les deux valeurs brutes", () => {
    const list = colsNear(build(way(1, { "access:conditional": "no @ (Nov-May)", "motor_vehicle:conditional": "no @ (nov-may)", "vehicle:conditional": "no @ (Nov-May)", "motorcar:winter": "no" })), furka);
    const same = colsNear(build(way(1, { "access:conditional": "no @ (Nov-May)" }), way(2, { "access:conditional": "no @ (Nov-May)" })), furka);
    expect(same.length).toBeGreaterThan(0);
    const twice = [{ ...list[0], declarations: [{ key: "access:conditional", value: "no @ (Nov-May)" }, { key: "access:conditional", value: "no @ (nov-may)" }] }];
    const html = show({ osm: osm(twice) });
    expect(html.match(/Accès interdit de novembre à mai/g)).toHaveLength(1);
    expect(html).toContain("access:conditional = no @ (Nov-May)");
    expect(html).toContain("access:conditional = no @ (nov-may)");
  });

  it("filtre Overpass : les deux clés de non-déneigement ; une réponse horodatée mais coupée est refusée", () => {
    expect(tileQuery(TILES[0])).toContain('["snowplowing"="no"]');
    expect(buildCols([{ ...answer([way(1, { "access:winter": "no" })]), remark: "Query timed out" }], boundaries, "2026-12-28")).toBeNull();
  });
});

describe("tronçons sans nom ni numéro", () => {
  const at = (lat: number) => ({ lat, lon: 8.42 });
  const closed = { "access:winter": "no" };
  const listed = (...ways: unknown[]) => colsNear(build(...ways), furka);

  it("mêmes étiquettes, de proche en proche à moins de 5 km : une ligne, comptée, au plus proche", () => {
    const list = listed(way(1, closed, at(46.57)), way(2, closed, at(46.61)), way(3, closed, at(46.65)));
    expect(list).toMatchObject([{ id: "w1", count: 3 }]);
    expect(list[0].distanceM).toBeLessThan(100);
    const html = show({ osm: osm(list) });
    expect(html).toContain("<strong>3 tronçons sans nom ni numéro</strong> · le plus proche à ");
    expect(html).toContain("du départ à vol d’oiseau");
    expect(html).not.toContain("Route sans numéro");
    expect(status(html)).toBe("OpenStreetMap : 1 ligne de restriction saisonnière déclarée.");
  });

  it("un seul tronçon : texte inchangé", () => {
    const html = show({ osm: osm(listed(way(1, closed))) });
    expect(html).toContain("<strong>Route sans numéro</strong> · à ");
    expect(html).not.toContain("tronçons");
  });

  it("étiquettes différentes, ou plus de 5 km : jamais réunis", () => {
    expect(listed(way(1, closed), way(2, { seasonal: "yes" }, at(46.58)), way(3, { ...closed, seasonal: "yes" }, at(46.59)))).toHaveLength(3);
    expect(listed(way(1, closed), way(2, closed, at(46.62)))).toMatchObject([{ count: 1 }, { count: 1 }]);
  });

  it("deux groupes reliés par un tronçon intermédiaire n'en font qu'un", () => {
    const entry = (id: string, lat: number): Packed => [id, null, null, [], [["seasonal", "yes"]], [[lat, 8.42]]];
    const file: ColsFile = { osm: BASE, prepared: "2026-12-28", entries: [entry("w1", 46.57), entry("w2", 46.645), entry("w3", 46.61)] };
    expect(colsNear(file, furka)).toMatchObject([{ id: "w1", count: 3 }]);
  });

  it("Chamonix, fichier publié : plus de répétition, rien de fondu à tort", () => {
    const from = { lat: 45.9237, lng: 6.8694 };
    const list = colsNear(published(), from);
    const unnamed = list.filter((entry) => !entry.pass && !entry.roads.length);
    expect(unnamed.some((entry) => entry.count > 1)).toBe(true);
    expect(unnamed.length).toBeLessThan(5);
    const inRadius = published().entries.filter(([, pass, , roads, , points]) => !pass && !roads.length && points.some(([lat, lng]) => distanceM(from, { lat, lng }) <= 30_000));
    expect(unnamed.reduce((sum, entry) => sum + entry.count, 0)).toBe(inRadius.length);
    expect(new Set(unnamed.map((entry) => JSON.stringify(entry.declarations.map(({ key, value }) => [key, value])))).size).toBe(new Set(inRadius.map((entry) => JSON.stringify(entry[4]))).size);
  });
});
