import { describe, expect, it } from "vitest";
import { distanceToLinesM, nearOuting, nearPoint, POINT_RADIUS_M } from "@/features/communaute/logique/proximite";
import { local, observation } from "./exemple";

/** Un degré de latitude fait environ 111 195 m. */
const north = (metres: number) => ({ lat: 46 + metres / 111_195, lng: 7 });
const at = (metres: number, day = 27, id = String(metres)) => observation({ id, point: north(metres), observedAt: local(day) });
const now = Date.parse(local(27, 18, 0));

describe("autour d'un point", () => {
  it("garde jusqu'à 10 km, borne comprise", () => {
    expect(POINT_RADIUS_M).toBe(10_000);
    const found = nearPoint([at(9_990), at(10_010)], { lat: 46, lng: 7 });
    expect(found.map((near) => near.observation.id)).toEqual(["9990"]);
    expect(found[0].distanceM).toBeCloseTo(9_990, -1);
  });

  it("rend la plus récente en premier", () => {
    const found = nearPoint([at(100, 20, "ancienne"), at(200, 26, "récente")], { lat: 46, lng: 7 });
    expect(found.map((near) => near.observation.id)).toEqual(["récente", "ancienne"]);
  });
});

describe("autour d'une sortie", () => {
  const line = [[{ lat: 46, lon: 7 }, { lat: 46, lon: 7.1 }]];

  it("mesure la distance au trait, pas seulement à ses points", () => {
    expect(distanceToLinesM({ lat: north(500).lat, lng: 7.05 }, line)).toBeCloseTo(500, -1);
  });

  it("garde jusqu'à 2 km de la trace", () => {
    const found = nearOuting([at(1_990), at(2_010)], line, now);
    expect(found.map((near) => near.observation.id)).toEqual(["1990"]);
  });

  it("garde jusqu'à 2 km du départ sans trace", () => {
    const start = [[{ lat: 46, lon: 7 }]];
    expect(nearOuting([at(1_990), at(2_010)], start, now).map((near) => near.observation.id)).toEqual(["1990"]);
  });

  it("garde jusqu'à 7 jours", () => {
    const seven = observation({ id: "7 jours", point: north(0), observedAt: local(20, 18, 0) });
    const older = observation({ id: "plus", point: north(0), observedAt: local(20, 17, 45) });
    expect(nearOuting([seven, older], line, now).map((near) => near.observation.id)).toEqual(["7 jours"]);
  });
});
