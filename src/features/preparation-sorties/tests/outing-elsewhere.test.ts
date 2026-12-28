import { describe, expect, it, vi } from "vitest";
import { findContour } from "@/features/preparation-sorties/donnees/elsewhere-contour";
import { elsewhere, missingNeeds, nearBorder, siteCatalog, type ElsewhereId, type Need } from "@/features/preparation-sorties/logique/sortie/elsewhere";
import { elsewhereTexts } from "@/shared/i18n/fr-elsewhere";

type At = [lat: number, lng: number];
const groupsAt = async ([lat, lng]: At) => elsewhere({ lat, lng }, await findContour({ lat, lng }));
const linksAt = async (at: At) => (await groupsAt(at)).flatMap((group) => group.links);
const urlOf = async (at: At, id: ElsewhereId) => (await linksAt(at)).find((link) => link.id === id)?.url;

/** Les seuls sites proposés en tout point, écrits à la main : un site ajouté sans zone fait échouer ces listes. */
const EVERYWHERE = [
  "meteoblue", "windy", "meteociel", "lightningmaps", "eaws", "yeti", "dataAvalanche", "skitourenguru", "snowmap", "sentineige", "camptocampIce", "rivermap",
  "camptocamp", "skitour", "altituderando", "visorando", "whympr", "outdooractive", "komoot", "openrunner", "visugpx", "iphigenie", "openTopoMap", "refuges",
];

type Expected = Partial<Record<Need, string>>;
/** Les liens propres au lieu, besoin par besoin, dans l'ordre alphabétique. */
async function localAt(at: At): Promise<Expected> {
  const local = (await groupsAt(at)).map(({ need, links }) => [need, links.map((l) => l.id).filter((id) => !EVERYWHERE.includes(id)).sort().join(" ")]);
  return Object.fromEntries(local.filter(([, ids]) => ids));
}
/** Réunit des listes par besoin, triées comme `localAt`. */
function all(...parts: Expected[]): Expected {
  const merged: Record<string, string[]> = {};
  for (const part of parts) for (const [need, ids] of Object.entries(part)) (merged[need] ??= []).push(...ids.split(" "));
  return Object.fromEntries(Object.entries(merged).map(([need, ids]) => [need, [...new Set(ids)].sort().join(" ")]));
}

