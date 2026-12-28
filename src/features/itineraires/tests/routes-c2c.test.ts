import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACTIVITIES } from "@/features/preparation-sorties/logique/sortie/rating";
import { areaAround, distanceToBboxM, toMercatorBbox, toWgs84, widen } from "@/shared/geo/geo";
import { C2C_ACTIVITIES, ROUTE_ACTIVITIES, c2cHistoryUrl, c2cListUrl, c2cRouteUrl, c2cSearchUrl, parseC2cList, parseC2cRoute } from "@/features/itineraires/logique/c2c";
import { routeToGpx } from "@/features/itineraires/logique/route-gpx";

/** Réponses réelles de l'API camptocamp, enregistrées le 8 décembre 2026. */
const fixture = (name: string): unknown => JSON.parse(readFileSync(`tests/fixtures/routes/${name}.json`, "utf8"));
const liste = fixture("c2c-liste");
const escalade = fixture("c2c-escalade");
const itineraire = fixture("c2c-itineraire");
const historique = fixture("c2c-historique");
const BASE = "https://api.camptocamp.org";

describe("passage entre degrés et mètres", () => {
  it("lit un point EPSG:3857", () => {
    const p = toWgs84(712751.4, 5626744.03);
    expect(p.lat).toBeCloseTo(45.0329, 3);
    expect(p.lon).toBeCloseTo(6.4027, 3);
  });

  it("fait l'aller-retour à 1 m près", () => {
    const [x, y] = toMercatorBbox([6.4027, 45.0329, 6.4027, 45.0329]);
    const back = toWgs84(x, y);
    const [x2, y2] = toMercatorBbox([back.lon, back.lat, back.lon, back.lat]);
    expect(Math.abs(x - x2)).toBeLessThan(1);
    expect(Math.abs(y - y2)).toBeLessThan(1);
  });
});

describe("zones", () => {
  it("entoure le centre d'environ 5 km dans chaque direction", () => {
    const { bbox } = areaAround({ lat: 45, lng: 6.4 });
    expect((bbox[3] - 45) * 111.195).toBeCloseTo(5, 1);
    expect((6.4 - bbox[0]) * 111.195 * Math.cos((45 * Math.PI) / 180)).toBeGreaterThan(4.9);
  });

  it("élargit d'une marge", () => {
    const [w, s, e, n] = widen([6, 45, 6.1, 45.1], 2000);
    expect(s).toBeLessThan(45 - 0.017);
    expect(n).toBeGreaterThan(45.1 + 0.017);
    expect(w).toBeLessThan(6);
    expect(e).toBeGreaterThan(6.1);
  });

  it("donne 0 quand le centre est dans le rectangle, sinon la distance", () => {
    expect(distanceToBboxM({ lat: 45.05, lng: 6.05 }, [6, 45, 6.1, 45.1])).toBe(0);
    expect(distanceToBboxM({ lat: 45.2, lng: 6.05 }, [6, 45, 6.1, 45.1])).toBeCloseTo(11_120, -2);
  });
});

describe("demandes", () => {
  const area = areaAround({ lat: 45.0, lng: 6.4 }).bbox;

  it("demande les activités d'alpinisme", () => {
    const url = c2cListUrl(BASE, area, "alpinisme");
    expect(url).toContain("act=mountain_climbing%2Csnow_ice_mixed%2Cice_climbing");
    expect(url).toContain("limit=50");
    expect(url).toContain("pl=fr");
  });

  it("sans activité, réunit toutes les listes, VTT compris, et jamais le parapente", () => {
    const act = new URL(c2cListUrl(BASE, area, "")).searchParams.get("act")!.split(",");
    expect(new Set(act)).toEqual(new Set(Object.values(C2C_ACTIVITIES).flat()));
    expect(Object.keys(C2C_ACTIVITIES).sort()).toEqual(ROUTE_ACTIVITIES.map((a) => a.id).sort());
    expect(ROUTE_ACTIVITIES.map((a) => a.id)).toEqual([...ACTIVITIES.map((a) => a.id), "vtt"]);
    expect(act).toContain("mountain_biking");
    expect(act).not.toContain("paragliding");
  });

  it("demande le VTT, et garde ses cotations de montée et de descente avec leur échelle", () => {
    expect(new URL(c2cListUrl(BASE, area, "vtt")).searchParams.get("act")).toBe("mountain_biking");
    const doc = { document_id: 7, locales: [{ lang: "fr", title: "Boucle fictive" }], activities: ["mountain_biking"], mtb_up_rating: "M2", mtb_down_rating: "V3", geometry: { has_geom_detail: true, geom: null } };
    const [route] = parseC2cList({ documents: [doc, { ...doc, document_id: 8, activities: ["paragliding"] }] }, "vtt")!;
    expect(route.id).toBe(7);
    expect(route.grades).toEqual([{ scale: "VTT, montée", value: "M2" }, { scale: "VTT, descente", value: "V3" }]);
    expect(parseC2cList({ documents: [doc] }, "ski")).toEqual([]);
  });

  it("cherche un itinéraire par son nom, dix au plus, jamais le parapente", () => {
    const url = new URL(c2cSearchUrl(BASE, "couloir Whymper", ""));
    expect(url.searchParams.get("q")).toBe("couloir Whymper");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("pl")).toBe("fr");
    expect(url.searchParams.get("act")!.split(",")).not.toContain("paragliding");
  });

  it("la recherche par nom respecte l'activité demandée", () => {
    expect(new URL(c2cSearchUrl(BASE, "lautaret", "alpinisme")).searchParams.get("act")).toBe("mountain_climbing,snow_ice_mixed,ice_climbing");
  });

  it("envoie la zone en mètres EPSG:3857", () => {
    const [x] = new URL(c2cListUrl(BASE, area, "")).searchParams.get("bbox")!.split(",").map(Number);
    expect(x).toBeGreaterThan(700_000);
  });

  it("construit les adresses d'un itinéraire et de son historique", () => {
    // pl : le français s'il existe, sinon la meilleure langue de la fiche (l=fr renverrait une fiche sans titre).
    expect(c2cRouteUrl(BASE, 845733)).toBe(`${BASE}/routes/845733?pl=fr`);
    expect(c2cHistoryUrl(BASE, 845733)).toBe(`${BASE}/document/845733/history/fr`);
  });
});

