import { ARROW_ID } from "./arrow";
import type { ExpressionSpecification, FilterSpecification, LayerSpecification, SourceSpecification, StyleSpecification } from "maplibre-gl";
import type { Palette } from "@/ui/styles/tokens";
import type { ActiveBasemap } from "@/features/carte/logique/basemap";
import { RELIEF_MIN_ZOOM, SWISS_ROUTES_MIN_ZOOM, TRACES_MIN_ZOOM } from "@/features/carte/logique/ign-layers";
import { SLOPES_MIN_ZOOM } from "@/features/carte/logique/slopes";
import { ASPECT_MIN_ZOOM } from "@/features/carte/relief/aspect";
import { COMPUTED_SLOPES_MIN_ZOOM } from "@/features/carte/relief/slope";
import type { TrackSegment, Waypoint } from "@/shared/gpx/types";
import type { Providers } from "@/shared/providers";
import { cursorData, draftData, emptyCollection, trackLines, trackMarks } from "./gpx-data";
import { DEFAULT_LAYERS, type LayerGroupId, type LayerVisibility } from "./layers";

export { DEFAULT_LAYERS };

/** Tuiles d'orientation, calculées par le protocole enregistré dans `map/terrain-protocols.ts`. */
export const ASPECT_TILES = "aspect://{z}/{x}/{y}";
export const COMPUTED_SLOPES_TILES = "slope://{z}/{x}/{y}";

export type StyleInput = {
  palette: Palette;
  providers: Providers;
  /** Fond réellement affiché (après repli éventuel). */
  basemap: ActiveBasemap;
  terrain: boolean;
  layers: LayerVisibility;
  /** Modèle d'URL des courbes calculées dans le navigateur, ou `null` sans modèle de terrain. */
  contourTiles: string | null;
  demTiles: string | null;
  segments: TrackSegment[];
  waypoints: Waypoint[];
  /** Seconde trace comparée à la principale. */
  variant: TrackSegment[];
  /** Tracé d'un itinéraire en ligne montré en aperçu, à part de la trace ouverte. */
  preview: TrackSegment[];
  /** Points du tracé à la main en cours de saisie. */
  draft?: Array<{ lat: number; lon: number }>;
  /** Pistes de ski alpin trouvées à la demande (OpenStreetMap), [longitude, latitude]. */
  pistes?: Array<Array<[number, number]>>;
  /** Portions de la trace dont l'orientation et l'altitude sont citées par le bulletin (croisement à la demande), [longitude, latitude]. */
  bulletinMatch?: Array<Array<[number, number]>>;
  /** Couche météo animée choisie, ou `null` sans couche choisie. `id` ne sert qu'à repérer un changement de couche. */
  weatherLayer?: { id: string; tiles: string; tileSize: number; maxzoom?: number; opacity?: number; paint?: Record<string, number>; attribution: string } | null;
  /** Source groupée du catalogue Refuges & Abris, vide ici : la carte y pose les points. */
  structures?: boolean;
  /** Trace du suivi GPS en cours (onglet Trace) : ses segments, coupures comprises, et la dernière position acceptée. */
  live?: { segments: TrackSegment[]; position: { lon: number; lat: number } | null };
  /** Langue des noms, des nombres et des mots écrits sur la carte ; français sans elle. */
  names?: { language: string; tag: string; spots: SpotWords };
};

export type SpotWords = { bus: string; station: string; liftStation: string; shelter: string; water: string };

const FRENCH_NAMES: NonNullable<StyleInput["names"]> = {
  language: "fr", tag: "fr-FR", spots: { bus: "Bus", station: "Gare", liftStation: "Station", shelter: "Abri", water: "Eau" },
};

const REGULAR = ["Noto Sans Regular"];
const BOLD = ["Noto Sans Bold"];
const ITALIC = ["Noto Sans Italic"];
const classIn = (...values: string[]): FilterSpecification => ["match", ["get", "class"], values, true, false];
const width = (stops: Array<[number, number]>): ExpressionSpecification =>
  ["interpolate", ["linear"], ["zoom"], ...stops.flat()] as ExpressionSpecification;

