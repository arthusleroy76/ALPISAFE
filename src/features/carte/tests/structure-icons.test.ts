import { describe, expect, it } from "vitest";
import { structureImage } from "@/features/carte/style/structure-icons";

const id = (category: string) => `structure:${category}:#222222:#ffffff`;
const alpha = (image: NonNullable<ReturnType<typeof structureImage>>, x: number, y: number) => image.data[(y * image.width + x) * 4 + 3];

describe("formes des structures", () => {
  it("chaque catégorie a sa forme", () => {
    const shapes = ["refuge", "cabane", "abri", "bivouac", "autre"].map((category) => structureImage(id(category))!.data.join(","));
    expect(new Set(shapes).size).toBe(5);
  });

  it("carré plein pour un refuge, coins vides pour un abri rond, centre vide pour « autre »", () => {
    const [refuge, abri, autre] = ["refuge", "abri", "autre"].map((category) => structureImage(id(category))!);
    const middle = refuge.width / 2;
    expect(alpha(refuge, 7, 7)).toBe(255);
    expect(alpha(abri, 7, 7)).toBe(0);
    expect(alpha(refuge, middle, middle)).toBe(255);
    expect([...autre.data.slice((middle * autre.width + middle) * 4, (middle * autre.width + middle) * 4 + 3)]).toEqual([255, 255, 255]);
  });

  it("un autre nom d'image n'est pas dessiné", () => {
    expect(structureImage("trace-arrow")).toBeNull();
  });
});
