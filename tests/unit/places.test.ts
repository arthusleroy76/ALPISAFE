import { describe, expect, it } from "vitest";
import { checkQuery, parsePlaces, searchUrl } from "@/domain/search/places";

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
  it("interroge l'IGN sur les lieux des départements alpins, sans autocomplétion", () => {
    const url = new URL(searchUrl("ign", "https://data.geopf.fr/geocodage", "lac d'Allos & co"));
    expect(url.origin + url.pathname).toBe("https://data.geopf.fr/geocodage/search");
    expect(Object.fromEntries(url.searchParams)).toEqual({ q: "lac d'Allos & co", index: "poi", autocomplete: "0", limit: "20", depcode: "04,05,06,26,38,73,74,83,84" });
  });
  it("interroge Photon dans l'emprise de l'arc alpin, en français, sans position de la personne", () => {
    const url = new URL(searchUrl("osm", "https://photon.komoot.io", "Zermatt"));
    expect(url.origin + url.pathname).toBe("https://photon.komoot.io/api/");
    expect(Object.fromEntries(url.searchParams)).toEqual({ q: "Zermatt", limit: "20", lang: "fr", bbox: "4.8,43.4,16.8,48.4" });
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