/** Style complet de la carte, calculé à partir de l'état : MapLibre n'applique ensuite que les différences. */
export function buildStyle(input: StyleInput): StyleSpecification {
  const { palette, providers, basemap, layers: on, demTiles, contourTiles } = input;
  const { language, tag, spots } = input.names ?? FRENCH_NAMES;
  const NAME: ExpressionSpecification = ["coalesce", ["get", `name:${language}`], ["get", "name:latin"], ["get", "name"]];
  const c = palette.map;
  const topo = basemap === "topo-alpes";
  const photo = basemap === "photo" && providers.ignPhoto.enabled;

  /** Couche du fond Topo Alpes, rattachée ou non à un groupe que l'on peut masquer. */
  const base = (spec: LayerSpecification, group?: LayerGroupId): LayerSpecification => {
    const shown = topo && (group ? on[group] : true);
    return {
      ...spec,
      metadata: { basemap: "topo-alpes", ...(group ? { group } : {}) },
      layout: { ...("layout" in spec ? spec.layout : {}), visibility: shown ? "visible" : "none" },
    } as LayerSpecification;
  };
  const omt = { source: "openmaptiles" } as const;

  const sources: Record<string, SourceSpecification> = {
    openmaptiles: { type: "vector", url: providers.vector.tilejson },
    ign: {
      type: "raster", tiles: [providers.ign.tiles], tileSize: 256, maxzoom: providers.ign.maxzoom,
      bounds: providers.ign.bounds, attribution: providers.ign.attribution,
    },
    "gpx-track": { type: "geojson", data: trackLines(input.segments) },
    "gpx-marks": { type: "geojson", data: trackMarks(input.segments, input.waypoints) },
    "gpx-variant": { type: "geojson", data: trackLines(input.variant) },
    "route-preview": { type: "geojson", data: trackLines(input.preview) },
    "gpx-cursor": { type: "geojson", data: emptyCollection() },
    "gpx-draft": { type: "geojson", data: draftData(input.draft ?? []) },
    "live-track": { type: "geojson", data: trackLines(input.live?.segments ?? []) },
    "live-position": { type: "geojson", data: cursorData(input.live?.position ?? null) },
    "bulletin-match": {
      type: "geojson",
      data: { type: "FeatureCollection", features: (input.bulletinMatch ?? []).map((coordinates) => ({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coordinates.length > 1 ? coordinates : [coordinates[0], coordinates[0]] } })) },
    },
    "ski-pistes": {
      type: "geojson",
      data: { type: "FeatureCollection", features: (input.pistes ?? []).map((coordinates) => ({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates } })) },
    },
  };
  if (demTiles) {
    const dem = {
      type: "raster-dem", tiles: [demTiles], encoding: "terrarium", tileSize: providers.terrain.tileSize,
      maxzoom: providers.terrain.maxzoom, attribution: providers.terrain.attribution,
    } as const;
    // Deux sources distinctes : MapLibre déconseille de partager la même entre relief 3D et ombrage.
    sources["terrain-dem"] = { ...dem, tiles: [demTiles] };
    sources["hillshade-dem"] = { ...dem, tiles: [demTiles] };
  }
  if (contourTiles) sources.contours = { type: "vector", tiles: [contourTiles], maxzoom: 15 };
  // Ajoutée seulement sur demande : sans elle, aucune image des pentes n'est chargée.
  // Pentes calculées dans le navigateur à partir du relief (protocole `slope`), pour tout l'arc alpin.
  const computedSlopes = on.computedSlopes && providers.terrain.enabled;
  if (computedSlopes) sources["slopes-computed"] = { type: "raster", tiles: [COMPUTED_SLOPES_TILES], tileSize: providers.terrain.tileSize, maxzoom: providers.terrain.maxzoom };
  const slopes = on.slopes && providers.slopes.enabled;
  if (slopes) {
    const { tiles, maxzoom, bounds, attribution } = providers.slopes;
    sources.slopes = { type: "raster", tiles: [tiles], tileSize: 256, maxzoom, bounds, attribution };
  }
  // Orientations calculées dans le navigateur à partir du relief (protocole `aspect`, voir map/terrain-protocols.ts).
  const aspects = on.aspects && providers.terrain.enabled;
  if (aspects) sources.aspects = { type: "raster", tiles: [ASPECT_TILES], tileSize: providers.terrain.tileSize, maxzoom: providers.terrain.maxzoom };
  // Couche météo animée (DWD ou RainViewer) : rien n'est demandé avant son choix dans le panneau des couches.
  const weather = input.weatherLayer;
  if (weather) sources.weather = { type: "raster", tiles: [weather.tiles], tileSize: weather.tileSize, ...(weather.maxzoom ? { maxzoom: weather.maxzoom } : {}), attribution: weather.attribution };
  // Contours des glaciers de Suisse (GLAMOS) : fichiers préparés à l'avance, rien n'est chargé tant que la case n'est pas cochée.
  const glacierOutlines1973 = on.glacierOutlines1973;
  if (glacierOutlines1973) sources["glacier-outlines-1973"] = { type: "geojson", data: "/data/climat/suisse-1973.geojson" };
  const glacierOutlines2023 = on.glacierOutlines2023;
  if (glacierOutlines2023) sources["glacier-outlines-2023"] = { type: "geojson", data: "/data/climat/suisse-2023.geojson" };

  /** Images d'un institut national demandées seulement quand la personne les choisit. */
  const ignRaster = (id: string, { tiles, maxzoom, bounds, attribution }: Providers["ign"]) => {
    sources[id] = { type: "raster", tiles: [tiles], tileSize: 256, maxzoom, bounds, attribution };
  };
  const traces = on.ignTraces && providers.ignTraces.enabled;
  const relief = on.ignRelief && providers.ignRelief.enabled;
  if (photo) ignRaster("ign-photo", providers.ignPhoto);
  if (traces) ignRaster("ign-traces", providers.ignTraces);
  if (relief) ignRaster("ign-relief", providers.ignRelief);
  const swissBase = basemap === "swiss-map" && providers.swissMap.enabled ? "swiss-map" : basemap === "swiss-photo" && providers.swissPhoto.enabled ? "swiss-photo" : null;
  if (swissBase) ignRaster(swissBase, swissBase === "swiss-map" ? providers.swissMap : providers.swissPhoto);
  const swissRoutes = (on.swissRoutes ? [["swiss-ski", providers.swissSki], ["swiss-snowshoe", providers.swissSnowshoe]] as const : []).filter(([, provider]) => provider.enabled);
  for (const [id, provider] of swissRoutes) ignRaster(id, provider);

  const list: LayerSpecification[] = [
    { id: "background", type: "background", paint: { "background-color": c.land } },
    // Image opaque tout en bas : les pentes et les traces passent au-dessus d'elle comme au-dessus de Topo Alpes.
    { id: "ign", type: "raster", source: "ign", layout: { visibility: basemap === "ign" ? "visible" : "none" }, paint: { "raster-fade-duration": 150 } },
    ...(photo ? [{ id: "ign-photo", type: "raster", source: "ign-photo", paint: { "raster-fade-duration": 150 } } satisfies LayerSpecification] : []),
    ...(swissBase ? [{ id: swissBase, type: "raster", source: swissBase, paint: { "raster-fade-duration": 150 } } satisfies LayerSpecification] : []),
    base({ id: "landcover-scrub", type: "fill", ...omt, "source-layer": "landcover", filter: classIn("grass", "wetland", "farmland"), paint: { "fill-color": c.scrub, "fill-opacity": 0.75 } }, "forest"),
    base({ id: "landcover-wood", type: "fill", ...omt, "source-layer": "landcover", filter: classIn("wood"), paint: { "fill-color": c.wood } }, "forest"),
    base({ id: "landcover-rock", type: "fill", ...omt, "source-layer": "landcover", filter: classIn("rock", "sand"), paint: { "fill-color": c.rock } }),
    base({ id: "landcover-glacier", type: "fill", ...omt, "source-layer": "landcover", filter: classIn("ice"), paint: { "fill-color": c.glacier } }, "glaciers"),
    base({ id: "landcover-glacier-line", type: "line", ...omt, "source-layer": "landcover", filter: classIn("ice"), paint: { "line-color": c.glacierLine, "line-width": 1, "line-dasharray": [3, 2] } }, "glaciers"),
    // Limite de parc : large bande translucide, pour ne pas la confondre avec un sentier.
    base({ id: "park-line", type: "line", ...omt, "source-layer": "park", paint: { "line-color": c.park, "line-width": width([[7, 1.5], [14, 9]]), "line-opacity": 0.22 } }),
  ];

  if (demTiles) {
    list.push(base({ id: "hillshade", type: "hillshade", source: "hillshade-dem", paint: { "hillshade-shadow-color": c.shadow, "hillshade-highlight-color": c.highlight, "hillshade-exaggeration": 0.35 } }, "hillshade"));
  }
  // Ombrage du sol au LiDAR, en transparence : sous les couleurs de pente et les courbes, sur les trois fonds.
  if (relief) list.push({ id: "ign-relief", type: "raster", source: "ign-relief", minzoom: RELIEF_MIN_ZOOM, paint: { "raster-opacity": 0.45, "raster-fade-duration": 150 } });

  if (contourTiles) {
    const contour = { source: "contours", "source-layer": "contours" } as const;
    list.push(
      base({ id: "contour-line", type: "line", ...contour, minzoom: 11, paint: { "line-color": ["match", ["get", "level"], 1, c.contourStrong, c.contour], "line-width": ["match", ["get", "level"], 1, 1.1, 0.55], "line-opacity": 0.85 } }, "contours"),
      base({ id: "contour-label", type: "symbol", ...contour, minzoom: 12, filter: [">", ["get", "level"], 0], layout: { "symbol-placement": "line", "text-field": ["concat", ["number-format", ["get", "ele"], { locale: tag }], " m"], "text-font": REGULAR, "text-size": 10 }, paint: { "text-color": c.contourStrong, "text-halo-color": c.labelHalo, "text-halo-width": 1.4 } }, "contours"),
    );
  }

  // Pentes en transparence : au-dessus des surfaces et du relief, sous les chemins, les noms et les traces.
  // Sous la carte de l'IGN : en France, quand les deux sont allumées, c'est la plus fine qui se voit.
  if (computedSlopes) list.push({ id: "slopes-computed", type: "raster", source: "slopes-computed", minzoom: COMPUTED_SLOPES_MIN_ZOOM, paint: { "raster-opacity": 0.55, "raster-fade-duration": 150 } });
  if (slopes) list.push({ id: "slopes", type: "raster", source: "slopes", minzoom: SLOPES_MIN_ZOOM, paint: { "raster-opacity": 0.55, "raster-fade-duration": 150 } });
  if (aspects) list.push({ id: "aspects", type: "raster", source: "aspects", minzoom: ASPECT_MIN_ZOOM, paint: { "raster-opacity": 0.5, "raster-fade-duration": 150 } });
  // Météo animée : au-dessus des surfaces, du relief et de l'eau (un lac ou une mer sous les nuages ne doit pas paraître dégagé),
  // sous le trait de rive, les chemins, les noms et les traces. Sans fondu : chaque image remplace la précédente d'un coup.
  list.push(base({ id: "water", type: "fill", ...omt, "source-layer": "water", paint: { "fill-color": c.water } }, "water"));
  if (weather) list.push({ id: "weather", type: "raster", source: "weather", paint: { "raster-fade-duration": 0, ...weather.paint, ...(weather.opacity !== undefined ? { "raster-opacity": weather.opacity } : {}) } });
  // Contours des glaciers de Suisse : 2023 par-dessus 1973, couleurs distinctes de celles des pentes (1973 vert tireté, 2023 cyan), un léger remplissage pour rester lisibles sur les deux fonds.
  if (glacierOutlines1973) list.push(
    { id: "glacier-outlines-1973-fill", type: "fill", source: "glacier-outlines-1973", paint: { "fill-color": "#40c057", "fill-opacity": 0.12 } },
    { id: "glacier-outlines-1973-line", type: "line", source: "glacier-outlines-1973", paint: { "line-color": "#40c057", "line-width": 1.4, "line-dasharray": [3, 2] } },
  );
  if (glacierOutlines2023) list.push(
    { id: "glacier-outlines-2023-fill", type: "fill", source: "glacier-outlines-2023", paint: { "fill-color": "#22b8cf", "fill-opacity": 0.12 } },
    { id: "glacier-outlines-2023-line", type: "line", source: "glacier-outlines-2023", paint: { "line-color": "#22b8cf", "line-width": 1.4 } },
  );
  // Pistes d'un seul ton, en tirets : leur difficulté n'est pas reprise (ses couleurs se liraient comme un état des conditions).
  list.push({ id: "ski-pistes", type: "line", source: "ski-pistes", layout: { "line-cap": "round" }, paint: { "line-color": palette.map.ink, "line-width": width([[11, 1], [15, 2.2]]), "line-opacity": 0.6, "line-dasharray": [2, 1.5] } });

  // Crêtes et arêtes : pointillés fins à l'encre, distincts des sentiers.
  list.push(base({ id: "ridge-line", type: "line", ...omt, "source-layer": "mountain_peak", filter: classIn("ridge", "arete"), minzoom: 13, layout: { "line-cap": "round" }, paint: { "line-color": c.label, "line-width": width([[13, 3], [16, 4.5]]), "line-opacity": 0.85, "line-dasharray": [0.1, 1.8] } }, "ridges"));

  const road = { ...omt, "source-layer": "transportation" } as const;
  const roadClasses = classIn("motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service");
  const roadWidth: Array<[number, number]> = [[7, 0.6], [12, 2.2], [16, 7]];
  list.push(
    base({ id: "water-line", type: "line", ...omt, "source-layer": "water", paint: { "line-color": c.waterLine, "line-width": 0.7 } }, "water"),
    base({ id: "waterway", type: "line", ...omt, "source-layer": "waterway", paint: { "line-color": c.waterLine, "line-width": width([[9, 0.5], [16, 2.5]]) } }, "water"),
    base({ id: "building", type: "fill", ...omt, "source-layer": "building", minzoom: 13, paint: { "fill-color": c.building } }),
    base({ id: "road-casing", type: "line", ...road, filter: roadClasses, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": c.roadCasing, "line-width": width(roadWidth.map(([z, w]) => [z, w + 1.4])) } }, "roads"),
    base({ id: "road", type: "line", ...road, filter: roadClasses, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": c.road, "line-width": width(roadWidth) } }, "roads"),
    base({ id: "track", type: "line", ...road, filter: classIn("track"), minzoom: 11, paint: { "line-color": c.path, "line-width": width([[11, 0.7], [16, 2]]), "line-dasharray": [5, 2] } }, "paths"),
    base({ id: "path", type: "line", ...road, filter: classIn("path"), minzoom: 11, paint: { "line-color": c.path, "line-width": width([[11, 0.8], [16, 2.2]]), "line-dasharray": [2, 1.5] } }, "paths"),
    base({ id: "lift", type: "line", ...road, filter: classIn("aerialway"), minzoom: 10, paint: { "line-color": c.aerialway, "line-width": width([[10, 0.8], [16, 2]]) } }, "lifts"),
    base({ id: "lift-ticks", type: "line", ...road, filter: classIn("aerialway"), minzoom: 11, paint: { "line-color": c.aerialway, "line-width": width([[11, 4], [16, 9]]), "line-dasharray": [0.15, 4] } }, "lifts"),
    base({ id: "boundary", type: "line", ...omt, "source-layer": "boundary", filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]], paint: { "line-color": c.boundary, "line-width": width([[5, 1], [14, 2.4]]), "line-dasharray": [4, 2, 1, 2] } }),
  );

  // Traces hivernales connues : au-dessus des chemins, sous les noms et sous la trace de la personne.
  if (traces) list.push({ id: "ign-traces", type: "raster", source: "ign-traces", minzoom: TRACES_MIN_ZOOM, paint: { "raster-opacity": 0.9, "raster-fade-duration": 150 } });

  for (const [id] of swissRoutes) list.push({ id, type: "raster", source: id, minzoom: SWISS_ROUTES_MIN_ZOOM, paint: { "raster-opacity": 0.9, "raster-fade-duration": 150 } });

  const label = { "text-color": c.label, "text-halo-color": c.labelHalo, "text-halo-width": 1.6 };
  /** Lieu utile écrit en toutes lettres, suivi de son nom quand il en a un : lisible sans icône ni couleur. */
  const spot = (id: string, kind: string, subclasses: string[], word: string, minzoom: number, group: LayerGroupId) =>
    base({
      id, type: "symbol", ...omt, "source-layer": "poi", minzoom,
      filter: ["all", ["==", ["get", "class"], kind], ["match", ["get", "subclass"], subclasses, true, false]],
      layout: { "text-field": ["case", ["has", "name"], ["concat", `${word} · `, NAME], word], "text-font": BOLD, "text-size": 11, "text-max-width": 9 },
      paint: label,
    }, group);
  list.push(
    base({ id: "water-name", type: "symbol", ...omt, "source-layer": "water_name", minzoom: 11, layout: { "text-field": NAME, "text-font": ITALIC, "text-size": 12 }, paint: label }, "water"),
    base({ id: "parking", type: "symbol", ...omt, "source-layer": "poi", filter: classIn("parking"), minzoom: 13, layout: { "text-field": "P", "text-font": BOLD, "text-size": 13 }, paint: label }, "parking"),
    base({ id: "saddle", type: "symbol", ...omt, "source-layer": "mountain_peak", filter: classIn("saddle"), minzoom: 11, layout: { "text-field": ["case", ["has", "ele"], ["concat", ")( ", NAME, "\n", ["to-string", ["get", "ele"]], " m"], ["concat", ")( ", NAME]], "text-font": REGULAR, "text-size": 11 }, paint: label }, "peaks"),
    base({ id: "peak", type: "symbol", ...omt, "source-layer": "mountain_peak", filter: classIn("peak", "volcano"), minzoom: 9, layout: { "text-field": ["case", ["has", "ele"], ["concat", "▲ ", NAME, "\n", ["to-string", ["get", "ele"]], " m"], ["concat", "▲ ", NAME]], "text-font": BOLD, "text-size": width([[9, 10], [14, 13]]), "symbol-sort-key": ["-", 9000, ["coalesce", ["get", "ele"], 0]] }, paint: label }, "peaks"),
    base({ id: "hut", type: "symbol", ...omt, "source-layer": "poi", filter: ["match", ["get", "subclass"], ["alpine_hut", "wilderness_hut"], true, false], minzoom: 11, layout: { "text-field": ["concat", "⌂ ", NAME], "text-font": BOLD, "text-size": 12 }, paint: { ...label, "text-color": c.label } }, "huts"),
    base({ id: "ridge-name", type: "symbol", ...omt, "source-layer": "mountain_peak", filter: classIn("ridge", "arete"), minzoom: 13, layout: { "symbol-placement": "line-center", "text-field": NAME, "text-font": ITALIC, "text-size": 12, "text-max-angle": 80, "text-offset": [0, 0.9] }, paint: label }, "ridges"),
    spot("bus-stop", "bus", ["bus_stop", "bus_station"], spots.bus, 14, "transit"),
    spot("station", "railway", ["station", "halt"], spots.station, 12, "transit"),
    spot("lift-station", "aerialway", ["station"], spots.liftStation, 14, "lifts"),
    spot("shelter", "shelter", ["shelter"], spots.shelter, 14, "shelters"),
    spot("water-point", "drinking_water", ["drinking_water"], spots.water, 14, "water-points"),
    ...([["city", 5], ["town", 8.5], ["village", 11]] as const).map(([place, minzoom]) =>
      base({ id: `place-${place}`, type: "symbol", ...omt, "source-layer": "place", filter: classIn(place), minzoom, layout: { "text-field": NAME, "text-font": REGULAR, "text-size": width([[7, 11], [14, 15]]), "text-max-width": 8 }, paint: label }),
    ),
  );

  const isRoute: FilterSpecification = ["==", ["get", "source"], "route"];
  const isTrack: FilterSpecification = ["==", ["get", "source"], "track"];
  const round = { "line-cap": "round", "line-join": "round" } as const;
  list.push(
    // Aperçu d'un itinéraire en ligne : pointillés gris, sous la variante. Un tracé à regarder, pas un chemin vérifié.
    { id: "route-preview-casing", type: "line", source: "route-preview", layout: round, paint: { "line-color": palette.traceCasing, "line-width": width([[8, 6], [14, 8], [17, 11]]) } },
    { id: "route-preview-line", type: "line", source: "route-preview", paint: { "line-color": palette.map.inkMuted, "line-width": width([[8, 3], [14, 4.5], [17, 6]]), "line-dasharray": [2, 2] } },
    // Portions citées par le bulletin : bande à l'encre, sous la variante et la trace pour ne rien leur cacher.
    // Les bouts ronds gardent une portion de quelques mètres repérable quand toute la trace est cadrée ; le filet détache
    // la bande du relief.
    { id: "bulletin-match-edge", type: "line", source: "bulletin-match", layout: round, paint: { "line-color": palette.traceCasing, "line-width": width([[8, 22], [14, 27], [17, 34]]) } },
    { id: "bulletin-match-halo", type: "line", source: "bulletin-match", layout: round, paint: { "line-color": palette.map.ink, "line-width": width([[8, 18], [14, 23], [17, 30]]) } },
    // Variante : trait mixte à l'encre, sous la trace principale. Aucune couleur qui ressemblerait à une cotation.
    { id: "gpx-variant-casing", type: "line", source: "gpx-variant", layout: round, paint: { "line-color": palette.traceCasing, "line-width": width([[8, 4.5], [14, 7]]) } },
    { id: "gpx-variant-line", type: "line", source: "gpx-variant", paint: { "line-color": palette.map.ink, "line-width": width([[8, 2], [14, 3]]), "line-dasharray": [4, 2, 1, 2] } },
    // Trace épaisse au zoom de rando, sur un liseré clair qui la détache du relief et des noms.
    { id: "gpx-casing", type: "line", source: "gpx-track", layout: round, paint: { "line-color": palette.traceCasing, "line-width": width([[8, 6.5], [14, 9.5], [17, 13]]) } },
    { id: "gpx-line", type: "line", source: "gpx-track", filter: isTrack, layout: round, paint: { "line-color": palette.trace, "line-width": width([[8, 3.5], [14, 5.5], [17, 8]]) } },
    // Pointillés : points planifiés reliés en ligne droite, pas un chemin vérifié.
    { id: "gpx-route", type: "line", source: "gpx-track", filter: isRoute, paint: { "line-color": palette.trace, "line-width": width([[8, 3.5], [14, 5.5], [17, 8]]), "line-dasharray": [1.5, 1.5] } },
    // Sens de la marche : chevrons blancs dessinés par AlpiSafe (`map/arrow.ts`), tournés avec la ligne, du départ vers l'arrivée.
    {
      id: "gpx-arrow", type: "symbol", source: "gpx-track", minzoom: 11,
      layout: { "symbol-placement": "line", "symbol-spacing": 80, "icon-image": ARROW_ID, "icon-size": width([[11, 0.75], [17, 1.15]]), "icon-rotation-alignment": "map", "icon-allow-overlap": true, "icon-ignore-placement": true },
    },
    { id: "gpx-hit", type: "line", source: "gpx-track", layout: round, paint: { "line-color": palette.trace, "line-width": 28, "line-opacity": 0 } },
    { id: "gpx-mark", type: "circle", source: "gpx-marks", paint: { "circle-radius": ["match", ["get", "kind"], "waypoint", 6, 11], "circle-color": ["match", ["get", "kind"], "start", palette.traceCasing, palette.trace], "circle-stroke-color": ["match", ["get", "kind"], "start", palette.trace, palette.traceCasing], "circle-stroke-width": 3 } },
    { id: "gpx-mark-letter", type: "symbol", source: "gpx-marks", filter: ["!=", ["get", "kind"], "waypoint"], layout: { "text-field": ["get", "label"], "text-font": BOLD, "text-size": 12, "text-allow-overlap": true, "text-ignore-placement": true }, paint: { "text-color": ["match", ["get", "kind"], "start", palette.trace, palette.traceCasing] } },
    { id: "gpx-waypoint-name", type: "symbol", source: "gpx-marks", filter: ["==", ["get", "kind"], "waypoint"], layout: { "text-field": ["get", "label"], "text-font": BOLD, "text-size": 12, "text-offset": [0, 1.3], "text-anchor": "top" }, paint: label },
    // Tracé en cours : pointillés à l'encre et points numérotés, distincts de la trace affichée.
    { id: "gpx-draft-casing", type: "line", source: "gpx-draft", filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": palette.traceCasing, "line-width": 6 } },
    { id: "gpx-draft-line", type: "line", source: "gpx-draft", filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": palette.map.ink, "line-width": 3, "line-dasharray": [1.5, 1.5] } },
    { id: "gpx-draft-point", type: "circle", source: "gpx-draft", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 11, "circle-color": palette.traceCasing, "circle-stroke-color": palette.map.ink, "circle-stroke-width": 3 } },
    { id: "gpx-draft-number", type: "symbol", source: "gpx-draft", filter: ["==", ["geometry-type"], "Point"], layout: { "text-field": ["get", "label"], "text-font": BOLD, "text-size": 11, "text-allow-overlap": true, "text-ignore-placement": true }, paint: { "text-color": palette.map.ink } },
    { id: "gpx-cursor-halo", type: "circle", source: "gpx-cursor", paint: { "circle-radius": 13, "circle-color": palette.traceCasing, "circle-opacity": 0.9, "circle-stroke-color": palette.map.ink, "circle-stroke-width": 3 } },
    { id: "gpx-cursor-dot", type: "circle", source: "gpx-cursor", paint: { "circle-radius": 5, "circle-color": palette.trace } },
    // Suivi GPS en cours : trace parcourue en trait plein, coupures non reliées, et la position acceptée la plus récente.
    { id: "live-track-casing", type: "line", source: "live-track", layout: round, paint: { "line-color": palette.traceCasing, "line-width": width([[8, 6.5], [14, 9.5], [17, 13]]) } },
    { id: "live-track-line", type: "line", source: "live-track", layout: round, paint: { "line-color": palette.trace, "line-width": width([[8, 3.5], [14, 5.5], [17, 8]]) } },
    { id: "live-position-halo", type: "circle", source: "live-position", paint: { "circle-radius": 13, "circle-color": palette.trace, "circle-opacity": 0.35, "circle-stroke-color": palette.trace, "circle-stroke-width": 2 } },
    { id: "live-position-dot", type: "circle", source: "live-position", paint: { "circle-radius": 6, "circle-color": palette.trace, "circle-stroke-color": palette.traceCasing, "circle-stroke-width": 2 } },
  );

  if (input.structures) {
    const ink = palette.map.ink;
    const halo = palette.traceCasing;
    sources.structures = { type: "geojson", data: emptyCollection(), cluster: true, clusterRadius: 44, clusterMaxZoom: 11 };
    list.push(
      { id: "structures-group", type: "circle", source: "structures", filter: ["has", "point_count"], paint: { "circle-radius": ["step", ["get", "point_count"], 14, 25, 17, 100, 21, 1000, 24], "circle-color": halo, "circle-stroke-color": ink, "circle-stroke-width": 2 } },
      { id: "structures-count", type: "symbol", source: "structures", filter: ["has", "point_count"], layout: { "text-field": ["number-format", ["get", "point_count"], { locale: tag }], "text-font": BOLD, "text-size": 12, "text-allow-overlap": true, "text-ignore-placement": true }, paint: { "text-color": ink } },
      { id: "structures-point", type: "symbol", source: "structures", filter: ["!", ["has", "point_count"]], layout: { "icon-image": ["concat", "structure:", ["get", "category"], `:${ink}:${halo}`], "icon-allow-overlap": true, "icon-ignore-placement": true } },
    );
  }

  const style: StyleSpecification = {
    version: 8,
    name: topo ? "Topo Alpes" : swissBase ? "swisstopo" : photo ? "Photo aérienne IGN" : "Plan IGN",
    glyphs: providers.vector.glyphs,
    sources,
    layers: list,
    sky: { "sky-color": c.sky, "horizon-color": c.horizon, "fog-color": c.horizon, "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.6, "fog-ground-blend": 0.8 },
  };
  if (input.terrain && demTiles) style.terrain = { source: "terrain-dem", exaggeration: 1 };
  return style;
}
