import { describe, expect, it } from "vitest";
import { ARROW_ID, arrowImage } from "@/features/carte/style/arrow";

describe("chevron du sens de la trace", () => {
  it("un carré transparent, un chevron blanc qui pointe vers la droite (le sens de la ligne)", () => {
    const image = arrowImage();
    expect(ARROW_ID).toBe("trace-arrow");
    expect(image.width).toBe(image.height);
    const alpha = (x: number, y: number) => image.data[(y * image.width + x) * 4 + 3];
    const white = (x: number, y: number) => image.data.slice((y * image.width + x) * 4, (y * image.width + x) * 4 + 3);
    const s = image.width;
    // Coins vides.
    expect(alpha(0, 0)).toBe(0);
    expect(alpha(s - 1, s - 1)).toBe(0);
    // La pointe, à droite du centre, est pleine et blanche ; le même point à gauche du centre est vide.
    const tip = Math.round(s * 0.66);
    expect(alpha(tip, s / 2)).toBe(255);
    expect([...white(tip, s / 2)]).toEqual([255, 255, 255]);
    expect(alpha(s - 1 - tip, s / 2)).toBe(0);
    // Symétrique de haut en bas.
    for (let x = 0; x < s; x++) for (let y = 0; y < s / 2; y++) expect(alpha(x, y)).toBe(alpha(x, s - 1 - y));
  });
});
