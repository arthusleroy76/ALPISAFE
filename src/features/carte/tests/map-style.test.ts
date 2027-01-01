import { featureFilter, validateStyleMin } from "@maplibre/maplibre-gl-style-spec";
import { describe, expect, it } from "vitest";
import { directions, getDirection } from "@/ui/styles/directions";
import type { TrackSegment } from "@/shared/gpx/types";
import { SLOPES_MIN_ZOOM } from "@/features/carte/logique/slopes";
import { COMPUTED_SLOPES_MIN_ZOOM } from "@/features/carte/relief/slope";
import { ASPECT_MIN_ZOOM } from "@/features/carte/relief/aspect";
import { LAYER_GROUPS } from "@/features/carte/style/layers";
import { buildStyle, DEFAULT_LAYERS, type StyleInput } from "@/features/carte/style/style";
import { createProviders } from "@/shared/providers";

const segments: TrackSegment[] = [
  { source: "track", name: null, points: [{ lat: 45, lon: 6, ele: 1, time: null }, { lat: 45.01, lon: 6.01, ele: 2, time: null }] },
  { source: "route", name: null, points: [{ lat: 45.2, lon: 6.2, ele: null, time: null }, { lat: 45.21, lon: 6.21, ele: null, time: null }] },
];

const input = (over: Partial<StyleInput> = {}): StyleInput => ({
  palette: getDirection("releve").light,
  providers: createProviders({}),
  basemap: "topo-alpes",
  terrain: false,
  layers: DEFAULT_LAYERS,
  contourTiles: "contours://{z}/{x}/{y}",
  demTiles: "dem://{z}/{x}/{y}",
  segments: [],
  waypoints: [],
  variant: [],
  preview: [],
  ...over,
});

type Layer = ReturnType<typeof buildStyle>["layers"][number];
const meta = (l: Layer) => (l.metadata ?? {}) as { basemap?: string; group?: string };
const visible = (l: Layer) => (l.layout as { visibility?: string } | undefined)?.visibility !== "none";
const layer = (style: ReturnType<typeof buildStyle>, id: string) => style.layers.find((l) => l.id === id)!;

/** La largeur d'un trait à un zoom, lue entre les paliers du style. */
const widthOf = (style: ReturnType<typeof buildStyle>) => (id: string, zoom: number) => {
  const stops = ((layer(style, id).paint as Record<string, unknown>)["line-width"] as unknown[]).slice(3) as number[];
  for (let i = 0; i + 2 < stops.length; i += 2) {
    const [z0, w0, z1, w1] = stops.slice(i, i + 4);
    if (zoom <= z1) return w0 + ((w1 - w0) * (Math.max(zoom, z0) - z0)) / (z1 - z0);
  }
  return stops[stops.length - 1];
};

