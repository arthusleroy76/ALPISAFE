import { describe, expect, it } from "vitest";
import { TOLERANCE_M, buildFile, crossings, simplify, simplifyPolygon, utm30ToLonLat } from "../../../../scripts/lib/espaces-espagne.mjs";

/** Deux sommets de la réserve « Labiaga », rendus par IDENA dans les deux systèmes le 28/12/2026. */
const PAIRS: Array<{ projected: [number, number]; geographic: [number, number] }> = [
  { projected: [610979.67813536, 4791511.94067256], geographic: [-1.63246965, 43.26824884] },
  { projected: [610868.17600379, 4791508.03899049], geographic: [-1.63384402, 43.26823013] },
];

describe("reprojection EPSG:25830", () => {
  it("rend les points d’IDENA à moins d’un mètre", () => {
    for (const { projected, geographic } of PAIRS) {
      const [lon, lat] = utm30ToLonLat(projected);
      expect(lon).toBeCloseTo(geographic[0], 5);
      expect(lat).toBeCloseTo(geographic[1], 5);
    }
    expect(utm30ToLonLat([500000, 0])).toEqual([expect.closeTo(-3, 8), expect.closeTo(0, 8)]);
  });
});

describe("simplification", () => {
  const ring = [[0, 0], [50, 5], [100, 0], [100, 100], [50, 60], [0, 100], [0, 0]];

  it("retire les points à moins de la tolérance, garde les autres et ferme l’anneau", () => {
    expect(simplify(ring, 20)).toEqual([[0, 0], [100, 0], [100, 100], [50, 60], [0, 100], [0, 0]]);
  });

  it("garde tel quel un anneau qui n’aurait plus de surface", () => {
    const tiny = [[0, 0], [5, 0], [5, 5], [0, 5], [0, 0]];
    expect(simplify(tiny, 20)).toEqual(tiny);
  });
});

describe("croisements", () => {
  /** Une bosse de 15 m abrite la pointe d'un trou : à 20 m, la bosse disparaît et les deux bords se croisent. */
  const bump = [
    [[0, 0], [200, 0], [200, 100], [110, 100], [100, 115], [90, 100], [0, 100], [0, 0]],
    [[97, 70], [103, 70], [100, 105], [97, 70]],
  ];

  it("compte les croisements d’un anneau et entre anneaux", () => {
    expect(crossings([[[0, 0], [10, 10], [10, 0], [0, 10], [0, 0]]])).toBe(1);
    expect(crossings(bump)).toBe(0);
  });

  it("serre la tolérance quand la simplification croiserait deux bords", () => {
    expect(crossings(bump.map((ring) => simplify(ring, 20)))).toBeGreaterThan(0);
    const kept = simplifyPolygon(bump, 20);
    expect(crossings(kept)).toBe(0);
    expect(kept).toHaveLength(2);
  });
});

const square = (x: number, y: number) => ({
  type: "Polygon", coordinates: [[[x, y], [x + 1000, y], [x + 1000, y + 1000], [x, y + 1000], [x, y]]],
});
/** Autour d'Ordesa en EPSG:25830, et très au sud (Teruel). */
const ORDESA = [745000, 4726000] as const;
const TERUEL = [660000, 4470000] as const;
const feature = (code: string, name: string, designation: string, nuts: number, [x, y]: readonly [number, number]) => ({
  geometry: square(x, y), properties: { SITE_NAME: name, ODESIGNATE: designation, NUT2: nuts, SITE_CODE_: code },
});

describe("fichier préparé", () => {
  const features = [
    feature("ES1", "Ordesa y Monte Perdido", "Parque Nacional", 24, ORDESA),
    feature("ES1", "Ordesa y Monte Perdido", "Parque Nacional", 24, [750000, 4726000]),
    feature("ES2", "Larra", "Reserva Natural", 22, ORDESA),
    feature("ES3", "Espace PEIN", "Plan Especial de Protección (PEIN)", 51, ORDESA),
    feature("ES4", "Site Natura", "Espacio Protegido Red Natura 2000", 24, ORDESA),
    feature("ES5", "Parc du sud", "Parque Natural", 24, TERUEL),
    feature("ES6", "Parc de Galice", "Parque Natural", 11, ORDESA),
    feature("ES7", "Monument", "Monumento Natural", 51, ORDESA),
    feature("ES8", "L`Albera", "Paraje Natural de Interés Nacional", 51, ORDESA),
    feature("ES9", "Paysage", "Paisaje Protegido", 24, ORDESA),
  ];
  const reserves = [{ properties: { IDEPES: "ES2", URLDECLARA: "http://www.lexnavarra.navarra.es/detalle.asp?r=16263", BEGINLIFE: "08/05/2009" } }];
  const file = buildFile({ features, reserves, dataDate: "décembre 2025", prepared: "2026-12-28" });

  it("garde parcs, réserves et monuments des trois communautés dans l’emprise, une ligne par espace", () => {
    expect(file.zones.map((zone: { name: string }) => zone.name)).toEqual(["L’Albera", "Larra", "Monument", "Ordesa y Monte Perdido"]);
    const ordesa = file.zones[3];
    expect(ordesa).toMatchObject({ id: "ES1-parque-nacional", designation: "Parque Nacional", community: "Aragón" });
    expect(ordesa.geometry.coordinates).toHaveLength(2);
    expect(file).toMatchObject({ dataDate: "décembre 2025", prepared: "2026-12-28", tolerance: TOLERANCE_M });
  });

  it("reprojette et ajoute le texte de déclaration de Navarre à la même ligne, en https", () => {
    const larra = file.zones[1];
    const [lon, lat] = larra.geometry.coordinates[0][0][0];
    expect(lon).toBeGreaterThan(-0.2);
    expect(lon).toBeLessThan(0.2);
    expect(lat).toBeGreaterThan(42.5);
    expect(lat).toBeLessThan(42.8);
    expect(larra.declared).toEqual({ url: "https://www.lexnavarra.navarra.es/detalle.asp?r=16263", date: "2009-05-08" });
    expect(file.zones[3].declared).toBeUndefined();
  });

  it("garde les trous et tous les morceaux d’un espace en plusieurs parties", () => {
    const outer = square(...ORDESA).coordinates[0];
    const hole = [[745300, 4726300], [745300, 4726700], [745700, 4726700], [745700, 4726300], [745300, 4726300]];
    const built = buildFile({
      features: [{ ...feature("ES1", "Troué", "Parque Natural", 24, ORDESA), geometry: { type: "MultiPolygon", coordinates: [[outer, hole], square(750000, 4726000).coordinates] } }],
      reserves: [], dataDate: "décembre 2025", prepared: "2026-12-28",
    });
    expect(built.zones[0].geometry.coordinates.map((polygon: unknown[]) => polygon.length)).toEqual([2, 1]);
  });

  it("garde à l’ouest jusqu’à la limite de la Navarre, et rien entièrement au sud du 42e parallèle", () => {
    const built = buildFile({
      features: [feature("ES1", "Ouest", "Reserva Natural", 22, [550000, 4740000]), feature("ES2", "Juste au sud", "Monumento Natural", 22, [610000, 4643000])],
      reserves: [], dataDate: "décembre 2025", prepared: "2026-12-28",
    });
    expect(built.zones.map((zone: { name: string }) => zone.name)).toEqual(["Ouest"]);
  });
});
