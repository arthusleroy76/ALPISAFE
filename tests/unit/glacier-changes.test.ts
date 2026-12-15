import { describe, expect, it } from "vitest";
import type { ParsedGpx } from "@/domain/gpx/types";
import {
  describeGlacierChanges,
  describeGlacierLine,
  distanceToGeometryM,
  matchGlaciers,
  parseGlacierData,
  pointInPolygon,
  polygonAreaKm2,
  trackTouchesValais,
  type GlacierData,
} from "@/domain/climat/glacier-changes";

const track = (points: Array<[number, number]>): ParsedGpx => ({
  name: "fictive",
  segments: [{ source: "track", name: null, points: points.map(([lat, lon]) => ({ lat, lon, ele: null, time: null })) }],
  waypoints: [],
  warnings: [],
});

// Carré de 1 km de côté à l'équateur, où la projection équirectangulaire colle le mieux aux mètres.
const squareKm = { type: "Polygon" as const, coordinates: [[[0, 0], [1 / 111.32, 0], [1 / 111.32, 1 / 110.574], [0, 1 / 110.574], [0, 0]]] };

describe("distance trace → contour", () => {
  it("vaut 0 quand le point est dans le polygone", () => {
    expect(pointInPolygon({ lat: 0.001, lon: 0.001 }, squareKm.coordinates)).toBe(true);
    expect(distanceToGeometryM({ lat: 0.001, lon: 0.001 }, squareKm)).toBe(0);
  });
  it("vaut la distance au bord la plus courte, hors du polygone", () => {
    // 0,02° de longitude à l'équateur : environ 2226 m, moins les 1000 m du carré.
    const d = distanceToGeometryM({ lat: 0.005, lon: 0.02 }, squareKm);
    expect(d).toBeGreaterThan(1200);
    expect(d).toBeLessThan(1300);
  });
  it("ne compte jamais un point comme dans le polygone à travers un trou", () => {
    const withHole = { type: "Polygon" as const, coordinates: [squareKm.coordinates[0], [[0.002, 0.002], [0.006, 0.002], [0.006, 0.006], [0.002, 0.006], [0.002, 0.002]]] };
    expect(pointInPolygon({ lat: 0.004, lon: 0.004 }, withHole.coordinates)).toBe(false);
  });
});

describe("surface depuis la géométrie", () => {
  it("retrouve la surface d'un carré de 1 km de côté", () => {
    expect(polygonAreaKm2(squareKm)).toBeCloseTo(1, 1);
  });
  it("soustrait un trou de la surface extérieure", () => {
    const outer = squareKm.coordinates[0];
    const hole = [[0.002, 0.002], [0.006, 0.002], [0.006, 0.006], [0.002, 0.006], [0.002, 0.002]];
    const withHole = polygonAreaKm2({ type: "Polygon", coordinates: [outer, hole] });
    expect(withHole).toBeLessThan(polygonAreaKm2(squareKm));
  });
});

// Carré de 1 km au Valais (46°) : la longitude est élargie par cos(46°) pour rester un carré au sol.
const valaisSquare = (baseLat: number, baseLon: number) => {
  const lonDelta = 1 / (111.32 * Math.cos((baseLat * Math.PI) / 180));
  const latDelta = 1 / 110.574;
  return { type: "Polygon" as const, coordinates: [[[baseLon, baseLat], [baseLon + lonDelta, baseLat], [baseLon + lonDelta, baseLat + latDelta], [baseLon, baseLat + latDelta], [baseLon, baseLat]]] };
};
const zoneA = valaisSquare(46.0, 7.6);
const zoneB = valaisSquare(46.5, 8.4);
const zoneC = valaisSquare(45.9, 6.9);

const data: GlacierData = {
  old: [
    { id: "A1", geometry: zoneA },
    { id: "DISPARU", geometry: zoneB },
  ],
  new: [
    { id: "A1", name: "Glacier fictif", areaKm2: 0.8, geometry: zoneA },
    { id: "NOUVEAU", name: "Glacier apparu", areaKm2: 0.2, geometry: zoneC },
  ],
};