describe("buildStyle", () => {
  it.each([
    ["Topo Alpes en 2D", input()],
    ["Topo Alpes en 3D avec une trace", input({ terrain: true, segments })],
    ["IGN en 3D", input({ basemap: "ign", terrain: true, segments })],
    ["sans relief", input({ demTiles: null, contourTiles: null, terrain: true })],
    ["thème sombre d'une autre direction", input({ palette: getDirection("cairn").dark })],
  ])("produit un style valide : %s", (_name, value) => {
    expect(validateStyleMin(buildStyle(value)).map((e) => e.message)).toEqual([]);
  });

  it("ne prend jamais le rouge du fil de l'accueil, ni sur la carte ni sur les traces", () => {
    for (const direction of directions) {
      for (const palette of [direction.light, direction.dark]) {
        for (const basemap of ["topo-alpes", "ign"] as const) {
          const style = JSON.stringify(buildStyle(input({ palette, basemap, terrain: true, segments })));
          expect(style.toLowerCase()).not.toContain(palette.thread.toLowerCase());
        }
      }
    }
  });

  it("n'affiche que le fond IGN quand il est actif", () => {
    const style = buildStyle(input({ basemap: "ign" }));
    expect(visible(layer(style, "ign"))).toBe(true);
    expect(style.layers.filter((l) => meta(l).basemap === "topo-alpes" && visible(l))).toEqual([]);
  });

  it("masque l'IGN et respecte les couches choisies sur Topo Alpes", () => {
    const style = buildStyle(input({ layers: { ...DEFAULT_LAYERS, peaks: false } }));
    expect(visible(layer(style, "ign"))).toBe(false);
    expect(style.layers.filter((l) => meta(l).group === "peaks").every((l) => !visible(l))).toBe(true);
    expect(style.layers.filter((l) => meta(l).group === "paths").every(visible)).toBe(true);
  });

  it("drape la carte sur un relief réel, sans exagération, seulement en 3D", () => {
    expect(buildStyle(input({ terrain: true })).terrain).toEqual({ source: "terrain-dem", exaggeration: 1 });
    expect(buildStyle(input({ terrain: false })).terrain).toBeUndefined();
  });

  it("retire relief, ombrage et courbes quand le modèle de terrain n'est pas configuré", () => {
    const style = buildStyle(input({ demTiles: null, contourTiles: null, terrain: true }));
    expect(style.terrain).toBeUndefined();
    expect(Object.keys(style.sources)).not.toContain("terrain-dem");
    expect(style.layers.map((l) => l.id)).not.toContain("hillshade");
    expect(style.layers.map((l) => l.id).filter((id) => id.startsWith("contour"))).toEqual([]);
  });

  it("dessine un trait par segment, sans raccorder les coupures", () => {
    const data = (buildStyle(input({ segments })).sources["gpx-track"] as { data: GeoJSON.FeatureCollection }).data;
    expect(data.features).toHaveLength(2);
    expect(data.features.map((f) => f.properties?.source)).toEqual(["track", "route"]);
    expect((data.features[0].geometry as GeoJSON.LineString).coordinates).toEqual([[6, 45], [6.01, 45.01]]);
  });

  it("marque le départ, l'arrivée et les points de passage", () => {
    const style = buildStyle(input({ segments, waypoints: [{ lat: 45.1, lon: 6.1, ele: null, name: "Col" }] }));
    const data = (style.sources["gpx-marks"] as { data: GeoJSON.FeatureCollection }).data;
    expect(data.features.map((f) => [f.properties?.kind, f.properties?.label])).toEqual([["start", "D"], ["end", "A"], ["waypoint", "Col"]]);
  });

  it("n'affiche qu'un repère quand la boucle revient à son départ", () => {
    const loop: TrackSegment[] = [{ source: "track", name: null, points: [{ lat: 45, lon: 6, ele: null, time: null }, { lat: 45.01, lon: 6.01, ele: null, time: null }, { lat: 45.00005, lon: 6, ele: null, time: null }] }];
    const data = (buildStyle(input({ segments: loop })).sources["gpx-marks"] as { data: GeoJSON.FeatureCollection }).data;
    expect(data.features.map((f) => [f.properties?.kind, f.properties?.label])).toEqual([["start", "DA"]]);
  });

  it("garde la trace au-dessus des fonds et déclare les attributions", () => {
    const style = buildStyle(input({ basemap: "ign", segments }));
    const ids = style.layers.map((l) => l.id);
    expect(ids.indexOf("gpx-line")).toBeGreaterThan(ids.indexOf("ign"));
    expect((style.sources.ign as { attribution?: string }).attribution).toContain("IGN");
    expect((style.sources["terrain-dem"] as { attribution?: string }).attribution).toContain("Mapterhorn");
  });

  it("dessine la variante en trait mixte, sous la trace principale, sans nouvelle couleur de difficulté", () => {
    const style = buildStyle(input({ segments, variant: segments.slice(0, 1) }));
    const data = (style.sources["gpx-variant"] as { data: GeoJSON.FeatureCollection }).data;
    expect(data.features).toHaveLength(1);
    const ids = style.layers.map((l) => l.id);
    expect(ids.indexOf("gpx-variant-line")).toBeLessThan(ids.indexOf("gpx-casing"));
    expect(ids.indexOf("gpx-variant-line")).toBeGreaterThan(ids.indexOf("ign"));
    const paint = layer(style, "gpx-variant-line").paint as { "line-dasharray": number[]; "line-color": string };
    expect(paint["line-dasharray"]).toHaveLength(4);
    expect(paint["line-color"]).toBe(getDirection("releve").light.map.ink);
    expect(validateStyleMin(style).map((e) => e.message)).toEqual([]);
  });

  it("montre l'aperçu d'un itinéraire en ligne en pointillés neutres, sous la variante", () => {
    const palette = getDirection("releve").light;
    const style = buildStyle(input({ segments, variant: segments.slice(0, 1), preview: segments.slice(0, 1) }));
    const data = (style.sources["route-preview"] as { data: GeoJSON.FeatureCollection }).data;
    expect(data.features).toHaveLength(1);
    const ids = style.layers.map((l) => l.id);
    expect(ids).toContain("route-preview-casing");
    expect(ids.indexOf("route-preview-casing")).toBeLessThan(ids.indexOf("route-preview-line"));
    expect(ids.indexOf("route-preview-line")).toBeLessThan(ids.indexOf("gpx-variant-casing"));
    const paint = layer(style, "route-preview-line").paint as { "line-dasharray": number[]; "line-color": string };
    expect(paint["line-dasharray"]).toEqual([2, 2]);
    // Ni la couleur de la trace, ni celle de la variante : un gris de la palette, qui ne vaut aucun verdict.
    expect(paint["line-color"]).toBe(palette.map.inkMuted);
    expect(paint["line-color"]).not.toBe(palette.trace);
    expect(validateStyleMin(style).map((e) => e.message)).toEqual([]);
  });

  it("portions citées par le bulletin : bande franche, à l'encre du thème, qui ne couvre ni la trace ni la variante", () => {
    for (const palette of [getDirection("releve").light, getDirection("releve").dark]) {
      const style = buildStyle(input({ palette, segments, bulletinMatch: [[[6, 45], [6.001, 45.001]]] }));
      const at = widthOf(style);
      // Au moins 3 px de bande de chaque côté du liseré de la trace, à tous les zooms.
      for (const zoom of [8, 11, 14, 17]) expect(at("bulletin-match-halo", zoom) - at("gpx-casing", zoom)).toBeGreaterThanOrEqual(6);
      const paint = layer(style, "bulletin-match-halo").paint as Record<string, unknown>;
      expect(paint["line-color"]).toBe(palette.map.ink);
      expect(paint["line-opacity"] ?? 1).toBeGreaterThanOrEqual(0.85);
      // Un filet à la couleur du liseré la détache du relief, dans les deux thèmes.
      expect((layer(style, "bulletin-match-edge").paint as Record<string, unknown>)["line-color"]).toBe(palette.traceCasing);
      for (const zoom of [8, 14, 17]) expect(at("bulletin-match-edge", zoom)).toBeGreaterThanOrEqual(at("bulletin-match-halo", zoom) + 3);
      const ids = style.layers.map((l) => l.id);
      expect(ids.indexOf("bulletin-match-edge")).toBeLessThan(ids.indexOf("bulletin-match-halo"));
      expect(ids.indexOf("bulletin-match-halo")).toBeLessThan(ids.indexOf("gpx-variant-casing"));
      expect(ids.indexOf("bulletin-match-halo")).toBeGreaterThan(ids.indexOf("ign"));
    }
  });

  it("trace lisible : trait épais au zoom de rando, flèches de sens qui ne se retournent pas", () => {
    const style = buildStyle(input({ segments }));
    const at = widthOf(style);
    expect(at("gpx-line", 14)).toBeGreaterThanOrEqual(5);
    expect(at("gpx-casing", 14) - at("gpx-line", 14)).toBeGreaterThanOrEqual(3);
    expect(at("route-preview-line", 14)).toBeGreaterThanOrEqual(4);
    const ids = style.layers.map((l) => l.id);
    expect(ids.indexOf("gpx-arrow")).toBeGreaterThan(ids.indexOf("gpx-line"));
    expect(ids.indexOf("gpx-arrow")).toBeLessThan(ids.indexOf("gpx-mark"));
    const arrow = layer(style, "gpx-arrow");
    expect(arrow.type).toBe("symbol");
    const layout = arrow.layout as Record<string, unknown>;
    expect(layout["symbol-placement"]).toBe("line");
    // Une image dessinée par AlpiSafe, centrée sur la ligne et tournée avec elle (un caractère se décale et se retourne).
    expect(layout["icon-image"]).toBe("trace-arrow");
    expect(layout["icon-rotation-alignment"]).toBe("map");
    expect(layout["text-field"]).toBeUndefined();
    expect(validateStyleMin(style).map((e) => e.message)).toEqual([]);
  });

  it("sans aperçu, la source de l'aperçu est vide", () => {
    const data = (buildStyle(input({ segments })).sources["route-preview"] as { data: GeoJSON.FeatureCollection }).data;
    expect(data).toEqual({ type: "FeatureCollection", features: [] });
  });
});

