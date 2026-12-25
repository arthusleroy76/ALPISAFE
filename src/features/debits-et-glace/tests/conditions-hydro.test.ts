import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  describeReading, formatFlow, formatHeight, HYDRO_EXPIRED_SECONDS, HYDRO_OLD_SECONDS, HYDRO_RADIUS_KM, inHubeauArea, nearestStations,
  observationsUrl, parseHydroObservation, parseHydroStations, relayPoint, stationPageUrl, stationsUrl,
} from "@/features/debits-et-glace/logique/hydro";

const read = (name: string) => JSON.parse(readFileSync(`tests/fixtures/network/${name}`, "utf8")) as unknown;
const BASE = "https://hubeau.exemple.test/api/v2/hydrometrie";
const POINT = { lat: 45.05, lng: 6.4 };

describe("stations de Hub'Eau", () => {
  const stations = parseHydroStations(read("hubeau-stations-enregistre-2026-12-22.json"));

  it("lit les dix stations enregistrées, sans altitude (elle n'est pas fiable dans le référentiel)", () => {
    expect(stations).toHaveLength(10);
    expect(stations?.[0]).toEqual({
      code: "W103000101", label: "L'Arc à Orelle [aval Pont des Chèvres] - DREAL", river: "L'Arc", commune: "ORELLE",
      lat: 45.206810537, lng: 6.559419089, influenceNote: null,
    });
  });
  it("garde le commentaire d'influence tel que la source l'écrit", () => {
    const romanche = stations?.find((s) => s.code === "W271000101");
    expect(romanche?.influenceNote).toContain("influence forte");
  });
  it("refuse une réponse qui n'est pas une liste de stations", () => {
    expect(parseHydroStations(null)).toBeNull();
    expect(parseHydroStations({ data: "x" })).toBeNull();
    expect(parseHydroStations({ data: [{ code_station: "A" }] })).toEqual([]);
  });
  it("trie les stations par distance et coupe au rayon", () => {
    const near = nearestStations(POINT, stations!, 3, HYDRO_RADIUS_KM);
    expect(near.map((s) => s.code)).toEqual(["X001501002"]);
    const wide = nearestStations(POINT, stations!, 3, 25);
    expect(wide).toHaveLength(3);
    expect(wide[0].code).toBe("X001501002");
    expect(wide[0].distanceKm).toBeGreaterThan(9);
    expect(wide[0].distanceKm).toBeLessThan(11);
    expect(wide[1].distanceKm).toBeGreaterThanOrEqual(wide[0].distanceKm);
  });
  it("ne rend rien quand aucune station n'est dans le rayon", () => {
    expect(nearestStations({ lat: 44.0, lng: 7.5 }, stations!, 3, HYDRO_RADIUS_KM)).toEqual([]);
  });
});

describe("mesures de Hub'Eau", () => {
  it("lit la dernière hauteur : millimètres, heure UTC en secondes", () => {
    expect(parseHydroObservation(read("hubeau-obs-H-vaneon-enregistre-2026-12-22.json"))).toEqual({
      value: 1281, measuredAt: Date.parse("2026-12-22T15:00:00Z") / 1000, method: "Mesurée",
    });
  });
  it("garde la méthode : un débit « calculé » vient de la hauteur", () => {
    expect(parseHydroObservation(read("hubeau-obs-Q-guisane-enregistre-2026-12-22.json"))?.method).toBe("Calculée");
  });
  it("ne rend rien pour une réponse vide ou mal formée, sans rien inventer", () => {
    expect(parseHydroObservation({ data: [] })).toBeNull();
    expect(parseHydroObservation({ data: [{ date_obs: "pas une date", resultat_obs: 3 }] })).toBeNull();
    expect(parseHydroObservation({ data: [{ date_obs: "2026-12-22T15:00:00Z", resultat_obs: null }] })).toBeNull();
    expect(parseHydroObservation("x")).toBeNull();
  });
});

describe("âge d'une mesure", () => {
  const at = Date.parse("2026-12-22T15:00:00Z") / 1000;
  const reading = { value: 100, measuredAt: at, method: null };
  it("récente jusqu'à trois heures", () => {
    expect(describeReading(reading, at + HYDRO_OLD_SECONDS)).toBe("recent");
  });
  it("ancienne au-delà de trois heures, valeur encore montrée", () => {
    expect(describeReading(reading, at + HYDRO_OLD_SECONDS + 1)).toBe("old");
    expect(describeReading(reading, at + HYDRO_EXPIRED_SECONDS)).toBe("old");
  });
  it("trop ancienne au-delà de 48 heures : la valeur ne s'affiche plus", () => {
    expect(describeReading(reading, at + HYDRO_EXPIRED_SECONDS + 1)).toBe("expired");
  });
  it("aucune mesure", () => {
    expect(describeReading(null, at)).toBe("none");
  });
});

describe("adresses et unités", () => {
  it("demande les stations d'un point arrondi à 0,01°, dans le rayon, en service", () => {
    const url = new URL(stationsUrl(BASE, { lat: 45.0549, lng: 6.4051 }));
    expect(url.pathname).toBe("/api/v2/hydrometrie/referentiel/stations");
    expect(url.searchParams.get("latitude")).toBe("45.05");
    expect(url.searchParams.get("longitude")).toBe("6.41");
    expect(url.searchParams.get("distance")).toBe(String(HYDRO_RADIUS_KM));
    expect(url.searchParams.get("en_service")).toBe("true");
    expect(url.searchParams.get("fields")).not.toContain("altitude");
  });
  it("demande une seule mesure, la plus récente, d'une seule grandeur", () => {
    const url = new URL(observationsUrl(BASE, "X001501002", "Q"));
    expect(url.searchParams.get("code_entite")).toBe("X001501002");
    expect(url.searchParams.get("grandeur_hydro")).toBe("Q");
    expect(url.searchParams.get("sort")).toBe("desc");
    expect(url.searchParams.get("size")).toBe("1");
  });
  it("arrondit le point pour le relais", () => {
    expect(relayPoint({ lat: 45.0549, lng: 6.4051 })).toEqual({ lat: 45.05, lng: 6.41 });
  });
  it("France seulement : Corse comprise, Suisse exclue", () => {
    expect(inHubeauArea({ lat: 45.05, lng: 6.4 })).toBe(true);
    expect(inHubeauArea({ lat: 42.3, lng: 9.1 })).toBe(true);
    expect(inHubeauArea({ lat: 46.0, lng: 11.5 })).toBe(false);
    expect(inHubeauArea({ lat: 0, lng: 0 })).toBe(false);
  });
  it("lien vers la fiche officielle de la station", () => {
    expect(stationPageUrl("X001501002")).toBe("https://hydro.eaufrance.fr/stationhydro/X001501002/fiche");
  });
  it("écrit les valeurs avec leur unité", () => {
    expect(formatFlow(1170)).toBe("1,17 m³/s");
    expect(formatFlow(850)).toBe("850 l/s");
    expect(formatHeight(1281)).toBe("1,28 m");
    expect(formatHeight(91)).toBe("0,09 m");
  });
});