const FRANCE: Expected = {
  weather: "meteofranceMontagne vigilance", past: "anenaArchives anenaSeason", water: "iceFall vigicrues", roads: "bisonFute",
  transit: "changerApproche sncfTer", rules: "biodivSports ffmeSites onfHunting", maps: "geoportail", huts: "ffcamHuts",
};
const BRA: Expected = { snow: "meteofrance" };
const ALPS: Expected = { weather: "meteoChamonix", snow: "synthesis", past: "clpa epa" };
const SWISS: Expected = {
  weather: "meteosuisse", snow: "synthesis whiterisk whiteriskAvalanches whiteriskProfiles whiteriskSnow", water: "hydrodaten", stories: "alpenvereinaktiv gipfelbuch",
  roads: "alpenPaesse tcsPasses", transit: "busAlpin postauto searchCh", rules: "respecter wildruhe", maps: "swisstopo", huts: "cas hutReservation",
};
const ITALY: Expected = {
  snow: "aineva meteomont synthesis", water: "gulliver", stories: "alpenvereinaktiv gulliverStories", roads: "anas cciss",
  transit: "arrivaItalia", rules: "italiaParks", huts: "hutReservation",
};
const AOSTA: Expected = all(ITALY, { weather: "valleDAostaMeteo", transit: "aostaTransport svap", rules: "granParadiso", maps: "geoportaleVda", huts: "rifugiVda" });
const PIEDMONT: Expected = all(ITALY, { weather: "arpaPiemonte", rules: "granParadiso" });
const AUSTRIA: Expected = {
  weather: "geosphere", snow: "synthesis", stories: "alpenvereinaktiv", roads: "asfinag oeamtc", transit: "oebb", rules: "hoheTauern", maps: "basemapAt", huts: "hutReservation",
};
const PYRENEES: Expected = { snow: "topopyreneesWinter", stories: "topopyrenees", huts: "pyreneesRefuges topopyreneesHuts" };
const SPAIN: Expected = { weather: "aemetMontana", roads: "dgtTraffic", transit: "renfe", maps: "iberpix", huts: "alberguesRefugios" };
const NAVARRE: Expected = all(SPAIN, { snow: "aemetAvalanches", water: "saihEbro" });
const ARAGON: Expected = all(NAVARRE, { rules: "ordesa" });
const CATALONIA: Expected = all(SPAIN, { weather: "meteocat", snow: "icgcBulletin", water: "acaCatalunya saihEbro", transit: "mouTe", rules: "aiguestortes", huts: "feecRefugis" });
const ARAN: Expected = all(CATALONIA, PYRENEES, { snow: "lauegi" });
const ANDORRA: Expected = { weather: "meteoAndorra", snow: "meteoAndorraSnow", roads: "mobilitatAndorra", rules: "andorraNature" };
/** Alpes et Pyrénées françaises : les relevés de l’INRAE. */
const FRENCH_PYRENEES: Expected = all(FRANCE, BRA, PYRENEES, { past: "clpa epa", transit: "lio" });
const ATLANTIC: Expected = all(FRANCE, BRA, PYRENEES, { past: "clpa epa", roads: "inforoute64" });
const HIGH_PYRENEES: Expected = all(FRENCH_PYRENEES, { roads: "hautesPyreneesRoads" });
const ARIEGE: Expected = all(FRENCH_PYRENEES, { roads: "inforoute09" });
const MOUNTAINS: Expected = all(FRANCE, BRA, ALPS);
const SAVOY: Expected = all(MOUNTAINS, { roads: "savoieRoute", transit: "altibus" });
const UPPER_SAVOY: Expected = all(MOUNTAINS, { roads: "inforoute74", transit: "altibus" });
const HIGH_ALPS: Expected = all(MOUNTAINS, { roads: "inforoute05", transit: "zou" });
const PARK: Expected = { rules: "pyreneesPark" };
const AT_EUREGIO: Expected = all(AUSTRIA, { snow: "avalancheReport", water: "hydroTirol", roads: "tirolRoads", transit: "vvt", rules: "bergweltTirol" });
const SOUTH_TYROL: Expected = all(ITALY, { weather: "meteoBolzano", snow: "avalancheReport", stories: "sentres", roads: "verkehrBolzano", transit: "suedtirolmobil", rules: "altoAdigeAlpenverein" });
const LOMBARDY: Expected = all(ITALY, { weather: "arpaLombardia", huts: "rifugiLombardia" });
const VENETO: Expected = all(ITALY, { weather: "arpaVeneto", transit: "dolomitiBus" });
const MONT_BLANC_WEATHER: Expected = { weather: "chamoniarde" };

