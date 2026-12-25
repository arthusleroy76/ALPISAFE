import { describe, expect, it } from "vitest";
import { AREA_BOUNDS, checkQuery, mergePlaces, parsePlaces, SEARCH_AREAS, searchUrl, type Place } from "@/shared/recherche-lieux/places";

const ign = (properties: Record<string, unknown>, coordinates: unknown = [6.36, 44.92]) => ({ type: "Feature", geometry: { type: "Point", coordinates }, properties });
const collection = (...features: unknown[]) => ({ type: "FeatureCollection", features });

describe("checkQuery", () => {
  it("nettoie les espaces", () => {
    expect(checkQuery("  col   du Galibier ")).toEqual({ query: "col du Galibier" });
  });
  it("refuse ce que le service refuserait : trop court, trop long, début sans lettre ni chiffre", () => {
    expect(checkQuery("  ab ")).toEqual({ error: "too-short" });
    expect(checkQuery("a".repeat(201))).toEqual({ error: "too-long" });
    expect(checkQuery("-lac")).toEqual({ error: "bad-start" });
    expect(checkQuery("Écrins")).toEqual({ query: "Écrins" });
  });
});

describe("searchUrl", () => {
  const params = (source: "ign" | "osm", area: "alpes" | "pyrenees" | "corse", query: string) =>
    Object.fromEntries(new URL(searchUrl(source, "https://service.exemple.test", query, area)).searchParams);

  it("interroge l'IGN sur les lieux des départements alpins, puis pyrénéens, dix au plus à chaque fois, sans autocomplétion", () => {
    const url = new URL(searchUrl("ign", "https://data.geopf.fr/geocodage", "lac d'Allos & co", "alpes"));
    expect(url.origin + url.pathname).toBe("https://data.geopf.fr/geocodage/search");
    expect(Object.fromEntries(url.searchParams)).toEqual({ q: "lac d'Allos & co", index: "poi", autocomplete: "0", limit: "20", depcode: "04,05,06,26,38,73,74,83,84" });
    expect(params("ign", "pyrenees", "gaube")).toMatchObject({ depcode: "09,11,31,64,65,66" });
  });
  it("interroge Photon dans une emprise par massif, en français, sans position de la personne", () => {
    const url = new URL(searchUrl("osm", "https://photon.komoot.io", "Zermatt", "alpes"));
    expect(url.origin + url.pathname).toBe("https://photon.komoot.io/api/");
    expect(Object.fromEntries(url.searchParams)).toEqual({ q: "Zermatt", limit: "20", lang: "fr", bbox: "4.8,43.4,16.8,48.4" });
    expect(params("osm", "pyrenees", "Vignemale")).toMatchObject({ bbox: "-1.9,42.2,3.3,43.5" });
  });
});

describe("la Corse", () => {
  const url = (source: "ign" | "osm") => Object.fromEntries(new URL(searchUrl(source, "https://service.exemple.test", "Calenzana", "corse")).searchParams);
  it("est cherchée à part : ses deux départements à l'IGN, son emprise chez Photon", () => {
    expect(SEARCH_AREAS).toEqual(["alpes", "pyrenees", "corse"]);
    expect(url("ign").depcode).toBe("2A,2B");
    expect(url("osm").bbox).toBe("8.5,41.3,9.65,43.1");
  });
  it("nomme ses départements", () => {
    const json = collection(ign({ toponym: "Calenzana", category: ["administratif", "commune"], depcode: ["2B"] }, [8.76, 42.49]));
    expect(parsePlaces("ign", json)[0].where).toBe("Haute-Corse");
  });
  it("n'élargit pas l'emprise que lisent les webcams", () => {
    expect(Object.keys(AREA_BOUNDS)).toEqual(["alpes", "pyrenees"]);
  });
});

describe("mergePlaces", () => {
  const place = (name: string, where = ""): Place => ({ id: `${name}|${where}`, name, kind: "Lieu", where, lng: 0, lat: 43, zoom: 13 });
  const names = (places: Place[]) => places.map((p) => p.name);
  const villages = Array.from({ length: 8 }, (_, i) => place("Vignale", `Village ${i}`));

  it("fait passer le sommet pyrénéen devant les à-peu-près alpins", () => {
    const merged = mergePlaces("vignemale", [villages, [place("Vignemale"), place("Petit Vignemale")]]);
    expect(names(merged).slice(0, 2)).toEqual(["Vignemale", "Petit Vignemale"]);
    expect(merged).toHaveLength(8);
  });
  it("ignore accents, majuscules, apostrophes et l'ordre des mots pour reconnaître le nom", () => {
    const merged = mergePlaces("ecrins barre d", [[place("Lac Clair")], [place("Barre d’Écrins")]]);
    expect(names(merged)).toEqual(["Barre d’Écrins", "Lac Clair"]);
  });
  it("compare des mots entiers : « Gaubert » ne vaut pas « Gaube »", () => {
    const merged = mergePlaces("lac de gaube", [[place("Lac de Gaubert")], [place("Lac de Gaube")]]);
    expect(names(merged)).toEqual(["Lac de Gaube", "Lac de Gaubert"]);
  });
  it("à correspondance égale, alterne les deux massifs en gardant l'ordre de chaque service", () => {
    const merged = mergePlaces("lac", [[place("Lac A"), place("Lac B")], [place("Lac C"), place("Lac D")]]);
    expect(names(merged)).toEqual(["Lac A", "Lac C", "Lac B", "Lac D"]);
  });
  it("ne répète pas un lieu rendu des deux côtés, et en garde huit au plus", () => {
    const many = Array.from({ length: 8 }, (_, i) => place(`Lac ${i}`));
    expect(mergePlaces("lac", [many, many])).toEqual(many);
  });
});

