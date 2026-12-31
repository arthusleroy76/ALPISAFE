"use client";

import { ARROW_ID, arrowImage } from "@/features/carte/style/arrow";
import { structureImage } from "@/features/carte/style/structure-icons";
import { addProtocol, AttributionControl, Map as MapLibreMap, Marker, ScaleControl, setWorkerUrl, type GeoJSONSource, type MapMouseEvent, type RasterTileSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import mlcontour from "maplibre-contour";
import { useContext, useEffect, useEffectEvent, useRef } from "react";
import { EnlargedMap } from "@/features/carte/composants/useMapSize";
import { fitPadding, type Padding } from "@/features/carte/logique/frame";
import { startPitch, type Orientation } from "@/features/carte/logique/view-mode";
import type { Bounds } from "@/shared/trace/stats";
import { cursorData } from "@/features/carte/style/gpx-data";
import { registerTerrainProtocol } from "@/features/carte/relief/terrain-protocols";
import { buildStyle, type StyleInput } from "@/features/carte/style/style";

/** Ce qui est posé sur la carte : commandes, état du fond, coordonnées du centre, échelle et sources. */
const MAP_CHROME = ".overlay-top > *, .overlay-status > *, .overlay-camera, .overlay-center, .overlay-panel-toggle, .weather-time-bar, .maplibregl-ctrl-bottom-left, .maplibregl-ctrl-bottom-right";

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());

export type MapApi = {
  camera: () => Orientation;
  moving: () => boolean;
  ease: (camera: Partial<Orientation>) => void;
  zoomBy: (delta: number) => void;
  /** Sans `camera`, le cadrage garde l’inclinaison et l’orientation du moment. */
  fit: (bounds: Bounds, camera?: Orientation) => void;
  flyTo: (center: [number, number], zoom: number, camera?: Orientation) => void;
  /** Marges recouvertes par l'en-tête et le panneau : le centre de la carte devient celui de la partie visible. */
  pad: (padding: Padding) => void;
  reload: (sources: string[]) => void;
  /** Repère d’une couche chargée à la demande (qui n’importe pas MapLibre, pour ne pas le découper en deux). Rend son retrait. */
  pin: (position: [number, number], element: HTMLElement) => () => void;
};

export type OverlayId = "slopes" | "computedSlopes" | "ignTraces" | "ignRelief" | "swissRoutes";

const OVERLAY_SOURCES: Record<string, OverlayId> = { slopes: "slopes", "slopes-computed": "computedSlopes", "ign-traces": "ignTraces", "ign-relief": "ignRelief", "swiss-ski": "swissRoutes", "swiss-snowshoe": "swissRoutes" };

export type MapStatus = "ready" | "no-webgl";
export type MapView = { lng: number; lat: number; zoom: number; bearing?: number; pitch?: number; /** Partie visible [ouest, sud, est, nord], donnée par la carte. */ bounds?: [number, number, number, number] };