describe("liste", () => {
  it("lit les faits courts de l'itinéraire 845733", () => {
    const route = parseC2cList(liste, "")!.find((r) => r.id === 845733)!;
    expect(route.source).toBe("c2c");
    expect(route.grades).toContainEqual({ scale: "T (CAS)", value: "T3" });
    expect(route.heightDiffUp).toBe(1450);
    expect(route.elevationMax).toBe(3169);
    expect(route.hasGeometry).toBe(true);
    expect(route.at!.lat).toBeGreaterThan(44.9);
    expect(route.at!.lon).toBeGreaterThan(6);
  });

  it("préfixe le titre quand camptocamp en donne un", () => {
    const route = parseC2cList(liste, "")!.find((r) => r.id === 845733)!;
    expect(route.name).toBe("Refuge Adèle Planchard : depuis le Col du Lautaret");
  });

  it("signale un itinéraire sans géométrie détaillée", () => {
    const routes = parseC2cList(liste, "")!;
    expect(routes.some((r) => !r.hasGeometry)).toBe(true);
    const doc = { document_id: 1, locales: [{ lang: "fr", title: "Sans tracé" }], activities: ["hiking"], geometry: { has_geom_detail: false, geom: null } };
    expect(parseC2cList({ documents: [doc] }, "")![0].hasGeometry).toBe(false);
  });

  it("ne garde en escalade que les voies de plusieurs longueurs", () => {
    const raw = (escalade as { documents: Array<{ climbing_outdoor_type: string | null }> }).documents;
    expect(raw.some((d) => d.climbing_outdoor_type !== "multi")).toBe(true);
    const kept = parseC2cList(escalade, "escalade")!;
    const multi = raw.filter((d) => d.climbing_outdoor_type === "multi").length;
    expect(kept.length).toBe(multi);
    expect(kept.length).toBeLessThan(raw.length);
  });

  it("rend null sans documents", () => {
    expect(parseC2cList({}, "")).toBeNull();
    expect(parseC2cList(null, "")).toBeNull();
  });
});