const CASES: Array<[string, At, Expected]> = [
  ["Vielha", [42.702, 0.795], ARAN],
  ["Baqueira", [42.699, 0.933], ARAN],
  ["Bossòst, à 5 km de la France", [42.787, 0.692], ARAN],
  ["Benasque, hors du Val d’Aran", [42.605, 0.523], all(ARAGON, PYRENEES)],
  ["Sort, hors du Val d’Aran", [42.413, 1.13], all(CATALONIA, PYRENEES)],
  ["Soldeu", [42.576, 1.667], all(ANDORRA, PYRENEES)],
  ["Arcalís, sur la crête de l’Ariège", [42.632, 1.485], all(ANDORRA, ARIEGE)],
  ["Pas de la Casa, à la frontière", [42.542, 1.733], all(ANDORRA, FRENCH_PYRENEES, { roads: "inforoute66" })],
  ["Llívia, enclave espagnole en France", [42.4645, 1.9807], all(CATALONIA, FRENCH_PYRENEES, { roads: "inforoute66" })],
  ["l’Aizkorri, au Pays basque espagnol", [42.95, -2.33], SPAIN],
  ["Orbaizeta, en Navarre", [42.99, -1.21], all(NAVARRE, PYRENEES)],
  ["les Pyrénées aragonaises", [42.6, 0.0], all(ARAGON, PYRENEES)],
  ["Urdos, au col du Somport", [42.8, -0.528], all(ATLANTIC, ARAGON, PARK)],
  ["Laruns, à 4 km de l’Espagne", [42.843, -0.438], all(ATLANTIC, PARK)],
  ["Gourette", [42.958, -0.333], all(ATLANTIC, PARK)],
  ["Larrau", [42.988, -1.0], all(ATLANTIC, NAVARRE)],
  ["L’Hospitalet", [42.59, 1.8], all(ARIEGE, { roads: "inforoute66" })],
  ["Ax", [42.72, 1.838], ARIEGE],
  ["Luchon", [42.789, 0.593], all(FRENCH_PYRENEES, { roads: "inforoute31" })],
  ["le Canigou", [42.519, 2.457], all(FRENCH_PYRENEES, { roads: "inforoute66" })],
  ["le Vignemale", [42.774, -0.147], all(HIGH_PYRENEES, ARAGON, PARK)],
  ["l’Aneto", [42.631, 0.657], all(ARAGON, PYRENEES)],
  ["Briançon", [44.9, 6.643], all(HIGH_ALPS, { rules: "ecrinsRules" })],
  ["Saint-Martin-Vésubie", [44.069, 7.255], all(FRANCE, BRA, { past: "clpa epa", weather: "meteoChamonix", snow: "synthesis", roads: "inforoutes06", transit: "zou", rules: "mercantourRules" })],
  ["Sestriere", [44.958, 6.879], PIEDMONT],
  ["Suse", [45.137, 7.048], PIEDMONT],
  ["Macugnaga", [45.969, 7.969], PIEDMONT],
  ["La Thuile", [45.715, 6.95], AOSTA],
  ["Aoste", [45.737, 7.32], AOSTA],
  ["Courmayeur", [45.793, 6.97], all(AOSTA, MONT_BLANC_WEATHER)],
  ["le mont Blanc", [45.8326, 6.8652], all(UPPER_SAVOY, AOSTA, MONT_BLANC_WEATHER)],
  ["Chamonix", [45.923, 6.87], all(UPPER_SAVOY, MONT_BLANC_WEATHER)],
  ["la cabane Solvay", [45.978, 7.664], all(SWISS, AOSTA)],
  ["le Cervin", [45.9763, 7.6586], all(SWISS, AOSTA)],
  ["Zermatt", [46.02, 7.749], SWISS],
  ["Verbier", [46.1, 7.23], SWISS],
  ["Müstair", [46.622, 10.447], all(SWISS, SOUTH_TYROL)],
  ["Samnaun, à 4 km de l’Autriche", [46.944, 10.36], SWISS],
  ["Sondrio", [46.17, 9.871], LOMBARDY],
  ["Tirano, à 3,5 km de la Suisse", [46.216, 10.168], LOMBARDY],
  ["Livigno, à 6 km de la Suisse", [46.538, 10.135], LOMBARDY],
  ["Cortina", [46.54, 12.136], VENETO],
  ["Trente", [46.07, 11.12], all(ITALY, { weather: "meteotrentino", snow: "avalancheReport", transit: "trentinoTrasporti" })],
  ["Bolzano", [46.5, 11.35], SOUTH_TYROL],
  ["Innsbruck", [47.268, 11.393], AT_EUREGIO],
  ["l’Ötztal", [47.0, 11.0], AT_EUREGIO],
  ["Salzbourg", [47.8, 13.04], all(AUSTRIA, { snow: "lwdSalzburg" })],
  ["Schladming", [47.394, 13.687], all(AUSTRIA, { snow: "lwdSteiermark" })],
  ["Bregenz", [47.5, 9.75], all(AUSTRIA, { snow: "lwdVorarlberg" })],
  ["Linz", [48.3, 14.29], all(AUSTRIA, { snow: "lwdOberoesterreich" })],
  ["Mariazell", [47.773, 15.317], all(AUSTRIA, { snow: "lwdSteiermark" })],
  ["Lackenhof", [47.87, 15.15], all(AUSTRIA, { snow: "lwdNiederoesterreich" })],
  ["Villach", [46.6, 13.8], all(AUSTRIA, { snow: "lwdKaernten" })],
  ["le Triglav, en Slovénie", [46.38, 13.84], {}],
  ["la Savoie", [45.45, 6.75], all(SAVOY, { rules: "vanoiseRules" })],
  ["Grenoble", [45.19, 5.72], all(MOUNTAINS, { roads: "itinisere" })],
  ["Die", [44.75, 5.37], MOUNTAINS],
  ["le Verdon", [43.75, 6.33], all(FRANCE, { roads: "inforoute04", transit: "zou" })],
  ["les Calanques", [43.21, 5.45], all(FRANCE, { transit: "zou" })],
  ["Nice", [43.7, 7.27], all(FRANCE, { roads: "inforoutes06", transit: "zou" })],
  ["le Ventoux", [44.17, 5.28], all(FRANCE, { transit: "zou" })],
  ["les Cévennes", [44.3, 3.6], all(FRANCE, { transit: "lio" })],
  ["les Vosges", [47.8217, 6.8411], FRANCE],
  ["le Jura français", [46.84, 5.94], FRANCE],
  ["la Chaux-de-Fonds", [47.1, 6.83], SWISS],
  ["le Cinto", [42.3797, 8.9457], all(FRANCE, BRA)],
];

