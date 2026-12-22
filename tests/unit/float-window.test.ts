import { describe, expect, it } from "vitest";
import { clampBox, defaultBox, moveBox, parseFloatBox, resizeBox, type FloatArea } from "@/domain/map/float-window";

const area: FloatArea = { width: 1280, height: 800, top: 64 };

describe("fenêtre de carte flottante", () => {
  it("par défaut : en bas à droite, environ 30 % × 45 %", () => {
    const box = defaultBox(area);
    expect(box.w).toBe(384);
    expect(box.h).toBe(Math.floor(0.45 * 736));
    expect(box.x + box.w).toBe(1280 - 16);
    expect(box.y + box.h).toBe(800 - 16);
  });

  it("garde au moins 280×220 et au plus 70 % × 80 %", () => {
    expect(defaultBox({ width: 768, height: 1024, top: 64 }).w).toBe(280);
    const huge = clampBox({ x: 0, y: 64, w: 5000, h: 5000 }, area);
    expect(huge.w).toBe(896);
    expect(huge.h).toBe(Math.floor(0.8 * 736));
    const tiny = clampBox({ x: 0, y: 64, w: 10, h: 10 }, area);
    expect([tiny.w, tiny.h]).toEqual([280, 220]);
  });

  it("reste entièrement dans l'écran, sous l'en-tête", () => {
    expect(clampBox({ x: -50, y: 0, w: 300, h: 300 }, area)).toEqual({ x: 0, y: 64, w: 300, h: 300 });
    expect(clampBox({ x: 5000, y: 5000, w: 300, h: 300 }, area)).toEqual({ x: 980, y: 500, w: 300, h: 300 });
    expect(moveBox({ x: 100, y: 100, w: 300, h: 300 }, 24, -96, area)).toEqual({ x: 124, y: 64, w: 300, h: 300 });
  });

  it("redimensionne en gardant le coin bas droit, bornes comprises", () => {
    const box = { x: 800, y: 400, w: 300, h: 300 };
    expect(resizeBox(box, 24, 24, area)).toEqual({ x: 776, y: 376, w: 324, h: 324 });
    expect(resizeBox(box, -500, -500, area)).toEqual({ x: 820, y: 480, w: 280, h: 220 });
    const corner = resizeBox({ x: 10, y: 70, w: 300, h: 300 }, 500, 500, area);
    expect(corner.x).toBe(0);
    expect(corner.y).toBe(64);
  });

  it("relit une valeur mémorisée sans rien croire", () => {
    expect(parseFloatBox({ x: 1, y: 2, w: 300, h: 250 })).toEqual({ x: 1, y: 2, w: 300, h: 250 });
    expect(parseFloatBox({ x: "1", y: 2, w: 300, h: 250 })).toBeNull();
    expect(parseFloatBox({ x: 1, y: 2, w: -3, h: 250 })).toBeNull();
    expect(parseFloatBox(null)).toBeNull();
    expect(parseFloatBox({ x: NaN, y: 2, w: 300, h: 250 })).toBeNull();
  });
});
