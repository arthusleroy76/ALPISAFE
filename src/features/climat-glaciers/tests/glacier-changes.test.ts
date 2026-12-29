import { describe, expect, it } from "vitest";
import type { ParsedGpx } from "@/shared/gpx/types";
import {
  describeGlacierChanges,
  describeGlacierLine,
  distanceToGeometryM,
  glacierBounds,
  glacierTable,
  matchGlaciers,
  parseGlacierData,
  pointInPolygon,
  polygonAreaKm2,
  inventoriesForTrack,
  SWISS_INVENTORY,
  type GlacierData,
  type GlacierFront,
  type MatchedGlacier,
} from "@/features/climat-glaciers/glacier-changes";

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

// Carré de 1 km en Suisse (46°) : la longitude est élargie par cos(46°) pour rester un carré au sol.
const swissSquare = (baseLat: number, baseLon: number) => {
  const lonDelta = 1 / (111.32 * Math.cos((baseLat * Math.PI) / 180));
  const latDelta = 1 / 110.574;
  return { type: "Polygon" as const, coordinates: [[[baseLon, baseLat], [baseLon + lonDelta, baseLat], [baseLon + lonDelta, baseLat + latDelta], [baseLon, baseLat + latDelta], [baseLon, baseLat]]] };
};
const zoneA = swissSquare(46.0, 7.6);
const zoneB = swissSquare(46.5, 8.4);
const zoneC = swissSquare(45.9, 6.9);

// Carré de taille quelconque (en km) en Suisse, pour construire des contours imbriqués ou adjacents.
const squareAt = (baseLat: number, baseLon: number, sizeKm: number) => {
  const lonDelta = sizeKm / (111.32 * Math.cos((baseLat * Math.PI) / 180));
  const latDelta = sizeKm / 110.574;
  return { type: "Polygon" as const, coordinates: [[[baseLon, baseLat], [baseLon + lonDelta, baseLat], [baseLon + lonDelta, baseLat + latDelta], [baseLon, baseLat + latDelta], [baseLon, baseLat]]] };
};

const data: GlacierData = {
  inventory: SWISS_INVENTORY,
  old: [
    { id: "A1", geometry: zoneA },
    { id: "DISPARU", geometry: zoneB },
  ],
  new: [
    { id: "A1", name: "Glacier fictif", areaKm2: 0.8, geometry: zoneA },
    { id: "NOUVEAU", name: "Glacier apparu", areaKm2: 0.2, geometry: zoneC },
  ],
  fronts: {},
};

// Série réelle de Vadret da Morteratsch (E22-03) telle que préparée dans suisse-fronts.json.
const morteratschFront: GlacierFront = {
  firstYear: 1878,
  lastDate: "2024-10-17",
  totalM: -3058.8,
  lastM: -53.4,
  lastStart: "2023-10-03",
  lastEnd: "2024-10-17",
  gaps: true,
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
      {},
    );
    expect(parsed.old.map((g) => g.id)).toEqual(["X1"]);
    expect(parsed.new).toEqual([{ id: "X1", name: "G", areaKm2: 1.2, geometry: squareKm }]);
  });
  it("réunit plusieurs morceaux 1973 du même identifiant, surfaces additionnées", () => {
    const pieceA = swissSquare(46.0, 7.6);
    const pieceB = swissSquare(46.5, 8.4);
    const parsed = parseGlacierData(
      { features: [{ properties: { SGI: "E22-06" }, geometry: pieceA }, { properties: { SGI: "E22-06" }, geometry: pieceB }] },
      { features: [] },
      {},
    );
    expect(parsed.old).toHaveLength(1);
    expect(parsed.old[0]).toEqual({ id: "E22-06", geometry: { type: "MultiPolygon", coordinates: [pieceA.coordinates, pieceB.coordinates] } });
    const areaA = polygonAreaKm2(pieceA);
    const areaB = polygonAreaKm2(pieceB);
    expect(polygonAreaKm2(parsed.old[0].geometry)).toBeCloseTo(areaA + areaB, 2);
  });
  it("réunit plusieurs morceaux 2023 du même identifiant, garde le premier nom, additionne les surfaces", () => {
    const pieceA = swissSquare(46.0, 7.6);
    const pieceB = swissSquare(46.5, 8.4);
    const parsed = parseGlacierData(
      { features: [] },
      {
        features: [
          { properties: { name: "Vadret Prievlus", "sgi-id": "E22-06", area_km2: 0.126 }, geometry: pieceA },
          { properties: { name: "Vadret Prievlus (second morceau)", "sgi-id": "E22-06", area_km2: 0.096 }, geometry: pieceB },
        ],
      },
      {},
    );
    expect(parsed.new).toHaveLength(1);
    expect(parsed.new[0].id).toBe("E22-06");
    expect(parsed.new[0].name).toBe("Vadret Prievlus");
    expect(parsed.new[0].areaKm2).toBeCloseTo(0.222, 6);
    expect(parsed.new[0].geometry).toEqual({ type: "MultiPolygon", coordinates: [pieceA.coordinates, pieceB.coordinates] });
  });
});