type Props = {
  styleInput: Omit<StyleInput, "contourTiles" | "demTiles">;
  initialView: { center: [number, number]; zoom: number; bearing?: number; pitch?: number };
  /** Rotation et inclinaison à la souris ou au doigt, seulement en 3D. */
  rotation: boolean;
  cursor: { lon: number; lat: number } | null;
  /** Lieu choisi dans la recherche, signalé par un repère. */
  place: { lng: number; lat: number; name: string } | null;
  /** Point choisi pour la prévision météo. */
  weatherPoint: { lng: number; lat: number } | null;
  /** Parking choisi dans la liste, à côté du repère d'un lieu. */
  parking?: { lng: number; lat: number; name: string } | null;
  /** Hébergements trouvés par la recherche de refuges, posés tant que la personne les montre. */
  huts: Array<{ id: number; lng: number; lat: number; name: string }>;
  onHut: (id: number) => void;
  /** Points du catalogue Refuges & Abris, avec `styleInput.structures`. */
  structures?: GeoJSON.FeatureCollection;
  onStructure?: (id: string) => void;
  onApi: (api: MapApi | null) => void;
  onStatus: (status: MapStatus) => void;
  onView: (view: MapView) => void;
  onTile: (service: "ign" | "photo" | "swiss-map" | "swiss-photo" | "terrain", ok: boolean) => void;
  onDataError: () => void;
  /** Fichier de contours des glaciers d'une année qui ne se charge pas. */
  onGlacierError?: (year: "1973" | "2023") => void;
  /** Au doigt, un seul doigt fait défiler la page : pour une carte posée au milieu d'un texte. */
  cooperativeGestures?: boolean;
  /** Image d'une surcouche IGN en échec (hors 404, silencieux hors couverture) : sans effet sur la santé des fonds. */
  onOverlayError: (layer: OverlayId) => void;
  /** Source dont la page suit le chargement (les pentes de « Préparer »), ou `null`. */
  watch?: string | null;
  /** `true` tant que la source suivie a des images en route ; un échec compte comme une fin. */
  onWatch?: (source: string, loading: boolean) => void;
  /** Image météo en échec pour l'heure affichée : sans effet sur la santé du fond. */
  onWeatherError: () => void;
  onTrackPoint: (position: { lng: number; lat: number }) => void;
  /** Saisie d'un tracé : les appuis posent des points, le double appui ne zoome plus. */
  drawing: boolean;
  /** Cache l'étiquette du lieu, qui couvrirait les points dessinés à côté ; son repère reste, avec son nom lu. */
  hidePlaceName?: boolean;
  /** Carte petite : les sources se replient derrière le bouton « i », toujours à portée du doigt et du clavier. */
  compactCredit?: boolean;
  onPick: (position: { lng: number; lat: number }) => void;
  /** Textes de la carte dans une autre langue ; français sans eux. */
  words?: MapWords;
};

export type MapWords = { title: string; sources: string; marker: (name: string) => string; gestures?: { windows: string; mac: string; mobile: string } };

const FRENCH: MapWords = {
  title: "Carte des Alpes. Flèches pour se déplacer, plus et moins pour zoomer.",
  sources: "Afficher les sources",
  marker: (name) => `Repère : ${name}`,
  gestures: {
    windows: "Ctrl + molette pour zoomer la carte.",
    mac: "⌘ + molette pour zoomer la carte.",
    mobile: "Deux doigts pour déplacer la carte.",
  },
};

let dem: { demTiles: string; contourTiles: string } | null = null;

/** Un seul cache de relief pour la 3D, l'ombrage et les courbes de niveau calculées dans le navigateur. */
function demProtocols(tiles: string, maxzoom: number) {
  if (!dem) {
    const source = new mlcontour.DemSource({ url: tiles, encoding: "terrarium", maxzoom, sparse: true, worker: true });
    source.setupMaplibre({ addProtocol: addProtocol as Parameters<typeof source.setupMaplibre>[0]["addProtocol"] });
    dem = {
      demTiles: source.sharedDemProtocolUrl,
      contourTiles: source.contourProtocolUrl({
        thresholds: { 11: [100, 500], 12: [100, 500], 13: [50, 250], 14: [20, 100], 15: [20, 100] },
        elevationKey: "ele",
        levelKey: "level",
        contourLayer: "contours",
        overzoom: 1,
      }),
    };
  }
  return dem;
}

function fullStyle(input: Props["styleInput"]) {
  const { terrain } = input.providers;
  const urls = terrain.enabled ? demProtocols(terrain.tiles, terrain.maxzoom) : { demTiles: null, contourTiles: null };
  if (terrain.enabled && input.layers.aspects) registerTerrainProtocol("aspect", terrain.tiles);
  if (terrain.enabled && input.layers.computedSlopes) registerTerrainProtocol("slope", terrain.tiles);
  return buildStyle({ ...input, ...urls });
}

