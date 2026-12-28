import { describe, expect, it } from "vitest";
import { countriesOf, elsewhere, siteCatalog, type ElsewhereId } from "@/features/preparation-sorties/logique/sortie/elsewhere";
import { elsewhereTexts } from "@/shared/i18n/fr-elsewhere";

const CHAMONIX = { lat: 45.9231, lng: 6.8697 };
const BELLEDONNE = { lat: 45.2012, lng: 5.9987 };
const ZERMATT = { lat: 46.0207, lng: 7.7491 };
const DOLOMITES = { lat: 46.41, lng: 11.84 };
const PYRENEES_OUEST = { lat: 42.9, lng: -0.1372 };
const BALLON_ALSACE = { lat: 47.8217, lng: 6.8411 };
const FORET_DE_LA_JOUX = { lat: 46.84, lng: 5.94 };
const CINTO = { lat: 42.3797, lng: 8.9457 };
const CHAUX_DE_FONDS = { lat: 47.1, lng: 6.83 };

const links = (point: { lat: number; lng: number }) => elsewhere(point).flatMap((group) => group.links);
const ids = (point: { lat: number; lng: number }) => links(point).map((link) => link.id);
const urlOf = (point: { lat: number; lng: number }, id: ElsewhereId) => links(point).find((link) => link.id === id)?.url;

const FRANCE: ElsewhereId[] = ["meteofranceMontagne", "meteofrance", "geoportail"];
const SWITZERLAND: ElsewhereId[] = ["meteosuisse", "whiteriskAvalanches", "whiteriskSnow", "whiteriskProfiles", "swisstopo", "cas"];
const MONT_BLANC: ElsewhereId[] = ["meteoChamonix", "chamoniarde"];

