import { describe, expect, it } from "vitest";
import { copyableCoordinates, formatCoordinate, formatInstant } from "@/features/partage-gps/logique/coordinates";

// Coordonnées et dates fictives. Les dates sont construites en heure locale : les tests ne dépendent pas du fuseau.
const local = (day: number, hour: number, minute: number) => new Date(2026, 11, day, hour, minute, 0);
const iso = (date: Date) => date.toISOString();

describe("coordonnées partagées", () => {
  it("écrit des degrés décimaux à 5 décimales, point décimal", () => {
    expect(formatCoordinate(45.0021234)).toBe("45.00212");
    expect(formatCoordinate(6)).toBe("6.00000");
    expect(formatCoordinate(-1.5)).toBe("-1.50000");
  });

  it("compose le texte copié avec la date de la mesure et la précision arrondie", () => {
    expect(copyableCoordinates({ lat: 45.0021234, lon: 6.1, accuracyM: 8.4, measuredAt: iso(local(20, 14, 2)) })).toBe("45.00212, 6.10000 (mesurée le 20/12 à 14:02, précision ± 8 m)");
  });

  it("omet la précision quand elle est inconnue", () => {
    expect(copyableCoordinates({ lat: 45, lon: 6, accuracyM: null, measuredAt: iso(local(3, 9, 5)) })).toBe("45.00000, 6.00000 (mesurée le 03/12 à 09:05)");
  });
});

describe("instant lisible", () => {
  it("n'écrit que l'heure le même jour", () => {
    expect(formatInstant(iso(local(20, 14, 2)), local(20, 18, 30).getTime())).toBe("14:02");
  });

  it("ajoute le jour pour la veille", () => {
    expect(formatInstant(iso(local(19, 14, 2)), local(20, 8, 0).getTime())).toBe("sam. 19/12 à 14:02");
  });

  it("change de jour à minuit, même à quelques minutes d'écart", () => {
    expect(formatInstant(iso(local(19, 23, 58)), local(20, 0, 3).getTime())).toBe("sam. 19/12 à 23:58");
    expect(formatInstant(iso(local(20, 0, 1)), local(20, 0, 3).getTime())).toBe("00:01");
  });
});