describe("cadre suisse des glaciers", () => {
  it("touche le rectangle quand un point de la trace y est", () => {
    expect(inventoriesForTrack(track([[46.0, 7.6]]))).toContain(SWISS_INVENTORY);
  });
  it("touche le rectangle pour un point à Pontresina", () => {
    expect(inventoriesForTrack(track([[46.49, 9.90]]))).toContain(SWISS_INVENTORY);
  });
  it("ne touche pas le rectangle pour une trace entièrement ailleurs", () => {
    expect(inventoriesForTrack(track([[45.0, 6.0], [45.2, 6.3]]))).toEqual([]);
  });
});

describe("description pour la fiche", () => {
  it("dit que rien n’est branché, hors des cadres", () => {
    expect(describeGlacierChanges(track([[45.0, 6.0]]), [data])).toEqual({ kind: "outside" });
  });
  it("dit que les contours n'ont pas pu être lus, dans le cadre sans données", () => {
    expect(describeGlacierChanges(track([[46.001, 7.601]]), null)).toEqual({ kind: "unread" });
  });
  it("dit qu'aucun glacier n'est à 2 km ou moins, dans le cadre sans glacier proche", () => {
    const far = track([[46.3, 7.6]]);
    expect(describeGlacierChanges(far, [data])).toEqual({ kind: "no-glacier-nearby" });
  });
  it("donne les lignes des glaciers à 2 km ou moins de la trace", () => {
    const result = describeGlacierChanges(track([[46.001, 7.601]]), [data]);
    expect(result.kind).toBe("comparisons");
    expect(result.kind === "comparisons" && result.lines).toEqual(["Glacier fictif : 1973 1,0 km², 2023 0,8 km² (−20 %)"]);
  });
  it("met en premier le glacier le plus proche de la trace, quel que soit l'ordre des fichiers", () => {
    const nearby = swissSquare(46.012, 7.6);
    const ordered: GlacierData = {
  inventory: SWISS_INVENTORY,
      old: [
        { id: "VOISIN", geometry: nearby },
        { id: "A1", geometry: zoneA },
      ],
      new: [
        { id: "VOISIN", name: "Glacier voisin", areaKm2: 0.9, geometry: nearby },
        { id: "A1", name: "Glacier fictif", areaKm2: 0.8, geometry: zoneA },
      ],
      fronts: {},
    };
    const result = describeGlacierChanges(track([[46.001, 7.601]]), [ordered]);
    expect(result.kind === "comparisons" && result.lines.map((line) => line.split(" :")[0])).toEqual(["Glacier fictif", "Glacier voisin"]);
  });
});

