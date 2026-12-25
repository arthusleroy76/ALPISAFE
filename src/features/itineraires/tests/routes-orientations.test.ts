import { describe, expect, it } from "vitest";
import { parseC2cList } from "@/features/itineraires/logique/c2c";
import { COMPASS, orientationsText, readOrientations, roseSectors } from "@/shared/geo/orientations";
import { activityIconOf } from "@/features/itineraires/logique/activity-icon";

describe("orientations écrites par la source", () => {
  it("ne garde que les huit points cardinaux connus, sans doublon, dans l'ordre de la rose", () => {
    expect(readOrientations(["SE", "S", "S", "bizarre", 3, "N"])).toEqual(["N", "SE", "S"]);
  });
  it("renvoie une liste vide quand la source n'en donne pas", () => {
    for (const value of [null, undefined, [], "S", {}]) expect(readOrientations(value)).toEqual([]);
  });
  it("écrit la liste en français, ou dit qu'elle manque", () => {
    expect(orientationsText(readOrientations(["S", "SE"]))).toBe("Orientations : SE, S");
    expect(orientationsText(readOrientations(["NW", "W", "SW"]))).toBe("Orientations : SO, O, NO");
    expect(orientationsText([])).toBe("Orientations non données par la source");
  });
  it("surligne exactement les secteurs écrits par la source", () => {
    const sectors = roseSectors(["S", "SE"]);
    expect(sectors.map((s) => s.direction)).toEqual([...COMPASS]);
    expect(sectors.filter((s) => s.on).map((s) => s.direction)).toEqual(["SE", "S"]);
    expect(new Set(sectors.map((s) => s.path)).size).toBe(8);
  });
});

describe("orientations dans les itinéraires camptocamp", () => {
  it("passent de la liste à la ligne d'itinéraire", () => {
    const json = { documents: [{ document_id: 1, activities: ["skitouring"], orientations: ["E", "N", "NE"], locales: [{ lang: "fr", title: "A" }] }, { document_id: 2, activities: ["skitouring"], orientations: null, locales: [{ lang: "fr", title: "B" }] }] };
    const [a, b] = parseC2cList(json, "")!;
    expect(a.orientations).toEqual(["N", "NE", "E"]);
    expect(b.orientations).toEqual([]);
  });
});

describe("pictogramme d'activité", () => {
  it("prend l'activité la plus spécifique, avec un repli générique", () => {
    expect(activityIconOf(["hiking", "skitouring"])).toBe("skiTouring");
    expect(activityIconOf(["hiking"])).toBe("hiking");
    expect(activityIconOf(["mountain_biking"])).toBe("mountainBike");
    expect(activityIconOf(["paragliding"])).toBe("routeGeneric");
    expect(activityIconOf([])).toBe("routeGeneric");
  });
});