describe("liens d'« Ailleurs pour ta sortie »", () => {
  it("met le point arrondi à 0,01° dans les seules adresses dont le format a été vu", () => {
    expect(urlOf(BELLEDONNE, "meteoblue")).toBe("https://www.meteoblue.com/fr/meteo/semaine/45.20N6.00E");
    expect(urlOf(BELLEDONNE, "geoportail")).toBe("https://cartes.gouv.fr/explorer-les-cartes/?c=6.00,45.20&z=13");
    expect(urlOf(BELLEDONNE, "refuges")).toBe("https://www.refuges.info/nav#map=12/6.00/45.20");
    expect(urlOf(BELLEDONNE, "windy")).toBe("https://www.windy.com/?45.20,6.00,10");
    expect(urlOf(ZERMATT, "swisstopo")).toBe("https://map.geo.admin.ch/#/map?lang=fr&swisssearch=7.75,46.02");
    expect(links(BELLEDONNE).filter((link) => link.sendsPoint).map((link) => link.id)).toEqual(["meteoblue", "windy", "camptocamp", "geoportail", "refuges"]);
  });

  it("ouvre les sorties camptocamp autour du point arrondi, en mètres EPSG:3857", () => {
    const url = urlOf(BELLEDONNE, "camptocamp") ?? "";
    expect(url).toMatch(/^https:\/\/www\.camptocamp\.org\/outings\?bbox=\d+,\d+,\d+,\d+$/);
    const [west, south, east, north] = url.split("=")[1].split(",").map(Number);
    // 6,00° E et 45,20° N, le point arrondi, au centre d'un carré d'environ 20 km.
    expect((west + east) / 2).toBeCloseTo(667_917, -1);
    expect((south + north) / 2 / 5_653_000).toBeCloseTo(1, 2);
    expect((east - west) * Math.cos((45.2 * Math.PI) / 180)).toBeGreaterThan(19_500);
    expect((east - west) * Math.cos((45.2 * Math.PI) / 180)).toBeLessThan(20_500);
  });

  it("garde le signe d'une longitude à l'ouest de Greenwich", () => {
    expect(urlOf(PYRENEES_OUEST, "meteoblue")).toBe("https://www.meteoblue.com/fr/meteo/semaine/42.90N-0.14E");
    expect(urlOf(PYRENEES_OUEST, "windy")).toBe("https://www.windy.com/?42.90,-0.14,10");
    expect(urlOf(PYRENEES_OUEST, "geoportail")).toContain("c=-0.14,42.90");
  });

  it("n'écrit jamais plus de deux décimales d'une coordonnée", () => {
    for (const point of [CHAMONIX, BELLEDONNE, ZERMATT, PYRENEES_OUEST]) {
      for (const link of links(point)) expect(link.url).not.toMatch(/\d\.\d{3}/);
    }
  });

  it("filtre par zone : France, Suisse, massif du Mont-Blanc", () => {
    expect(ids(BELLEDONNE)).toEqual(expect.arrayContaining(FRANCE));
    for (const id of [...SWITZERLAND, ...MONT_BLANC]) expect(ids(BELLEDONNE)).not.toContain(id);
    expect(ids(ZERMATT)).toEqual(expect.arrayContaining(SWITZERLAND));
    for (const id of [...FRANCE, ...MONT_BLANC]) expect(ids(ZERMATT)).not.toContain(id);
    expect(ids(CHAMONIX)).toEqual(expect.arrayContaining([...FRANCE, ...MONT_BLANC]));
    for (const id of [...FRANCE, ...SWITZERLAND, ...MONT_BLANC]) expect(ids(DOLOMITES)).not.toContain(id);
    expect(ids(DOLOMITES)).toEqual(expect.arrayContaining(["meteoblue", "whiterisk", "camptocamp", "refuges"]));
  });

  it("donne la carte IGN dans les Vosges et le Jura français, sans bulletin Météo-France", () => {
    for (const point of [BALLON_ALSACE, FORET_DE_LA_JOUX]) {
      expect(ids(point)).toContain("geoportail");
      expect(ids(point)).toContain("meteofranceMontagne");
      expect(ids(point)).not.toContain("meteofrance");
      for (const id of SWITZERLAND) expect(ids(point)).not.toContain(id);
    }
    expect(ids(CHAUX_DE_FONDS)).toEqual(expect.arrayContaining(SWITZERLAND));
    expect(ids(CHAUX_DE_FONDS)).not.toContain("geoportail");
  });

  it("ne propose les Topos Pyrénées que dans les Pyrénées", () => {
    const pyrenees: ElsewhereId[] = ["topopyrenees", "topopyreneesWinter", "topopyreneesHuts"];
    expect(ids(PYRENEES_OUEST)).toEqual(expect.arrayContaining(pyrenees));
    for (const point of [BELLEDONNE, CHAMONIX, BALLON_ALSACE]) for (const id of pyrenees) expect(ids(point)).not.toContain(id);
  });

  it("range à part les avalanches passées : en France, et les relevés de l'INRAE dans les Alpes et les Pyrénées seulement", () => {
    const past = (point: { lat: number; lng: number }) => elsewhere(point).find((group) => group.need === "past")?.links.map((link) => link.id);
    for (const point of [BELLEDONNE, CHAMONIX, PYRENEES_OUEST]) expect(past(point)).toEqual(["clpa", "epa", "anenaSeason", "anenaArchives"]);
    for (const point of [CINTO, BALLON_ALSACE]) expect(past(point)).toEqual(["anenaSeason", "anenaArchives"]);
    for (const point of [ZERMATT, DOLOMITES]) expect(past(point)).toBeUndefined();
  });

  it("ne donne aucune adresse en http, aucun site exclu et aucun besoin vide", () => {
    for (const point of [CHAMONIX, BELLEDONNE, ZERMATT, DOLOMITES]) {
      for (const link of links(point)) expect(link.url).toMatch(/^https:\/\//);
      for (const group of elsewhere(point)) expect(group.links.length).toBeGreaterThan(0);
      expect(links(point).map((link) => link.url).join(" ")).not.toMatch(/metaskirando|meteo-alpes|strava|randomarche|descente-canyon/);
    }
  });

  it("nomme chaque site et ce qu'on y trouve, sans verdict", () => {
    for (const id of ids(CHAMONIX).concat(ids(ZERMATT))) {
      expect(elsewhereTexts.sites[id].name).toBeTruthy();
      expect(elsewhereTexts.sites[id].what).toBeTruthy();
    }
    expect(JSON.stringify(elsewhereTexts.sites)).not.toMatch(/\bsûr|feu vert|meilleur|fiable|recommand/i);
  });
});

const SAVOIE = { lat: 45.45, lng: 6.75 };
const VERBIER = { lat: 46.1, lng: 7.23 };
const AOSTE = { lat: 45.737, lng: 7.32 };
const OETZTAL = { lat: 47.0, lng: 11.0 };
const PYRENEES_ARAGON = { lat: 42.6, lng: 0.0 };
const PYRENEES_CATALANES = { lat: 42.55, lng: 1.0 };

const EVERY_NEED = ["weather", "snow", "water", "stories", "roads", "transit", "rules", "maps", "huts"];

describe("besoins et zones ajoutés (lot 23)", () => {
  const cases = [
    { name: "en Savoie", point: SAVOIE, country: "france", expected: ["savoieRoute", "altibus", "vanoiseRules", "vigicrues", "ffcamHuts"] },
    { name: "en Valais", point: VERBIER, country: "suisse", expected: ["tcsPasses", "postauto", "respecter", "hydrodaten", "hutReservation"] },
    { name: "en Vallée d’Aoste", point: AOSTE, country: "italie", expected: ["cciss", "svap", "granParadiso", "gulliver", "rifugiVda", "aineva"] },
    { name: "au Tyrol", point: OETZTAL, country: "autriche", expected: ["tirolRoads", "vvt", "bergweltTirol", "hydroTirol", "avalancheReport"] },
    { name: "dans les Pyrénées françaises", point: PYRENEES_OUEST, country: "france", expected: ["hautesPyreneesRoads", "lio", "pyreneesPark", "vigicrues", "pyreneesRefuges"] },
    { name: "dans les Pyrénées aragonaises", point: PYRENEES_ARAGON, country: "espagne", expected: ["dgtTraffic", "renfe", "ordesa", "saihEbro", "aemetAvalanches"] },
    { name: "dans les Pyrénées catalanes", point: PYRENEES_CATALANES, country: "espagne", expected: ["dgtTraffic", "mouTe", "aiguestortes", "acaCatalunya", "icgcBulletin"] },
  ] as const;

  it.each(cases)("$name : un lien par besoin, aucun d'un autre pays", ({ point, country, expected }) => {
    const groups = elsewhere(point);
    for (const need of EVERY_NEED) expect(groups.find((group) => group.need === need)?.links.length, need).toBeGreaterThan(0);
    expect(ids(point)).toEqual(expect.arrayContaining([...expected]));
    for (const id of ids(point)) expect(countriesOf(id), id).toContain(country);
  });

  it("donne l'information routière du département, pas celle d'un département éloigné", () => {
    expect(ids(SAVOIE)).not.toContain("inforoutes06");
    expect(ids(SAVOIE)).not.toContain("hautesPyreneesRoads");
    expect(ids(PYRENEES_OUEST)).not.toContain("savoieRoute");
    expect(ids(AOSTE)).not.toContain("savoieRoute");
  });

  it("liste chaque site une fois dans le catalogue, en https, sans adresse en double", () => {
    const sites = siteCatalog().flatMap((group) => group.sites);
    expect(sites.length).toBeGreaterThan(100);
    expect(new Set(sites.map((site) => site.id)).size).toBe(sites.length);
    const repeated = sites.map((site) => site.url).filter((url, index, all) => all.indexOf(url) !== index);
    // Une seule page sert deux besoins : la météo des montagnes de Météo-France porte aussi le bulletin d’avalanche.
    expect(repeated).toEqual(["https://meteofrance.com/meteo-montagne"]);
    for (const site of sites) {
      expect(site.url, site.id).toMatch(/^https:\/\//);
      expect(["branche", "recalcule", "relie"]).toContain(site.mode);
      expect(site.countries.length, site.id).toBeGreaterThan(0);
      expect(elsewhereTexts.sites[site.id].name, site.id).toBeTruthy();
      expect(elsewhereTexts.sites[site.id].what, site.id).toBeTruthy();
    }
    expect(Object.keys(elsewhereTexts.sites).sort()).toEqual(sites.map((site) => site.id).sort());
    expect(JSON.stringify(elsewhereTexts.sites)).not.toMatch(/\bsûr|feu vert|meilleur|fiable|recommand/i);
  });
});