describe("glaciers redécoupés entre 1973 et 2023", () => {
  const trace = track([[46.001, 7.601]]);

  it("un contour 2023 entièrement dans le contour 1973 d'un autre identifiant : les deux sont dits redécoupés, sans surface comparée", () => {
    const outer = squareAt(46.0, 7.6, 1);
    const inner = squareAt(46.003, 7.604, 0.3);
    const reshuffled: GlacierData = {
  inventory: SWISS_INVENTORY,
      old: [{ id: "A", geometry: outer }],
      new: [{ id: "B", name: "B fictif", areaKm2: 0.09, geometry: inner }],
      fronts: { A: morteratschFront },
    };
    const result = describeGlacierChanges(trace, [reshuffled]);
    expect(result.kind).toBe("comparisons");
    const lines = result.kind === "comparisons" ? result.lines : [];
    expect(lines).toContain(
      "A : contour redécoupé depuis 1973 (fusionné avec un voisin ou séparé de lui), surfaces non comparables : à vérifier ; front : −3 059 m mesurés de 1878 à 2024, dont −53 m la dernière année mesurée (2023-2024) (années sans mesure : total incomplet)",
    );
    expect(lines).toContain("B fictif : contour redécoupé depuis 1973 (fusionné avec un voisin ou séparé de lui), surfaces non comparables : à vérifier");
  });

  it("deux voisins qui se touchent à peine (moins de 25 % de sommets dedans) gardent leur comparaison chiffrée", () => {
    const left = squareAt(46.0, 7.6, 0.5);
    const lonDelta = 0.5 / (111.32 * Math.cos((46.0 * Math.PI) / 180));
    const right = squareAt(46.0, 7.6 + lonDelta + 1e-6, 0.5); // à peine séparés, aucun sommet de l'un dans l'autre
    const touching: GlacierData = {
  inventory: SWISS_INVENTORY,
      old: [{ id: "G1", geometry: left }, { id: "G2", geometry: right }],
      new: [
        { id: "G1", name: "Glacier gauche", areaKm2: 0.2, geometry: left },
        { id: "G2", name: "Glacier droit", areaKm2: 0.2, geometry: right },
      ],
      fronts: {},
    };
    const result = describeGlacierChanges(trace, [touching]);
    expect(result.kind).toBe("comparisons");
    const lines = result.kind === "comparisons" ? result.lines : [];
    expect(lines.some((line) => line.includes("redécoupé"))).toBe(false);
    const gauche = lines.find((line) => line.startsWith("Glacier gauche"));
    expect(gauche).toMatch(/^Glacier gauche : 1973 0,2 km², 2023 0,2 km² \(−20 %\)$/);
  });
});

describe("recul du front, GLAMOS", () => {
  const matches = matchGlaciers(data);
  const a1 = matches.find((m) => m.id === "A1")!;

  it("ajoute le total et la dernière mesure, deux années, trous signalés", () => {
    expect(describeGlacierLine(a1, false, { A1: morteratschFront })).toBe(
      "Glacier fictif : 1973 1,0 km², 2023 0,8 km² (−20 %) ; front : −3 059 m mesurés de 1878 à 2024, dont −53 m la dernière année mesurée (2023-2024) (années sans mesure : total incomplet)",
    );
  });

  it("une seule année quand la dernière mesure tient dans une année civile, sans trou", () => {
    const front: GlacierFront = { firstYear: 1990, lastDate: "2023-12-01", totalM: -100, lastM: -5, lastStart: "2023-09-01", lastEnd: "2023-12-01", gaps: false };
    expect(describeGlacierLine(a1, false, { A1: front })).toBe(
      "Glacier fictif : 1973 1,0 km², 2023 0,8 km² (−20 %) ; front : −100 m mesurés de 1990 à 2023, dont −5 m la dernière année mesurée (2023)",
    );
  });

  it("un glacier sans série ne reçoit aucune phrase de front", () => {
    expect(describeGlacierLine(a1, false, {})).toBe("Glacier fictif : 1973 1,0 km², 2023 0,8 km² (−20 %)");
    expect(describeGlacierLine(a1)).toBe("Glacier fictif : 1973 1,0 km², 2023 0,8 km² (−20 %)");
  });

  it("un glacier redécoupé garde sa phrase de front", () => {
    const reshuffledMatch: MatchedGlacier = { id: "A", old: { id: "A", geometry: zoneA }, new: null };
    expect(describeGlacierLine(reshuffledMatch, true, { A: morteratschFront })).toBe(
      "A : contour redécoupé depuis 1973 (fusionné avec un voisin ou séparé de lui), surfaces non comparables : à vérifier ; front : −3 059 m mesurés de 1878 à 2024, dont −53 m la dernière année mesurée (2023-2024) (années sans mesure : total incomplet)",
    );
  });

  it("ignore une entrée de front mal formée au lieu de faire tomber la fiche", () => {
    const parsed = parseGlacierData(
      { features: [] },
      { features: [] },
      { OK: morteratschFront, MAL_FORME: { firstYear: "1990" } },
    );
    expect(parsed.fronts).toEqual({ OK: morteratschFront });
  });
});