describe("liens propres au lieu, au complet", () => {
  it.each(CASES)("%s", async (_, at, expected) => {
    expect(await localAt(at)).toEqual(expected);
    expect((await linksAt(at)).map((link) => link.id)).toEqual(expect.arrayContaining(EVERYWHERE));
  });

  it("chaque site zoné apparaît dans au moins une liste attendue", () => {
    const expected = new Set(CASES.flatMap(([, , lists]) => Object.values(lists).flatMap((ids) => ids.split(" "))));
    const zoned = siteCatalog().flatMap((group) => group.sites.map((site) => site.id)).filter((id) => !EVERYWHERE.includes(id));
    expect(zoned.filter((id) => !expected.has(id))).toEqual([]);
  });

  it("signale un point où deux pays se touchent", async () => {
    const near = async ([lat, lng]: At) => nearBorder(await findContour({ lat, lng }));
    expect(await near([45.8326, 6.8652])).toBe(true);
    expect(await near([42.8, -0.528])).toBe(true);
    expect(await near([44.931, 6.723])).toBe(true);
    expect(await near([42.4645, 1.9807])).toBe(true);
    expect(await near([45.19, 5.72])).toBe(false);
  });

  it.each([
    "@/features/preparation-sorties/donnees/limites-administratives.json",
    "@/features/meteo-avalanches/avalanches/donnees/bra-massifs.json",
  ])("rend `null` quand %s ne charge pas", async (file) => {
    vi.resetModules();
    vi.doMock(file, () => {
      throw new Error("réseau coupé");
    });
    const { findContour: broken } = await import("@/features/preparation-sorties/donnees/elsewhere-contour");
    expect(await broken({ lat: 45.45, lng: 6.75 })).toBeNull();
    vi.doUnmock(file);
    vi.resetModules();
  });

  it("sans contours, ne garde que les sites valables partout", () => {
    const ids = elsewhere({ lat: 45.45, lng: 6.75 }, null).flatMap((group) => group.links.map((link) => link.id));
    expect(ids.sort()).toEqual([...EVERYWHERE].sort());
  });

  it("nomme les besoins sans site pour le point", async () => {
    expect(missingNeeds(await groupsAt([46.38, 13.84]))).toEqual(["past", "roads", "transit", "rules"]);
    expect(missingNeeds(await groupsAt([45.45, 6.75]))).toEqual([]);
  });
});

const BELLEDONNE: At = [45.2012, 5.9987];
const PYRENEES_OUEST: At = [42.9, -0.1372];
const ZERMATT: At = [46.0207, 7.7491];