describe("parsePlaces, réponses IGN", () => {
  it("nomme le lieu, son type, sa commune et son département", () => {
    const json = collection(ign({ toponym: "Barre des Écrins", category: ["sommet", "détail orographique"], city: ["Vallouise-Pelvoux"], depcode: ["05"] }));
    expect(parsePlaces("ign", json)).toEqual([
      { id: expect.any(String), name: "Barre des Écrins", kind: "Sommet", where: "Vallouise-Pelvoux, Hautes-Alpes", lng: 6.36, lat: 44.92, zoom: 14 },
    ]);
  });
  it("préfère « Commune » à la catégorie générale « administratif »", () => {
    const [place] = parsePlaces("ign", collection(ign({ toponym: "La Grave", category: ["administratif", "commune"], depcode: ["05"] })));
    expect(place).toMatchObject({ kind: "Commune", where: "Hautes-Alpes", zoom: 12 });
  });
  it("écarte les réponses sans nom ou sans position valide et les doublons exacts", () => {
    const good = ign({ toponym: "Col Fictif", category: ["col"], depcode: ["73"] });
    const json = collection(good, good, ign({ category: ["col"] }), ign({ toponym: "Nulle part" }, [200, 95]), ign({ toponym: "Sans point" }, "x"), null);
    expect(parsePlaces("ign", json).map((p) => p.name)).toEqual(["Col Fictif"]);
  });
  it("garde huit résultats au plus, dans l'ordre du service", () => {
    const json = collection(...Array.from({ length: 12 }, (_, i) => ign({ toponym: `Lieu ${i}` }, [6 + i / 100, 45])));
    const places = parsePlaces("ign", json);
    expect(places).toHaveLength(8);
    expect(places[0].name).toBe("Lieu 0");
    expect(new Set(places.map((p) => p.id)).size).toBe(8);
  });
  it("refuse une réponse qui n'a pas la forme attendue", () => {
    expect(() => parsePlaces("ign", { code: 400 })).toThrow();
    expect(() => parsePlaces("ign", null)).toThrow();
  });
});

describe("parsePlaces, réponses OpenStreetMap (Photon)", () => {
  const osm = (properties: Record<string, unknown>, coordinates = [7.04, 46.0]) => ign(properties, coordinates);
  it("traduit le type et situe le lieu avec commune, canton et pays", () => {
    const json = collection(osm({ name: "Cabane Fictive", osm_key: "tourism", osm_value: "alpine_hut", city: "Orsières", county: "Entremont", state: "Valais", country: "Suisse" }));
    expect(parsePlaces("osm", json)[0]).toMatchObject({ name: "Cabane Fictive", kind: "Refuge", where: "Orsières, Entremont, Suisse", zoom: 14 });
  });
  it("reconnaît les cols, et dit « Lieu » quand le type est inconnu", () => {
    const json = collection(osm({ name: "Col Fictif", osm_key: "mountain_pass", osm_value: "yes" }), osm({ name: "Chose", osm_key: "leisure", osm_value: "pitch" }, [7.1, 46]));
    expect(parsePlaces("osm", json).map((p) => p.kind)).toEqual(["Col", "Lieu"]);
  });
  it("écarte commerces, bureaux et panneaux, et ne répète ni le nom de la commune ni deux fois la même gare", () => {
    const json = collection(
      osm({ name: "Zermatt", osm_key: "place", osm_value: "town", county: "Viège", country: "Suisse" }, [7.749, 46.021]),
      osm({ name: "Zermatt", osm_key: "railway", osm_value: "station", city: "Zermatt", county: "Viège", country: "Suisse" }, [7.7481, 46.0246]),
      osm({ name: "Zermatt", osm_key: "railway", osm_value: "stop", city: "Zermatt", county: "Viège", country: "Suisse" }, [7.7485, 46.0247]),
      osm({ name: "Zermatt", osm_key: "information", osm_value: "guidepost" }),
      osm({ name: "Zermatt Sport", osm_key: "shop", osm_value: "sports" }),
      osm({ name: "Zermatt Assurances", osm_key: "office", osm_value: "insurance" }),
    );
    expect(parsePlaces("osm", json).map((p) => [p.kind, p.where])).toEqual([["Ville", "Viège, Suisse"], ["Gare", "Viège, Suisse"]]);
  });
});