// Classes relevées dans les tuiles OpenFreeMap (jeu du 22/11/2026) sur sept secteurs alpins.
describe("couches tirées des tuiles : eau, abris, crêtes, transports", () => {
  const all = Object.fromEntries(LAYER_GROUPS.map((g) => [g.id, true])) as typeof DEFAULT_LAYERS;
  const style = buildStyle(input({ layers: all }));
  type Spec = { "source-layer"?: string; minzoom?: number; filter?: Parameters<typeof featureFilter>[0] };
  const spec = (id: string) => layer(style, id) as unknown as Spec;
  const keeps = (id: string, properties: Record<string, string>) =>
    featureFilter(spec(id).filter!, id).filter({ zoom: 14 }, { properties, type: 1 });

  it.each([
    ["water-point", "water-points", "poi", 14, { class: "drinking_water", subclass: "drinking_water" }, { class: "park", subclass: "bbq" }],
    ["shelter", "shelters", "poi", 14, { class: "shelter", subclass: "shelter" }, { class: "lodging", subclass: "alpine_hut" }],
    ["ridge-line", "ridges", "mountain_peak", 13, { class: "arete" }, { class: "cliff" }],
    ["ridge-name", "ridges", "mountain_peak", 13, { class: "ridge" }, { class: "peak" }],
    ["station", "transit", "poi", 12, { class: "railway", subclass: "halt" }, { class: "aerialway", subclass: "station" }],
    ["bus-stop", "transit", "poi", 14, { class: "bus", subclass: "bus_stop" }, { class: "parking", subclass: "parking" }],
    ["lift-station", "lifts", "poi", 14, { class: "aerialway", subclass: "station" }, { class: "railway", subclass: "station" }],
  ] as const)("%s : couche du groupe %s, lue dans %s dès le zoom %i", (id, group, sourceLayer, minzoom, wanted, other) => {
    expect(meta(layer(style, id)).group).toBe(group);
    expect(spec(id)["source-layer"]).toBe(sourceLayer);
    expect(spec(id).minzoom).toBe(minzoom);
    expect(keeps(id, wanted)).toBe(true);
    expect(keeps(id, other)).toBe(false);
  });

  it("reste éteinte tant qu'on ne la demande pas, et le style reste valide", () => {
    const fresh = buildStyle(input());
    for (const id of ["water-point", "shelter", "ridge-line", "ridge-name", "station", "bus-stop"]) expect(visible(layer(fresh, id))).toBe(false);
    expect(visible(layer(fresh, "lift-station"))).toBe(true);
    expect(validateStyleMin(style).map((e) => e.message)).toEqual([]);
  });

  it("dit à partir de quel zoom chaque nouvelle couche apparaît", () => {
    const zoom = Object.fromEntries(LAYER_GROUPS.map((g) => [g.id, "from" in g ? g.from : undefined]));
    expect(zoom).toMatchObject({ "water-points": 14, shelters: 14, ridges: 13, transit: 12 });
  });
});