/** Repère d'un lieu cherché ou du point météo : une forme distincte des traces, avec son nom écrit. */
function placeMarker(name: string, describe: MapWords["marker"] = FRENCH.marker) {
  const element = document.createElement("div");
  element.className = "place-marker";
  element.setAttribute("role", "img");
  element.setAttribute("aria-label", describe(name));
  const label = document.createElement("span");
  label.textContent = name;
  element.append(label);
  return element;
}

function applyRotation(map: MapLibreMap, enabled: boolean) {
  const action = enabled ? "enable" : "disable";
  map.dragRotate[action]();
  map.touchPitch[action]();
  if (enabled) {
    map.touchZoomRotate.enableRotation();
    map.keyboard.enableRotation();
  } else {
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
  }
}

export default function MapCanvas(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const loaded = useRef(false);
  const { styleInput, rotation, cursor, place, weatherPoint, parking, huts, onHut, drawing, structures, hidePlaceName = false } = props;

  /** Le style garde la source vide : les points sont reposés après chaque style, sans les lui faire comparer. */
  const poseStructures = useEffectEvent((instance: MapLibreMap) => {
    if (structures) instance.getSource<GeoJSONSource>("structures")?.setData(structures);
  });
  const onStructure = useEffectEvent((id: string) => props.onStructure?.(id));
  const onLoad = useEffectEvent((instance: MapLibreMap) => {
    instance.setStyle(fullStyle(styleInput), { diff: true });
    poseStructures(instance);
    applyRotation(instance, rotation);
    props.onStatus("ready");
  });
  const onMoveEnd = useEffectEvent((instance: MapLibreMap) => {
    const center = instance.getCenter();
    const bounds = instance.getBounds();
    props.onView({ lng: center.lng, lat: center.lat, zoom: instance.getZoom(), bearing: instance.getBearing(), pitch: instance.getPitch(), bounds: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()] });
  });
  const onTile = useEffectEvent(props.onTile);
  const onDataError = useEffectEvent(props.onDataError);
  const onGlacierError = useEffectEvent((year: "1973" | "2023", error: unknown) => (props.onGlacierError ? props.onGlacierError(year) : console.warn(error)));
  const cooperating = !useContext(EnlargedMap) && (props.cooperativeGestures ?? false);
  const cooperative = useEffectEvent(() => cooperating);
  const onOverlayError = useEffectEvent(props.onOverlayError);
  const onWeatherError = useEffectEvent(props.onWeatherError);
  const onTrackPoint = useEffectEvent(props.onTrackPoint);
  const onStatus = useEffectEvent(props.onStatus);
  const onPick = useEffectEvent(props.onPick);
  const onApi = useEffectEvent(props.onApi);
  const words = useEffectEvent(() => props.words ?? FRENCH);
  const initial = useEffectEvent(() => ({
    center: props.initialView.center, zoom: props.initialView.zoom, bearing: props.initialView.bearing ?? 0,
    pitch: startPitch(styleInput.terrain, props.initialView.pitch), style: fullStyle(styleInput),
  }));

  useEffect(() => {
    let instance: MapLibreMap;
    try {
      instance = new MapLibreMap({
        container: container.current!,
        ...initial(),
        maxPitch: 78,
        attributionControl: false,
        cooperativeGestures: cooperative(),
        locale: {
          ...(words().gestures && {
            "CooperativeGesturesHandler.WindowsHelpText": words().gestures!.windows,
            "CooperativeGesturesHandler.MacHelpText": words().gestures!.mac,
            "CooperativeGesturesHandler.MobileHelpText": words().gestures!.mobile,
          }),
          "AttributionControl.ToggleAttribution": words().sources,
          "Map.Title": words().title,
        },
      });
    } catch (error) {
      console.warn("Carte indisponible", error);
      onStatus("no-webgl");
      return;
    }
    map.current = instance;
    instance.addControl(new ScaleControl({ unit: "metric" }), "bottom-left");

    // Dès que le style est lu, la carte accepte les commandes : inutile d'attendre toutes les tuiles.
    instance.once("style.load", () => {
      loaded.current = true;
      onLoad(instance);
      onMoveEnd(instance);
    });
    // Le chevron du sens de la trace n'est pas dans le style : on le donne à la carte dès qu'elle le demande.
    instance.on("styleimagemissing", (event) => {
      if (event.id === ARROW_ID && !instance.hasImage(ARROW_ID)) instance.addImage(ARROW_ID, arrowImage(), { pixelRatio: 2 });
    });
    // MapLibre n'attend que ce résolveur avant de tenir une image pour absente.
    instance.setMissingStyleImageResolver((id) => {
      const shape = instance.hasImage(id) ? null : structureImage(id);
      if (shape) instance.addImage(id, shape, { pixelRatio: 2 });
    });
    instance.on("click", "structures-point", (event) => onStructure(String(event.features![0].properties.id)));
    instance.on("click", "structures-group", (event) => {
      const group = event.features![0];
      const center = (group.geometry as GeoJSON.Point).coordinates as [number, number];
      void instance.getSource<GeoJSONSource>("structures")!.getClusterExpansionZoom(Number(group.properties.cluster_id))
        .then((zoom) => instance.easeTo({ center, zoom }));
    });
    for (const layer of ["structures-point", "structures-group"]) {
      instance.on("mouseenter", layer, () => (instance.getCanvas().style.cursor = "pointer"));
      instance.on("mouseleave", layer, () => (instance.getCanvas().style.cursor = ""));
    }
    instance.on("moveend", () => onMoveEnd(instance));
    instance.on("error", (event) => {
      const sourceId = (event as { sourceId?: string }).sourceId;
      if (sourceId === "ign") onTile("ign", false);
      else if (sourceId === "ign-photo") onTile("photo", false);
      else if (sourceId === "swiss-map" || sourceId === "swiss-photo") onTile(sourceId, false);
      else if (sourceId === "terrain-dem" || sourceId === "hillshade-dem") onTile("terrain", false);
      else if (sourceId === "openmaptiles") onDataError();
      else if (sourceId && sourceId in OVERLAY_SOURCES) onOverlayError(OVERLAY_SOURCES[sourceId]);
      else if (sourceId === "weather") onWeatherError();
      else if (sourceId === "glacier-outlines-1973") onGlacierError("1973", event.error);
      else if (sourceId === "glacier-outlines-2023") onGlacierError("2023", event.error);
      else console.warn(event.error);
    });
    instance.on("sourcedata", (event) => {
      if (!event.tile) return;
      if (event.sourceId === "ign") onTile("ign", true);
      else if (event.sourceId === "ign-photo") onTile("photo", true);
      else if (event.sourceId === "swiss-map" || event.sourceId === "swiss-photo") onTile(event.sourceId, true);
      else if (event.sourceId === "terrain-dem" || event.sourceId === "hillshade-dem") onTile("terrain", true);
    });
    const report = (event: MapMouseEvent) => onTrackPoint(event.lngLat);
    instance.on("mousemove", "gpx-hit", report);
    instance.on("click", "gpx-hit", report);
    instance.on("click", (event: MapMouseEvent) => onPick(event.lngLat));
    instance.on("mouseenter", "gpx-hit", () => (instance.getCanvas().style.cursor = "crosshair"));
    instance.on("mouseleave", "gpx-hit", () => (instance.getCanvas().style.cursor = ""));

    onApi({
      pin: (position, element) => {
        const marker = new Marker({ element, anchor: "center" }).setLngLat(position).addTo(instance);
        return () => void marker.remove();
      },
      moving: () => instance.isMoving(),
      camera: () => ({ pitch: instance.getPitch(), bearing: instance.getBearing() }),
      // MapLibre supprime de lui-même l'animation quand « réduire les animations » est actif.
      ease: (camera) => instance.easeTo({ ...camera, duration: 700 }),
      zoomBy: (delta) => instance.easeTo({ zoom: instance.getZoom() + delta, duration: 250 }),
      // La marge de cadrage s'ajoute à ce que recouvrent déjà l'en-tête et le panneau, et évite ce qui est posé sur la carte.
      fit: (bounds, camera) => {
        const element = instance.getContainer();
        const covered = { top: 0, right: 0, bottom: 0, left: 0, ...instance.getPadding() };
        const area = element.closest(".map-area") ?? element;
        const chrome = [...area.querySelectorAll(MAP_CHROME)].map((item) => item.getBoundingClientRect());
        instance.fitBounds(bounds, { padding: fitPadding(element.getBoundingClientRect(), covered, chrome), maxZoom: 14, pitch: camera?.pitch ?? instance.getPitch(), bearing: camera?.bearing ?? instance.getBearing(), duration: 900 });
      },
      flyTo: (center, zoom, camera) => instance.flyTo({ center, zoom, ...camera, speed: 1.4 }),
      pad: (padding) => {
        const now = instance.getPadding();
        // Sans changement, on n'interrompt pas un déplacement en cours.
        if ((["top", "right", "bottom", "left"] as const).some((side) => (now[side] ?? 0) !== padding[side])) instance.setPadding(padding);
      },
      reload: (sources) => sources.forEach((id) => instance.getSource(id) && instance.refreshTiles(id)),
    });

    return () => {
      onApi(null);
      loaded.current = false;
      map.current = null;
      instance.remove();
    };
  }, []);

  const watch = props.watch ?? null;
  const onWatch = useEffectEvent((source: string, loading: boolean) => props.onWatch?.(source, loading));
  // Au dessin suivant : la source demandée est dans le style, avec ses images demandées.
  useEffect(() => {
    const instance = map.current;
    if (!instance || !watch) return;
    const check = () => onWatch(watch, !(instance.getSource(watch) && instance.isSourceLoaded(watch)));
    instance.on("render", check);
    instance.triggerRepaint();
    return () => void instance.off("render", check);
  }, [watch]);

  // Les sources : dépliées sur une grande carte, derrière un bouton sur une petite (les mêmes mentions, jamais retirées).
  const compactCredit = props.compactCredit ?? false;
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    const credit = new AttributionControl({ compact: compactCredit });
    instance.addControl(credit, "bottom-right");
    // MapLibre ouvre les sources au départ, même repliées (et les rouvre quand le style arrive) : sur une petite carte, elles attendent qu'on touche « i ».
    const fold = () => {
      const element = instance.getContainer().querySelector(".maplibregl-ctrl-attrib");
      element?.removeAttribute("open");
      element?.classList.remove("maplibregl-compact-show");
    };
    const settle = () => {
      fold();
      instance.off("styledata", fold);
      instance.off("sourcedata", fold);
    };
    if (compactCredit) {
      fold();
      instance.on("styledata", fold);
      instance.on("sourcedata", fold);
      instance.once("idle", settle);
    }
    return () => {
      instance.off("styledata", fold);
      instance.off("sourcedata", fold);
      instance.off("idle", settle);
      // Carte déjà détruite (page quittée ou masquée par Next) : elle n'a plus de contrôle à retirer.
      if (map.current === instance) instance.removeControl(credit);
    };
  }, [compactCredit]);

  const { palette, providers, basemap, terrain, layers, segments, waypoints, variant, preview, draft, pistes, bulletinMatch, weatherLayer, structures: grouped, names } = styleInput;
  const liveSegments = styleInput.live?.segments;
  const livePosition = styleInput.live?.position;
  // L'heure affichée (weatherLayer.tiles) change seule, sans dépendre de ceci : voir l'effet `setTiles` plus bas.
  useEffect(() => {
    if (!map.current || !loaded.current) return;
    map.current.setStyle(fullStyle({ palette, providers, basemap, terrain, layers, segments, waypoints, variant, preview, draft, pistes, bulletinMatch, weatherLayer, structures: grouped, names, live: liveSegments ? { segments: liveSegments, position: livePosition ?? null } : undefined }), { diff: true });
    poseStructures(map.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [palette, providers, basemap, terrain, layers, segments, waypoints, variant, preview, draft, pistes, bulletinMatch, weatherLayer?.id, liveSegments, livePosition, names]);

  useEffect(() => {
    if (map.current && loaded.current) poseStructures(map.current);
  }, [structures]);

  // Une nouvelle heure ne change que l'adresse des tuiles : `setTiles` évite de reconstruire toute la carte.
  const weatherTiles = weatherLayer?.tiles ?? null;
  useEffect(() => {
    if (!map.current || !loaded.current || !weatherTiles) return;
    map.current.getSource<RasterTileSource>("weather")?.setTiles([weatherTiles]);
  }, [weatherTiles]);

  useEffect(() => {
    map.current?.doubleClickZoom[drawing ? "disable" : "enable"]();
  }, [drawing]);

  useEffect(() => {
    map.current?.cooperativeGestures[cooperating ? "enable" : "disable"]();
  }, [cooperating]);

  useEffect(() => {
    if (map.current) applyRotation(map.current, rotation);
  }, [rotation]);

  useEffect(() => {
    if (!map.current || !place) return;
    // Le bas de la pointe est posé sur le lieu.
    const marker = new Marker({ element: placeMarker(place.name, props.words?.marker), anchor: "bottom" }).setLngLat([place.lng, place.lat]).addTo(map.current);
    return () => void marker.remove();
  }, [place, props.words]);

  // Après la pose du repère, et sans le recréer : son animation d'arrivée ne se rejoue pas.
  useEffect(() => {
    const label = map.current?.getContainer().querySelector<HTMLElement>(".place-marker span");
    if (label) label.hidden = hidePlaceName;
  }, [place, props.words, hidePlaceName]);

  useEffect(() => {
    if (!map.current || !parking) return;
    const marker = new Marker({ element: placeMarker(parking.name, props.words?.marker), anchor: "bottom" }).setLngLat([parking.lng, parking.lat]).addTo(map.current);
    return () => void marker.remove();
  }, [parking, props.words]);

  useEffect(() => {
    if (!map.current || !weatherPoint) return;
    const marker = new Marker({ element: placeMarker("Point météo"), anchor: "bottom" }).setLngLat([weatherPoint.lng, weatherPoint.lat]).addTo(map.current);
    return () => void marker.remove();
  }, [weatherPoint]);

  // Les repères de refuges sont décoratifs pour la lecture d'écran et le clavier : la liste de la recherche dit la même chose.
  const onHutRef = useRef(onHut);
  useEffect(() => {
    onHutRef.current = onHut;
  });
  useEffect(() => {
    const instance = map.current;
    if (!instance || huts.length === 0) return;
    const markers = huts.map((hut) => {
      const element = document.createElement("div");
      element.className = "hut-marker";
      element.setAttribute("aria-hidden", "true");
      element.title = hut.name;
      element.addEventListener("click", () => onHutRef.current(hut.id));
      return new Marker({ element, anchor: "center" }).setLngLat([hut.lng, hut.lat]).addTo(instance);
    });
    return () => markers.forEach((marker) => marker.remove());
  }, [huts]);

  // Après le style (qui remet la source à vide), on repose le curseur.
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    const draw = () => (instance.getSource("gpx-cursor") as GeoJSONSource | undefined)?.setData(cursorData(cursor));
    draw();
    instance.once("styledata", draw);
    return () => void instance.off("styledata", draw);
  }, [cursor, palette, basemap, terrain, layers, segments, waypoints, variant, draft]);

  return <div ref={container} className="map-canvas" />;
}