describe("table de la page « Glaciers suisses »", () => {
  const outer = squareAt(46.0, 7.6, 1);
  const inner = squareAt(46.003, 7.604, 0.3); // entièrement dans `outer` : redécoupage détecté dans les deux sens
  const weakFront: GlacierFront = { ...morteratschFront, totalM: -100 };
  const strongFront: GlacierFront = { ...morteratschFront, totalM: -500 };
  const tinyFront: GlacierFront = { ...morteratschFront, totalM: -50 };

  const table: GlacierData = {
  inventory: SWISS_INVENTORY,
    old: [{ id: "A1", geometry: zoneB }, { id: "REDECOUPE", geometry: outer }],
    new: [
      { id: "A1", name: "Glacier fictif", areaKm2: 0.8, geometry: zoneB },
      { id: "VOISIN", name: "Voisin fictif", areaKm2: 0.09, geometry: inner },
      { id: "SANS_FRONT", name: "Sans série", areaKm2: 0.2, geometry: zoneC },
    ],
    fronts: { A1: weakFront, REDECOUPE: strongFront, VOISIN: strongFront, MISSING: tinyFront },
  };
  const rows = glacierTable(table);

  it("trie par recul total, le plus fort en premier", () => {
    expect(rows.map((row) => row.id)).toEqual(["REDECOUPE", "VOISIN", "A1", "MISSING"]);
  });
  it("exclut un glacier apparié sans série de fronts", () => {
    expect(rows.some((row) => row.id === "SANS_FRONT")).toBe(false);
  });
  it("donne un état comparable quand les deux contours existent sans redécoupage", () => {
    const row = rows.find((row) => row.id === "A1")!;
    expect(row.name).toBe("Glacier fictif");
    expect(row.surface).toEqual({ kind: "comparable", oldKm2: expect.closeTo(1, 1), newKm2: 0.8 });
  });
  it("donne un état redécoupé des deux côtés d'une fusion ou scission", () => {
    expect(rows.find((row) => row.id === "REDECOUPE")!.surface).toEqual({ kind: "reshuffled" });
    expect(rows.find((row) => row.id === "VOISIN")!.surface).toEqual({ kind: "reshuffled" });
  });
  it("donne un état sans contour pour un identifiant de front sans géométrie 1973 ni 2023", () => {
    const row = rows.find((row) => row.id === "MISSING")!;
    expect(row.name).toBe("MISSING");
    expect(row.surface).toEqual({ kind: "missing" });
  });
});

describe("glacierBounds", () => {
  const square = (lon: number, lat: number) => ({ type: "Polygon" as const, coordinates: [[[lon, lat], [lon + 0.01, lat], [lon + 0.01, lat + 0.02], [lon, lat]]] });

  it("réunit l’emprise de 1973 et de 2023, pour voir le recul en entier", () => {
    const data = { inventory: SWISS_INVENTORY, fronts: {}, old: [{ id: "A", geometry: square(7, 46) }], new: [{ id: "A", name: "A", areaKm2: 1, geometry: square(7.1, 46.1) }] };
    const corners = glacierBounds(data).A.flat().map((value) => value.toFixed(2));
    expect(corners).toEqual(["7.00", "46.00", "7.11", "46.12"]);
  });

  it("garde un glacier connu d’un seul inventaire, et rien pour un identifiant sans contour", () => {
    const data = { inventory: SWISS_INVENTORY, fronts: {}, old: [{ id: "B", geometry: square(8, 46) }], new: [] };
    expect(Object.keys(glacierBounds(data))).toEqual(["B"]);
  });
});