describe("carte des pentes de l'IGN, par-dessus le fond", () => {
  const on = { ...DEFAULT_LAYERS, slopes: true };
  type Raster = { tiles: string[]; tileSize: number; maxzoom: number; bounds: number[]; attribution: string };

  it("n'existe pas tant qu'on ne la demande pas : aucune image n'est chargée", () => {
    const style = buildStyle(input());
    expect(style.sources.slopes).toBeUndefined();
    expect(style.layers.map((l) => l.id)).not.toContain("slopes");
  });

  it("disparaît quand l'installation la coupe, même si le choix était mémorisé", () => {
    const style = buildStyle(input({ layers: on, providers: createProviders({ NEXT_PUBLIC_IGN_SLOPES_ENABLED: "false" }) }));
    expect(style.sources.slopes).toBeUndefined();
    expect(style.layers.map((l) => l.id)).not.toContain("slopes");
  });

  it.each(["topo-alpes", "ign"] as const)("se superpose au fond %s, en transparence, à partir du zoom lisible", (basemap) => {
    const style = buildStyle(input({ basemap, layers: on, segments, terrain: true }));
    const source = style.sources.slopes as Raster;
    expect(source.tiles).toEqual([createProviders({}).slopes.tiles]);
    expect([source.tileSize, source.maxzoom]).toEqual([256, 16]);
    expect(source.bounds).toEqual(createProviders({}).slopes.bounds);
    expect(source.attribution).toContain("Pentes : ");
    const slopes = layer(style, "slopes") as unknown as { minzoom: number; paint: { "raster-opacity": number } };
    expect(visible(layer(style, "slopes"))).toBe(true);
    expect(slopes.minzoom).toBe(SLOPES_MIN_ZOOM);
    expect(slopes.paint["raster-opacity"]).toBeGreaterThanOrEqual(0.4);
    expect(slopes.paint["raster-opacity"]).toBeLessThanOrEqual(0.7);
    expect(validateStyleMin(style).map((e) => e.message)).toEqual([]);
  });

  it("couvre les fonds et le relief ombré, mais laisse chemins, noms et traces au-dessus", () => {
    const ids = buildStyle(input({ layers: on, segments })).layers.map((l) => l.id);
    const at = (id: string) => {
      expect(ids, id).toContain(id);
      return ids.indexOf(id);
    };
    for (const under of ["ign", "landcover-glacier", "hillshade", "contour-line"]) expect(at(under), under).toBeLessThan(at("slopes"));
    for (const over of ["ridge-line", "road", "path", "peak", "hut", "gpx-variant-line", "gpx-line", "gpx-cursor-dot"]) expect(at(over), over).toBeGreaterThan(at("slopes"));
  });

  it("ne dépend d'aucun groupe du fond Topo Alpes", () => {
    const style = buildStyle(input({ layers: on }));
    expect(meta(layer(style, "slopes")).basemap).toBeUndefined();
  });
});

