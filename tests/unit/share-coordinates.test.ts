import { describe, expect, it } from "vitest";
import { copyableCoordinates, formatCoordinate } from "@/domain/sharing/coordinates";

// Coordonnées fictives.
describe("coordonnées partagées", () => {
  it("écrit des degrés décimaux à 5 décimales, point décimal", () => {
    expect(formatCoordinate(45.0021234)).toBe("45.00212");
    expect(formatCoordinate(6)).toBe("6.00000");
    expect(formatCoordinate(-1.5)).toBe("-1.50000");
  });

  it("compose le texte copié : coordonnées, heure de mesure, précision arrondie", () => {
    expect(copyableCoordinates({ lat: 45.0021234, lon: 6.1, accuracyM: 8.4, measuredClock: "14:02" })).toBe("45.00212, 6.10000 (mesurée à 14:02, précision ± 8 m)");
  });

  it("omet la précision quand elle est inconnue", () => {
    expect(copyableCoordinates({ lat: 45, lon: 6, accuracyM: null, measuredClock: "09:05" })).toBe("45.00000, 6.00000 (mesurée à 09:05)");
  });
});