describe("appariement par identifiant SGI", () => {
  it("apparie un même identifiant dans les deux fichiers", () => {
    const matches = matchGlaciers(data);
    const a1 = matches.find((m) => m.id === "A1")!;
    expect(a1.old).not.toBeNull();
    expect(a1.new).not.toBeNull();
    expect(describeGlacierLine(a1)).toContain("Glacier fictif : 1973 1,0 km², 2023 0,8 km² (−20 %)");
  });
  it("dit qu'un contour de 1973 n'a pas d'équivalent en 2023", () => {
    const matches = matchGlaciers(data);
    const disparu = matches.find((m) => m.id === "DISPARU")!;
    expect(disparu.new).toBeNull();
    expect(describeGlacierLine(disparu)).toBe("DISPARU : contour de 1973 sans équivalent en 2023 (disparu, fusionné ou renommé : à vérifier)");
  });
  it("dit qu'un contour de 2023 n'a pas d'équivalent en 1973", () => {
    const matches = matchGlaciers(data);
    const nouveau = matches.find((m) => m.id === "NOUVEAU")!;
    expect(nouveau.old).toBeNull();
    expect(describeGlacierLine(nouveau)).toBe("Glacier apparu : pas de contour de 1973 avec cet identifiant (nouveau, séparé ou renommé : à vérifier)");
  });
});

describe("lecture des fichiers GLAMOS", () => {
  it("ignore une entrée sans identifiant ou géométrie reconnue", () => {
    const parsed = parseGlacierData(
      { features: [{ properties: { SGI: "X1" }, geometry: squareKm }, { properties: {}, geometry: squareKm }, { properties: { SGI: "X2" } }] },
      { features: [{ properties: { name: "G", "sgi-id": "X1", area_km2: 1.2 }, geometry: squareKm }, { properties: { "sgi-id": "X3" }, geometry: squareKm }] },
    );
    expect(parsed.old.map((g) => g.id)).toEqual(["X1"]);
    expect(parsed.new).toEqual([{ id: "X1", name: "G", areaKm2: 1.2, geometry: squareKm }]);
  });
});

describe("cadre du Valais", () => {
  it("touche le rectangle quand un point de la trace y est", () => {
    expect(trackTouchesValais(track([[46.0, 7.6]]))).toBe(true);
  });
  it("ne touche pas le rectangle pour une trace entièrement ailleurs", () => {
    expect(trackTouchesValais(track([[45.0, 6.0], [45.2, 6.3]]))).toBe(false);
  });
});

describe("description pour la fiche", () => {
  it("dit que seul le Valais est lu, hors du cadre", () => {
    expect(describeGlacierChanges(track([[45.0, 6.0]]), data)).toEqual({ kind: "outside" });
  });
  it("dit que les contours n'ont pas pu être lus, dans le cadre sans données", () => {
    expect(describeGlacierChanges(track([[46.001, 7.601]]), null)).toEqual({ kind: "unread" });
  });
  it("dit qu'aucun glacier n'est à 2 km ou moins, dans le cadre sans glacier proche", () => {
    const far = track([[46.3, 7.6]]);
    expect(describeGlacierChanges(far, data)).toEqual({ kind: "no-glacier-nearby" });
  });
  it("donne les lignes des glaciers à 2 km ou moins de la trace", () => {
    const result = describeGlacierChanges(track([[46.001, 7.601]]), data);
    expect(result.kind).toBe("comparisons");
    expect(result.kind === "comparisons" && result.lines).toEqual(["Glacier fictif : 1973 1,0 km², 2023 0,8 km² (−20 %)"]);
  });
  it("met en premier le glacier le plus proche de la trace, quel que soit l'ordre des fichiers", () => {
    const nearby = valaisSquare(46.012, 7.6);
    const ordered: GlacierData = {
      old: [
        { id: "VOISIN", geometry: nearby },
        { id: "A1", geometry: zoneA },
      ],
      new: [
        { id: "VOISIN", name: "Glacier voisin", areaKm2: 0.9, geometry: nearby },
        { id: "A1", name: "Glacier fictif", areaKm2: 0.8, geometry: zoneA },
      ],
    };
    const result = describeGlacierChanges(track([[46.001, 7.601]]), ordered);
    expect(result.kind === "comparisons" && result.lines.map((line) => line.split(" :")[0])).toEqual(["Glacier fictif", "Glacier voisin"]);
  });
});