describe("orientation des versants, calculée sur le relief", () => {
  const on = { ...DEFAULT_LAYERS, aspects: true };
  type Raster = { tiles: string[]; tileSize: number; maxzoom: number };

  it("n'existe pas tant qu'on ne la demande pas", () => {
    const style = buildStyle(input({ terrain: true }));
    expect(style.sources.aspects).toBeUndefined();
    expect(style.layers.map((l) => l.id)).not.toContain("aspects");
  });

  it("absente sans relief branché, même si le choix était mémorisé", () => {
    const style = buildStyle(input({ layers: on, providers: createProviders({ NEXT_PUBLIC_TERRAIN_TILES: "off" }) }));
    expect(style.sources.aspects).toBeUndefined();
  });

  it.each(["topo-alpes", "ign"] as const)("se superpose au fond %s, calculée par le protocole aspect, à partir du zoom 11", (basemap) => {
    const style = buildStyle(input({ basemap, layers: on, segments, terrain: true }));
    const source = style.sources.aspects as Raster;
    const terrain = createProviders({}).terrain;
    expect(source.tiles).toEqual(["aspect://{z}/{x}/{y}"]);
    expect([source.tileSize, source.maxzoom]).toEqual([terrain.tileSize, terrain.maxzoom]);
    const aspects = layer(style, "aspects") as unknown as { minzoom: number; paint: { "raster-opacity": number } };
    expect(aspects.minzoom).toBe(ASPECT_MIN_ZOOM);
    expect(aspects.paint["raster-opacity"]).toBeLessThanOrEqual(0.7);
    // Sous les chemins, les noms et les traces.
    const ids = style.layers.map((l) => l.id);
    expect(ids.indexOf("aspects")).toBeLessThan(ids.indexOf("gpx-line"));
    expect(validateStyleMin(style).map((e) => e.message)).toEqual([]);
  });
});