describe("adresses", () => {
  it("met le point arrondi à 0,01° dans les seules adresses dont le format a été vu", async () => {
    expect(await urlOf(BELLEDONNE, "meteoblue")).toBe("https://www.meteoblue.com/fr/meteo/semaine/45.20N6.00E");
    expect(await urlOf(BELLEDONNE, "geoportail")).toBe("https://cartes.gouv.fr/explorer-les-cartes/?c=6.00,45.20&z=13");
    expect(await urlOf(BELLEDONNE, "refuges")).toBe("https://www.refuges.info/nav#map=12/6.00/45.20");
    expect(await urlOf(BELLEDONNE, "windy")).toBe("https://www.windy.com/?45.20,6.00,10");
    expect(await urlOf(ZERMATT, "swisstopo")).toBe("https://map.geo.admin.ch/#/map?lang=fr&swisssearch=7.75,46.02");
    expect((await linksAt(BELLEDONNE)).filter((link) => link.sendsPoint).map((link) => link.id)).toEqual(["meteoblue", "windy", "camptocamp", "geoportail", "refuges"]);
  });

  it("ouvre les sorties camptocamp autour du point arrondi, en mètres EPSG:3857", async () => {
    const url = (await urlOf(BELLEDONNE, "camptocamp")) ?? "";
    expect(url).toMatch(/^https:\/\/www\.camptocamp\.org\/outings\?bbox=\d+,\d+,\d+,\d+$/);
    const [west, south, east, north] = url.split("=")[1].split(",").map(Number);
    // 6,00° E et 45,20° N, le point arrondi, au centre d'un carré d'environ 20 km.
    expect((west + east) / 2).toBeCloseTo(667_917, -1);
    expect((south + north) / 2 / 5_653_000).toBeCloseTo(1, 2);
    expect((east - west) * Math.cos((45.2 * Math.PI) / 180)).toBeGreaterThan(19_500);
    expect((east - west) * Math.cos((45.2 * Math.PI) / 180)).toBeLessThan(20_500);
  });

  it("garde le signe d'une longitude à l'ouest de Greenwich, sans plus de deux décimales", async () => {
    expect(await urlOf(PYRENEES_OUEST, "meteoblue")).toBe("https://www.meteoblue.com/fr/meteo/semaine/42.90N-0.14E");
    expect(await urlOf(PYRENEES_OUEST, "windy")).toBe("https://www.windy.com/?42.90,-0.14,10");
    for (const at of [BELLEDONNE, ZERMATT, PYRENEES_OUEST]) for (const link of await linksAt(at)) expect(link.url).not.toMatch(/\d\.\d{3}/);
  });
});

describe("catalogue", () => {
  it("liste chaque site une fois, en https, sans adresse en double ni verdict", () => {
    const sites = siteCatalog().flatMap((group) => group.sites);
    expect(sites.length).toBeGreaterThan(100);
    expect(new Set(sites.map((site) => site.id)).size).toBe(sites.length);
    const repeated = sites.map((site) => site.url).filter((url, index, urls) => urls.indexOf(url) !== index);
    // Une seule page sert deux besoins : la météo des montagnes de Météo-France porte aussi le bulletin d’avalanche.
    expect(repeated).toEqual(["https://meteofrance.com/meteo-montagne"]);
    for (const site of sites) {
      expect(site.url, site.id).toMatch(/^https:\/\//);
      expect(["branche", "recalcule", "relie"]).toContain(site.mode);
      expect(site.countries.length, site.id).toBeGreaterThan(0);
    }
    expect(Object.keys(elsewhereTexts.sites).sort()).toEqual(sites.map((site) => site.id).sort());
    expect(sites.map((site) => site.url).join(" ")).not.toMatch(/metaskirando|meteo-alpes|strava|randomarche|descente-canyon|lawine\.at\//);
    expect(JSON.stringify(elsewhereTexts.sites)).not.toMatch(/\bsûr|feu vert|meilleur|fiable|recommand/i);
  });
});
