import { describe, expect, it } from "vitest";
import { TOLERANCE_M, buildFile, simplify, utm30ToLonLat } from "../../../../scripts/lib/espaces-espagne.mjs";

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
  ];
  const reserves = [{ properties: { IDEPES: "ES2", URLDECLARA: "http://www.lexnavarra.navarra.es/detalle.asp?r=16263", BEGINLIFE: "08/05/2009" } }];
  const file = buildFile({ features, reserves, dataDate: "décembre 2025", prepared: "2026-12-28" });

  it("garde parcs, réserves et monuments des trois communautés dans l’emprise, une ligne par espace", () => {
    expect(file.zones.map((zone: { name: string }) => zone.name)).toEqual(["Larra", "Monument", "Ordesa y Monte Perdido"]);
    const ordesa = file.zones[2];
    expect(ordesa).toMatchObject({ id: "ES1-parque-nacional", designation: "Parque Nacional", community: "Aragón" });
    expect(ordesa.geometry.coordinates).toHaveLength(2);
    expect(file).toMatchObject({ dataDate: "décembre 2025", prepared: "2026-12-28", tolerance: TOLERANCE_M });
  });

  it("reprojette et ajoute le texte de déclaration de Navarre à la même ligne, en https", () => {
    const [larra] = file.zones;
    const [lon, lat] = larra.geometry.coordinates[0][0][0];
    expect(lon).toBeGreaterThan(-0.2);
    expect(lon).toBeLessThan(0.2);
    expect(lat).toBeGreaterThan(42.5);
    expect(lat).toBeLessThan(42.8);
    expect(larra.declared).toEqual({ url: "https://www.lexnavarra.navarra.es/detalle.asp?r=16263", date: "2009-05-08" });
    expect(file.zones[2].declared).toBeUndefined();
  });
});