describe("pentes calculées sur le relief, pour tout l'arc alpin", () => {
  const on = { ...DEFAULT_LAYERS, computedSlopes: true };
  type Raster = { tiles: string[]; tileSize: number; maxzoom: number };

  it("n'existe pas tant qu'on ne la demande pas, ni sans relief branché", () => {
    expect(buildStyle(input({ terrain: true })).sources["slopes-computed"]).toBeUndefined();
    expect(buildStyle(input({ layers: on, providers: createProviders({ NEXT_PUBLIC_TERRAIN_TILES: "off" }) })).sources["slopes-computed"]).toBeUndefined();
  });

  it("calculée par le protocole slope, à partir du zoom 12, sous la carte de l'IGN quand les deux sont allumées", () => {
    const style = buildStyle(input({ layers: { ...on, slopes: true }, segments }));
    const source = style.sources["slopes-computed"] as Raster;
    expect(source.tiles).toEqual(["slope://{z}/{x}/{y}"]);
    const computed = layer(style, "slopes-computed") as unknown as { minzoom: number; paint: { "raster-opacity": number } };
    expect(computed.minzoom).toBe(COMPUTED_SLOPES_MIN_ZOOM);
    expect(computed.paint["raster-opacity"]).toBeLessThanOrEqual(0.7);
    const ids = style.layers.map((l) => l.id);
    expect(ids.indexOf("slopes-computed")).toBeLessThan(ids.indexOf("slopes"));
    expect(ids.indexOf("slopes-computed")).toBeLessThan(ids.indexOf("gpx-line"));
    expect(validateStyleMin(style).map((e) => e.message)).toEqual([]);
  });
});

describe("contours des glaciers de Suisse (GLAMOS)", () => {
  it("n'existent pas tant qu'on ne les demande pas", () => {
    const style = buildStyle(input());
    expect(style.sources["glacier-outlines-1973"]).toBeUndefined();
    expect(style.sources["glacier-outlines-2023"]).toBeUndefined();
    expect(style.layers.map((l) => l.id)).not.toEqual(expect.arrayContaining([
      "glacier-outlines-1973-fill", "glacier-outlines-1973-line", "glacier-outlines-2023-fill", "glacier-outlines-2023-line",
    ]));
  });

  it("1973 seul : source et couches de 1973 seulement", () => {
    const style = buildStyle(input({ layers: { ...DEFAULT_LAYERS, glacierOutlines1973: true } }));
    expect(style.sources["glacier-outlines-1973"]).toEqual({ type: "geojson", data: "/data/climat/suisse-1973.geojson" });
    expect(style.sources["glacier-outlines-2023"]).toBeUndefined();
    expect(layer(style, "glacier-outlines-1973-line").paint).toMatchObject({ "line-color": "#40c057", "line-dasharray": [3, 2] });
    expect(style.layers.map((l) => l.id)).not.toContain("glacier-outlines-2023-line");
    expect(validateStyleMin(style).map((e) => e.message)).toEqual([]);
  });

  it("2023 au-dessus de 1973 quand les deux sont cochés, couleurs distinctes", () => {
    const style = buildStyle(input({ layers: { ...DEFAULT_LAYERS, glacierOutlines1973: true, glacierOutlines2023: true } }));
    expect(style.sources["glacier-outlines-2023"]).toEqual({ type: "geojson", data: "/data/climat/suisse-2023.geojson" });
    expect(layer(style, "glacier-outlines-2023-line").paint).toMatchObject({ "line-color": "#22b8cf" });
    const ids = style.layers.map((l) => l.id);
    expect(ids.indexOf("glacier-outlines-1973-line")).toBeLessThan(ids.indexOf("glacier-outlines-2023-line"));
    expect(validateStyleMin(style).map((e) => e.message)).toEqual([]);
  });
});

describe("pistes de ski trouvées à la demande", () => {
  const pistes: Array<Array<[number, number]>> = [[[6.41, 45.06], [6.412, 45.061]]];

  it("rien tant qu'aucune recherche n'a été faite", () => {
    const style = buildStyle(input());
    expect((style.sources["ski-pistes"] as { data: { features: unknown[] } }).data.features).toEqual([]);
  });

  it("des lignes d'un seul ton, sous les traces : aucune couleur de difficulté", () => {
    const style = buildStyle(input({ pistes, segments }));
    const data = (style.sources["ski-pistes"] as { data: { features: Array<{ geometry: { coordinates: unknown } }> } }).data;
    expect(data.features.map((f) => f.geometry.coordinates)).toEqual(pistes);
    const piste = layer(style, "ski-pistes") as unknown as { paint: Record<string, unknown> };
    expect(typeof piste.paint["line-color"]).toBe("string");
    const ids = style.layers.map((l) => l.id);
    expect(ids.indexOf("ski-pistes")).toBeLessThan(ids.indexOf("gpx-line"));
    expect(validateStyleMin(style).map((e) => e.message)).toEqual([]);
  });
});

