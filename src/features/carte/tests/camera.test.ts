import { describe, expect, it, vi } from "vitest";
import { compass, resetFraming, stepPitch } from "@/features/carte/logique/camera";

describe("orientation écrite", () => {
  it("dit le nord sans chiffre, sinon le point cardinal et les degrés", () => {
    expect(compass(0)).toBe("Nord");
    expect(compass(0.3)).toBe("Nord");
    expect(compass(45)).toBe("Nord-est, 45°");
    expect(compass(-90)).toBe("Ouest, 270°");
    expect(compass(180)).toBe("Sud, 180°");
    expect(compass(359.8)).toBe("Nord");
  });

  it("prend les points cardinaux donnés par une autre langue", () => {
    expect(compass(90, ["N", "NE", "E", "SE", "S", "SW", "W", "NW"])).toBe("E, 90°");
  });
});

describe("inclinaison", () => {
  it("avance de 10° et reste entre 0 et 78", () => {
    expect(stepPitch(62, 1)).toBe(72);
    expect(stepPitch(72, 1)).toBe(78);
    expect(stepPitch(5, -1)).toBe(0);
  });
});

describe("remettre le cadrage à zéro", () => {
  const api = () => ({ fit: vi.fn(), flyTo: vi.fn() });

  it("revient au lieu de départ, nord en haut et à plat en 2D", () => {
    const map = api();
    resetFraming(map, { center: [6.3, 45.0], zoom: 11 }, "2d");
    expect(map.flyTo).toHaveBeenCalledWith([6.3, 45.0], 11, { bearing: 0, pitch: 0 });
  });

  it("cadre la trace, inclinée en 3D", () => {
    const map = api();
    resetFraming(map, { bounds: [[6, 45], [7, 46]] }, "3d");
    expect(map.fit).toHaveBeenCalledWith([[6, 45], [7, 46]], { bearing: 0, pitch: 62 });
    expect(map.flyTo).not.toHaveBeenCalled();
  });
});