describe("itinéraire", () => {
  const details = parseC2cRoute(itineraire, historique)!;

  it("lit le tracé détaillé", () => {
    expect(details.segments).toHaveLength(1);
    expect(details.segments[0]).toHaveLength(65);
    expect(details.hasGeometry).toBe(true);
    expect(details.bbox).not.toBeNull();
  });

  it("porte le nom complet, préfixe compris", () => {
    expect(details.name).toBe("Refuge Adèle Planchard : depuis le Col du Lautaret");
  });

  it("prend le jour de la dernière version", () => {
    expect(details.modified! >= "2017-01-30").toBe(true);
    expect(details.modified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("ignore un jour qui n'existe pas dans l'historique", () => {
    const history = { versions: [{ written_at: "2099-13-01T10:00:00+00:00" }, { written_at: "2021-02-29T10:00:00+00:00" }, { written_at: "2020-05-01T10:00:00+00:00" }] };
    expect(parseC2cRoute(itineraire, history)!.modified).toBe("2020-05-01");
    expect(parseC2cRoute(itineraire, { versions: [{ written_at: "2020-13-01T00:00:00Z" }] })!.modified).toBeNull();
  });

  it("nomme chaque contributeur une fois, dans l'ordre de sa première version", () => {
    const history = {
      versions: [
        { user_id: 2, name: "Bruno", written_at: "2019-01-01T00:00:00Z" },
        { user_id: 1, name: "Alice", written_at: "2017-01-01T00:00:00Z" },
        { user_id: 1, name: "Alice", written_at: "2020-01-01T00:00:00Z" },
        { user_id: 3, name: "Masqué", written_at: "2018-01-01T00:00:00Z", masked: true },
        { user_id: 4, name: "  ", written_at: "2018-01-01T00:00:00Z" },
      ],
    };
    expect(parseC2cRoute(itineraire, history)!.authors).toEqual(["Alice", "Bruno"]);
    expect(parseC2cRoute(itineraire, null)!.authors).toEqual([]);
  });

  it("donne la page, la licence et les liens", () => {
    expect(details.pageUrl).toBe("https://www.camptocamp.org/routes/845733");
    expect(details.licence.attributionUrl).toBe("https://www.camptocamp.org/routes/history/845733/fr");
    expect(details.links).toContainEqual({ label: "Sorties récentes", url: "https://www.camptocamp.org/outings?r=845733" });
  });

  it("n'ajoute aucun lien de récit quand l'itinéraire n'en a pas", () => {
    expect((itineraire as { associations: { xreports: unknown[] } }).associations.xreports).toEqual([]);
    expect(details.links).toEqual([{ label: "Sorties récentes", url: "https://www.camptocamp.org/outings?r=845733" }]);
  });

  it("ajoute un lien par récit, sans en copier le contenu", () => {
    const route = {
      ...(itineraire as object),
      associations: { xreports: [
        { document_id: 111, date: "2024-03-02T00:00:00+00:00", locales: [{ title: "Titre secret" }] },
        { document_id: 222 },
      ] },
    };
    const links = parseC2cRoute(route, historique)!.links;
    expect(links).toContainEqual({ label: "Récit d'incident du 2024-03-02", url: "https://www.camptocamp.org/xreports/111" });
    expect(links).toContainEqual({ label: "Récit d'incident n° 222", url: "https://www.camptocamp.org/xreports/222" });
    expect(JSON.stringify(links)).not.toContain("Titre secret");
  });

  it("garde les textes de la fiche à part, jamais dans le reste de l'itinéraire", () => {
    const { prep, ...rest } = details;
    expect(prep?.texts.find((block) => block.key === "description")?.text).toContain("Du parking, suivre le GR54");
    expect(JSON.stringify(rest)).not.toContain("Du parking, suivre le GR54");
    // Le GPX copié ne porte que la géométrie et l'attribution.
    expect(routeToGpx(details, "2026-12-24")).not.toContain("Du parking, suivre le GR54");
  });

  it("lit un MultiLineString comme plusieurs segments", () => {
    const geom_detail = JSON.stringify({ type: "MultiLineString", coordinates: [[[700000, 5600000], [700100, 5600100]], [[701000, 5601000], [701100, 5601100]]] });
    const route = { document_id: 2, locales: [{ lang: "fr", title: "Deux morceaux" }], geometry: { geom_detail } };
    expect(parseC2cRoute(route, null)!.segments.map((s) => s.length)).toEqual([2, 2]);
  });

  it("signale un trou entre deux lignes éloignées de plus de 20 m, sans les relier", () => {
    const route = (coordinates: number[][][]) => ({
      document_id: 3, locales: [{ lang: "fr", title: "Morceaux" }],
      geometry: { geom_detail: JSON.stringify({ type: "MultiLineString", coordinates }) },
    });
    // En EPSG:3857, vers 45° de latitude, 1 m au sol vaut environ 1,41 unité.
    const far = parseC2cRoute(route([[[700000, 5600000], [700100, 5600100]], [[700100, 5600200], [700200, 5600300]]]), null)!;
    expect(far.gaps).toBe(true);
    expect(far.segments).toHaveLength(2);
    const near = parseC2cRoute(route([[[700000, 5600000], [700100, 5600100]], [[700105, 5600105], [700200, 5600300]]]), null)!;
    expect(near.gaps).toBe(false);
    expect(details.gaps).toBe(false);
  });

  it("rend null pour une réponse illisible", () => {
    expect(parseC2cRoute(null, historique)).toBeNull();
  });
});

describe("cotations détaillées de la fiche", () => {
  it("lit risques, équipement, expositions, libre obligatoire et artificiel", () => {
    const [route] = parseC2cList({ documents: [{
      document_id: 1, activities: ["skitouring"], locales: [{ lang: "fr", title: "Essai" }],
      risk_rating: "X2", equipment_rating: "P1+", exposition_rock_rating: "E3", ski_exposition: "E2",
      rock_required_rating: "5c", aid_rating: "A1", hiking_mtb_exposition: "E4",
    }] }, "")!;
    expect(route.grades).toEqual([
      { scale: "libre obligatoire", value: "5c" }, { scale: "artificiel", value: "A1" },
      { scale: "risques objectifs", value: "X2" }, { scale: "équipement en place", value: "P1+" },
      { scale: "exposition, rocher", value: "E3" }, { scale: "exposition, ski", value: "E2" },
      { scale: "exposition, randonnée et VTT", value: "E4" },
    ]);
  });
});