describe("couche météo : place dans la pile", () => {
  const weatherLayer = { id: "clouds", tiles: "https://exemple.test/{bbox-epsg-3857}", tileSize: 512, opacity: 0.6, attribution: "x" };
  const outlines = { ...DEFAULT_LAYERS, glacierOutlines1973: true, glacierOutlines2023: true };
  const order = (style: ReturnType<typeof buildStyle>) => style.layers.map((l) => l.id);

  it.each([
    ["2D", input({ weatherLayer, layers: outlines })],
    ["3D", input({ weatherLayer, layers: outlines, terrain: true, segments })],
  ])("en %s : au-dessus de l'eau, sous le trait de rive, les cours d'eau, les routes, les noms et les traces", (_name, styleInput) => {
    const ids = order(buildStyle(styleInput));
    const at = (id: string) => ids.indexOf(id);
    expect(at("weather")).toBeGreaterThan(at("water"));
    expect(at("water")).toBeGreaterThan(at("landcover-glacier"));
    for (const above of ["water-line", "waterway", "building", "road", "path", "boundary", "water-name", "peak", "place-city"]) {
      expect(at(above), above).toBeGreaterThan(at("weather"));
    }
    expect(at("route-preview-casing")).toBeGreaterThan(at("weather"));
  });

  it("garde les contours de glaciers et les pistes au-dessus de la météo", () => {
    const ids = order(buildStyle(input({ weatherLayer, layers: outlines })));
    for (const above of ["glacier-outlines-1973-fill", "glacier-outlines-2023-line", "ski-pistes"]) {
      expect(ids.indexOf(above), above).toBeGreaterThan(ids.indexOf("weather"));
    }
  });

  it("applique l'opacité demandée à la couche, et aucune opacité si elle n'en demande pas", () => {
    expect(layer(buildStyle(input({ weatherLayer })), "weather").paint).toMatchObject({ "raster-opacity": 0.6, "raster-fade-duration": 0 });
    const plain = layer(buildStyle(input({ weatherLayer: { ...weatherLayer, opacity: undefined } })), "weather");
    expect(plain.paint).not.toHaveProperty("raster-opacity");
  });

  it("repeint la couche à l'écran quand elle le demande, sans toucher à son opacité", () => {
    const paint = { "raster-hue-rotate": 200 };
    expect(layer(buildStyle(input({ weatherLayer: { ...weatherLayer, paint } })), "weather").paint).toMatchObject({ ...paint, "raster-opacity": 0.6 });
  });

  it("ne met aucune couche météo sans demande", () => {
    expect(order(buildStyle(input()))).not.toContain("weather");
  });
});

describe("catalogue Refuges & Abris sur la carte", () => {
  const ids = (over: Partial<StyleInput>) => buildStyle(input(over)).layers.map((l) => l.id).filter((id) => id.startsWith("structures"));

  it("sans demande, ni source ni couche", () => {
    expect(ids({})).toEqual([]);
    expect(buildStyle(input()).sources.structures).toBeUndefined();
  });

  it.each(["light", "dark"] as const)("source groupée et vide, groupes et formes par catégorie en gris (%s)", (theme) => {
    const palette = getDirection("releve")[theme];
    const style = buildStyle(input({ structures: true, palette }));
    expect(style.sources.structures).toMatchObject({ type: "geojson", cluster: true, data: { type: "FeatureCollection", features: [] } });
    expect(ids({ structures: true, palette })).toEqual(["structures-group", "structures-count", "structures-point"]);
    const point = JSON.stringify(layer(style, "structures-point"));
    expect(point).toContain("category");
    expect(point).toContain(palette.map.ink);
        expect(validateStyleMin(style)).toEqual([]);
  });

  it("un groupe affiche son nombre entier, à la française", () => {
    const count = layer(buildStyle(input({ structures: true })), "structures-count");
    expect(count).toMatchObject({ layout: { "text-field": ["number-format", ["get", "point_count"], { locale: "fr-FR" }] } });
  });
});
