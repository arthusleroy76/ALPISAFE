import { describe, expect, it } from "vitest";
import { framingChanged } from "@/features/carte/logique/zone";

const at = { lng: 6.55, lat: 45.55, zoom: 9 };

describe("framingChanged", () => {
  it("reste faux tant que la carte n'a pas bougé, ou de quelques centaines de mètres", () => {
    expect(framingChanged(at, at)).toBe(false);
    expect(framingChanged(at, { ...at, lat: at.lat + 0.003 })).toBe(false);
    expect(framingChanged(at, { ...at, zoom: 9.3 })).toBe(false);
  });
  it("devient vrai après un déplacement d'un kilomètre ou un demi-cran de zoom", () => {
    expect(framingChanged(at, { ...at, lat: at.lat + 0.01 })).toBe(true);
    expect(framingChanged(at, { ...at, lng: at.lng + 0.015 })).toBe(true);
    expect(framingChanged(at, { ...at, zoom: 9.5 })).toBe(true);
  });
});
