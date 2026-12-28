"use client";

import dynamic from "next/dynamic";
import { Suspense, useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type DragEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { deferred } from "@/ui/composants/deferred";
import { Fold } from "@/ui/composants/Fold";
import { Icon } from "@/ui/composants/Icon";
import { useOuting } from "@/features/preparation-sorties/composants/atelier/useOuting";
import { Segmented } from "@/ui/composants/Segmented";
import { ALPS_VIEW, CARTE_VIEW } from "@/features/massifs/massifs";
import { ACTIVE_DIRECTION, getDirection } from "@/ui/styles/tokens";
import { readGpxOffThread } from "@/shared/gpx/off-thread";
import { GPX_LIMITS, GpxError, parseGpx } from "@/shared/gpx/parse";
import type { ParsedGpx } from "@/shared/gpx/types";
import { visiblePadding, type Padding } from "@/features/carte/logique/frame";
import { OutingHeader, sectionLabel } from "@/features/preparation-sorties/composants/atelier/OutingHeader";
import { isReadingTab, shownSize, viewKey, type MapSize } from "@/features/carte/logique/layout";
import { PANEL_SHOW_EVENT, panelHref, type ExploreView, type PanelTab, type parsePanelSection } from "@/features/carte/logique/panel-tab";
import { initialTileHealth, isInIgnCoverage, isInSwitzerland, resolveBasemap, tileHealthReducer, type BasemapId, type TileHealth } from "@/features/carte/logique/basemap";
import { layerNotice, RELIEF_MIN_ZOOM, SWISS_ROUTES_MIN_ZOOM, TRACES_MIN_ZOOM } from "@/features/carte/logique/ign-layers";
import { SLOPES_MIN_ZOOM, slopesNotice } from "@/features/carte/logique/slopes";
import { ASPECT_MIN_ZOOM } from "@/features/carte/relief/aspect";
import { COMPUTED_SLOPES_MIN_ZOOM } from "@/features/carte/relief/slope";
import { setTerrainStatus, switchMode, type Orientation, type ViewChange, type ViewMode, type ViewState } from "@/features/carte/logique/view-mode";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { checkpointsFromFile } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { keepHut } from "@/features/preparation-sorties/logique/sortie/huts";
import { passageOf } from "@/features/preparation-sorties/logique/sortie/passage-input";
import { addDraftPoint, draftFromGpx, draftToGpx, DRAWN_FILE, ELEVATED_NAME, type DraftPoint } from "@/features/preparation-sorties/logique/sortie/draw";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { swapRatings } from "@/features/preparation-sorties/logique/sortie/rating";
import { swapPlans } from "@/features/preparation-sorties/logique/sortie/swap";
import type { RouteDetails, RouteSummary } from "@/features/itineraires/logique/c2c";
import { routeToGpx } from "@/features/itineraires/logique/route-gpx";
import { routeFileName } from "@/shared/validation/links";
import { frTraces } from "@/shared/i18n/fr-traces";
import type { Place } from "@/shared/recherche-lieux/places";
import { buildProfile } from "@/shared/trace/profile";
import { computeStats, trackBounds } from "@/shared/trace/stats";
import { fr } from "@/shared/i18n/fr";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";
import { frSuivi } from "@/shared/i18n/fr-suivi";
import { hasSavedOutings } from "@/features/preparation-sorties/donnees/outing-store";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { parsePreferences } from "@/shared/stockage/preferences";
import { elevateFromRelief, elevateLines } from "@/features/carte/relief/terrain-sampler";
import { providers } from "@/shared/providers";
import { useEffectiveTheme } from "@/ui/composants/ThemeToggle";
import { AspectsKey } from "./AspectsLegend";
import { DrawPanel } from "@/features/preparation-sorties/composants/trace/DrawPanel";
import { useSki } from "@/features/domaines-skiables/composants/useSki";
import { useParkings } from "@/features/parkings/composants/useParkings";
import { useRoads } from "@/features/routes-et-cols/composants/useRoads";
import { useZones } from "@/features/zones-protegees/composants/useZones";
import { useClosures } from "@/features/itineraires/composants/useClosures";
import { entersSwitzerland } from "@/features/itineraires/logique/closures";
import type { TouchedZone } from "@/features/zones-protegees/logique/zones";
import { trackStart, type Parking } from "@/features/parkings/logique/parkings";
import { GpxPanel, TraceFooter, type LoadedTrack } from "@/features/preparation-sorties/composants/trace/GpxPanel";
import { LiveTrackPanel } from "@/features/partage-gps/composants/LiveTrackPanel";
import { ShareSection } from "@/features/partage-gps/composants/SharePanel";
import { useLiveTrack } from "@/features/partage-gps/composants/useLiveTrack";
import { shownLayers } from "./shown-layers";
import { MapNotices } from "./MapNotices";
import { PhotoKey, TracesKey } from "./IgnLegends";
import { SwissRoutesKey } from "./SwissLegends";
import { ignTexts } from "@/shared/i18n/fr-ign";
import { swissTexts } from "@/shared/i18n/fr-swiss";
import type { OverlayId } from "./MapCanvas";
import { MassifUrl } from "./MassifUrl";
import { useSheetDrag } from "./PanelResizer";
import { PanelUrl } from "./PanelUrl";
import { SortieRail, type RailItem } from "@/features/preparation-sorties/composants/atelier/SortieRail";
import { SortieStart } from "@/features/preparation-sorties/composants/atelier/SortieStart";
import { railFor, railStates, type RailId } from "@/features/carte/logique/rail";
import { framingChanged } from "@/features/carte/logique/zone";
import { stepGaps, type StepId } from "@/features/preparation-sorties/logique/sortie/steps";
import { TraceSearch } from "@/features/itineraires/composants/TraceSearch";
import { SlopesKey } from "./SlopesLegend";
import { useRefuges } from "@/features/refuges/composants/useRefuges";
import { useRoutes, type OpenRoute } from "@/features/itineraires/composants/useRoutes";
import { useWebcams } from "@/features/webcams/composants/useWebcams";
import { fetchEuregioBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche";
import { usePlaceSearch } from "@/shared/recherche-lieux/usePlaceSearch";
import { BulletinCrossing } from "@/features/meteo-avalanches/avalanches/composants/BulletinCrossing";
import { useAvalanche } from "@/features/meteo-avalanches/avalanches/composants/useAvalanche";
import { useFrenchAvalanche } from "@/features/meteo-avalanches/avalanches/composants/useFrenchAvalanche";
import { useNow } from "@/shared/hooks/useNow";
import { useWeather } from "@/features/meteo-avalanches/meteo/composants/useWeather";
import { dayLabel, timeLabel, WeatherTimeBar } from "@/features/meteo-avalanches/meteo/composants/WeatherTimeBar";
import { weatherNotices } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { dwdFrames, dwdLegendUrl, dwdTileUrl, eumetviewAttributionText, EUMETVIEW_FRAME_COUNT, eumetviewFrames, eumetviewRefresh, eumetviewTileUrl, GIBS_DEFAULT_FRAME, GIBS_SNOW_LAYER, gibsFrames, gibsTileUrl, RAINVIEWER_MAXZOOM, rainviewerTileUrl, weatherLayerById, type WeatherLayerId } from "@/features/meteo-avalanches/meteo/logique/layers";
import { fetchRainviewer, type RainviewerAnswer } from "@/features/meteo-avalanches/meteo/donnees/rainviewer";
import { makeGpxWorker } from "@/shared/gpx/gpx-worker";
import type { MapApi, MapStatus, MapView } from "./MapCanvas";
import { bubblePanel } from "@/features/carte/logique/bubble-panel";

// Absents du premier écran : chargés à leur première ouverture, et redemandables après un échec (`deferred`).
const outingBlock = deferred(() => import("@/features/preparation-sorties/composants/atelier/OutingPanel"));
const weatherBlock = deferred(() => import("@/features/meteo-avalanches/meteo/composants/WeatherPanel"));
const exploreBlock = deferred(() => import("./explore-blocks"));
const routesBlockCode = deferred(() => import("@/features/itineraires/composants/RoutesSection"));
const preloadBlocks = () => [outingBlock, weatherBlock, exploreBlock, routesBlockCode].forEach((block) => block.preload());
const FIRST_GESTURES = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
// La carte (MapLibre et ses calques) n'est chargée qu'ensuite, dans le navigateur.
const loading = () => <p role="status" className="hint">Chargement…</p>;
const IncidentsLayer = dynamic(() => import("@/features/meteo-avalanches/avalanches/composants/IncidentsLayer"), { loading: () => null });
const CarnetLayer = dynamic(() => import("@/features/communaute/composants/CarnetLayer"), { loading: () => null });
const ParkingsSection = dynamic(() => import("@/features/parkings/composants/ParkingsSection"), { loading });
const RoutesSection = dynamic(() => import("@/features/routes-et-cols/composants/RoutesSection"), { loading });
const SwissClosures = dynamic(() => import("@/features/itineraires/composants/SwissClosures"), { loading });
const ZonesSection = dynamic(() => import("@/features/zones-protegees/composants/ZonesSection"), { loading });
const MapCanvas = dynamic(() => import("./MapCanvas"), { ssr: false, loading: () => <p className="map-loading">Chargement de la carte…</p> });

type SheetSize = "peek" | "half" | "full";
/** Les images satellite se renouvellent toutes les 30 min : un contrôle toutes les 10 min suffit. */
const CLOUDS_REFRESH_MS = 10 * 60_000;
/** Le parcours, dans l'ordre d'une préparation ; « Lieux et couches » n'en fait pas partie, il s'ouvre depuis la carte. */
const RAIL: Array<{ id: RailId; label: string }> = [
  { id: "trace", label: "Sortie" }, ...(providers.weather.enabled ? [{ id: "meteo" as const, label: "Conditions" }] : []),
  { id: "organisation", label: "Organisation" }, { id: "recap", label: "Récapitulatif" },
];
const ROUTES_ENABLED = providers.routes.c2c.enabled || providers.routes.osm.enabled;
const SHEET_ORDER: SheetSize[] = ["peek", "half", "full"];
const NO_SEGMENTS: LoadedTrack["gpx"]["segments"] = [];
const NO_WAYPOINTS: LoadedTrack["gpx"]["waypoints"] = [];
const NO_DRAFT: DraftPoint[] = [];
const subscribeNothing = () => () => {};
const DESKTOP = "(min-width: 768px)";
const subscribeDesktop = (notify: () => void) => {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const isDesktop = () => window.matchMedia(DESKTOP).matches;

type LoadedRoute = RouteDetails & { cut?: boolean; gaps?: boolean };
/** Les lignes d'un itinéraire en ligne, sous la forme d'une trace : rien n'est ajouté entre deux segments. */
const routeSegments = (lines: RouteDetails["segments"]): LoadedTrack["gpx"]["segments"] =>
  lines.map((points) => ({ source: "track", name: null, points: points.map(({ lat, lon }) => ({ lat, lon, ele: null, time: null })) }));
/** Le jour de la copie, à l'heure de l'appareil : AAAA-MM-JJ. */
const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};
/** Le GPX d'un itinéraire, avec les altitudes du relief quand elles se lisent ; sans altitude sinon. */
async function routeGpx(details: LoadedRoute) {
  const relief = await elevateLines(details.segments, providers.terrain);
  return routeToGpx(details, today(), relief.status === "ok" || relief.status === "incomplete" ? relief.elevations : undefined);
}

/** Santé d'un service de tuiles : la référence évite de perdre des événements entre deux rendus. */
function useTileHealth(enabled: boolean) {
  const [health, setHealth] = useState<TileHealth>(() => initialTileHealth(enabled));
  const latest = useRef(health);
  const send = useCallback((event: "tile-ok" | "tile-error" | "retry") => {
    const before = latest.current;
    const after = tileHealthReducer(before, event);
    if (after === before) return null;
    latest.current = after;
    setHealth(after);
    return before.status !== after.status ? after.status : null;
  }, []);
  return [health, send] as const;
}

/**
 * `webcamsAvailable` : le serveur détient une clé Windy ; `braAvailable` : une clé Météo-France.
 * Sans clé, la section correspondante n'existe pas.
 */
export function MapExplorer({ intro, webcamsAvailable = false, braAvailable = false }: { intro: ReactNode; webcamsAvailable?: boolean; braAvailable?: boolean }) {
  const [prefs, setPrefs] = useStoredValue("alpisafe:carte", parsePreferences);
  const theme = useEffectiveTheme();
  const [ign, sendIgn] = useTileHealth(providers.ign.enabled);
  const [terrain, sendTerrain] = useTileHealth(providers.terrain.enabled);
  const [photo, sendPhoto] = useTileHealth(providers.ignPhoto.enabled);
  const [swissMap, sendSwissMap] = useTileHealth(providers.swissMap.enabled);
  const [swissPhoto, sendSwissPhoto] = useTileHealth(providers.swissPhoto.enabled);
  /** Fond quitté pour la photo : la case « Photo aérienne » y ramène. */
  const beforePhoto = useRef<BasemapId>("topo-alpes");
  const [last3d, setLast3d] = useState<Orientation | null>(null);
  const [mapStatus, setMapStatus] = useState<MapStatus | "loading">("loading");
  const [mapView, setMapView] = useState<MapView>({ lng: CARTE_VIEW.center[0], lat: CARTE_VIEW.center[1], zoom: CARTE_VIEW.zoom });
  const [dataError, setDataError] = useState(false);
  /** Surcouches IGN dont des images ont échoué depuis leur dernier allumage. */
  const [overlayFailed, setOverlayFailed] = useState<Partial<Record<OverlayId, boolean>>>({});
  // Météo animée : éteinte par défaut, une couche à la fois. Rien ne part vers le DWD ni RainViewer avant ce choix.
  const [weatherLayerId, setWeatherLayerId] = useState<WeatherLayerId | "none">("none");
  const [weatherFrame, setWeatherFrame] = useState(0);
  const [weatherPlaying, setWeatherPlaying] = useState(false);
  const [weatherImageFailed, setWeatherImageFailed] = useState(false);
  const [radar, setRadar] = useState<RainviewerAnswer | null>(null);
  const [track, setTrack] = useState<LoadedTrack | null>(null);
  const [gpxError, setGpxError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** La trace à l'écran, lue après une attente : une lecture lancée sur une autre trace ne doit rien poser. */
  const shownTrack = useRef(track);
  useEffect(() => {
    shownTrack.current = track;
  }, [track]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [tab, setTab] = useState<PanelTab>("trace");
  const [exploreView, setExploreView] = useState<ExploreView>("chercher");
  /** Lignes dépliées du panneau : gardées ici, elles survivent au changement d'onglet. */
  const [folds, setFolds] = useState<ReadonlySet<string>>(new Set());
  const isOpen = (key: string) => folds.has(key);
  const openFold = (key: string) => setFolds((now) => new Set(now).add(key));
  const toggleFold = (key: string) => setFolds((now) => {
    const next = new Set(now);
    if (!next.delete(key)) next.add(key);
    return next;
  });
  const outing = useOuting();
  const live = useLiveTrack();
  const places = usePlaceSearch();
  const refuges = useRefuges();
  const routes = useRoutes();
  /** Tracé d'un itinéraire en ligne montré en aperçu, lié à la fiche ouverte : il part avec elle. */
  const [routePreview, setRoutePreview] = useState<{ open: OpenRoute; segments: LoadedTrack["gpx"]["segments"] } | null>(null);
  const webcams = useWebcams();
  const ski = useSki();
  const startParkings = useParkings();
  const centerParkings = useParkings();
  /** Avalanches signalées : éteintes par défaut, rien n'est gardé après la page. */
  const [observedOn, setObservedOn] = useState(false);
  const [observedStatus, setObservedStatus] = useState("");
  /** Repères du carnet d'observations : éteints par défaut eux aussi. */
  const [carnetOn, setCarnetOn] = useState(false);
  const zones = useZones();
  const roadEvents = useRoads();
  const closures = useClosures();
  // Calculé une fois par trace : le contour du pays se compare point par point.
  const swissTrack = useMemo(() => providers.routes.ch.enabled && !!track && entersSwitzerland(track.gpx.segments.map((segment) => segment.points)), [track]);
  /** Parking pointé sur la carte, à côté du repère d'un lieu. Il appartient à la trace à l'écran quand il est posé. */
  const [parked, setParked] = useState<{ lng: number; lat: number; name: string; kind: "parking" | "zone"; track: LoadedTrack | null } | null>(null);
  if (parked && parked.track !== track) setParked(null);
  const unmarkParking = parked?.kind === "parking" ? () => setParked(null) : undefined;
  const weather = useWeather();
  const [bulletinMatch, setBulletinMatch] = useState<Array<Array<[number, number]>>>([]);
  const avalanche = useAvalanche();
  const euregio = useAvalanche(fetchEuregioBulletin);
  const french = useFrenchAvalanche(weather.point);
  const [openError, setOpenError] = useState<string | null>(null);
  /** Points du tracé à la main en cours, ou `null` hors saisie. */
  const [draft, setDraft] = useState<DraftPoint[] | null>(null);
  const [covered, setCovered] = useState<Padding>({ top: 0, right: 0, bottom: 0, left: 0 });
  const [sheet, setSheet] = useState<SheetSize>("full");
  /** Le choix de la personne pour la carte, et ce qu'il y avait avant « Agrandir » pour le rendre. */
  const [mapChoice, setMapChoice] = useState<MapSize | null>(null);
  const choiceBefore = useRef<MapSize | null>(null);
  const sheetBefore = useRef<SheetSize>("full");
  const desktop = useSyncExternalStore(subscribeDesktop, isDesktop, () => true);
  const size = shownSize({ choice: mapChoice, tab, step: outing.step, hasTrack: !!track });
  const reading = isReadingTab(tab);
  const frameLocked = useRef(false);
  // Carte couverte en entier (panneau plein écran) : son cadrage ne bouge pas.
  useLayoutEffect(() => {
    frameLocked.current = desktop ? size === "hidden" : sheet === "full";
  }, [desktop, size, sheet]);
  const api = useRef<MapApi | null>(null);
  const mapArea = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  /** Carte à côté du panneau, ou courte sur téléphone : fond, 2D/3D et rappel du fond passent dans le menu « Fond de carte ». */
  const compact = desktop ? size === "side" : sheet !== "peek";
  const sheetDrag = useSheetDrag(panel, setSheet);
  /** La carte passe sous l'en-tête et le panneau : on lui indique la partie qui reste visible. */
  const reframe = useCallback(() => {
    if (!mapArea.current || frameLocked.current) return;
    const box = (element: Element | null) => element?.getBoundingClientRect() ?? null;
    const padding = visiblePadding(box(mapArea.current)!, box(document.querySelector(".site-header")), box(panel.current));
    api.current?.pad(padding);
    setCovered(padding);
  }, []);
  useEffect(() => {
    const observer = new ResizeObserver(reframe);
    for (const element of [mapArea.current, panel.current]) if (element) observer.observe(element);
    return () => observer.disconnect();
  }, [reframe]);
  // Position de lecture : une par vue (onglet, et étape dans Préparer), rendue quand le panneau redevient lisible.
  const key = viewKey(tab, outing.step);
  const scrolls = useRef<Record<string, number>>({});
  const keyNow = useRef(key);
  const readable = useRef(true);
  const scroller = () => (desktop ? panel.current?.querySelector<HTMLElement>(".panel-content") : panel.current) ?? null;
  const saveScroll = () => {
    const element = scroller();
    if (element && readable.current) scrolls.current[keyNow.current] = element.scrollTop;
  };
  const onPanelScroll = (event: { currentTarget: HTMLElement }) => {
    if (readable.current && event.currentTarget === scroller()) scrolls.current[keyNow.current] = event.currentTarget.scrollTop;
  };
  const isReadable = size !== "large" && !(!desktop && sheet === "peek");
  useLayoutEffect(() => {
    keyNow.current = key;
    readable.current = isReadable;
    const element = scroller();
    if (isReadable && element) element.scrollTop = scrolls.current[key] ?? 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, isReadable, desktop]);
  // Le focus suit la commande qui prend la place de celle qu'on vient d'activer.
  const focusNext = useRef<"hide" | "reopen" | "enlarge" | null>(null);
  useEffect(() => {
    const target = focusNext.current;
    focusNext.current = null;
    if (target) document.querySelector<HTMLElement>(`[data-map-control="${target}"]`)?.focus();
  }, [size]);
  const enlarge = () => {
    saveScroll();
    choiceBefore.current = mapChoice;
    setMapChoice("large");
  };
  const leaveLarge = () => setMapChoice((now) => (now === "large" ? choiceBefore.current : now));
  const hideMap = () => {
    saveScroll();
    focusNext.current = "reopen";
    setMapChoice("hidden");
  };
  const reopenMap = () => {
    saveScroll();
    focusNext.current = "hide";
    setMapChoice("side");
  };
  const seeMapOnPhone = () => {
    saveScroll();
    sheetBefore.current = sheet;
    setSheet("peek");
  };
  const backToPanel = () => setSheet(sheetBefore.current === "peek" ? "full" : sheetBefore.current);
  /** La bulle d’une avalanche signalée a besoin de la carte : sur téléphone, le panneau se replie le temps de la lire. */
  const collapsedByBubble = useRef(false);
  const onObservedBubble = (open: boolean) => {
    const { collapsed, action } = bubblePanel(collapsedByBubble.current, { open, desktop, peek: sheet === "peek" });
    collapsedByBubble.current = collapsed;
    if (action === "collapse") seeMapOnPhone();
    else if (action === "restore") backToPanel();
  };
  /** Une seule bulle de carte à la fois : celle qui s’ouvre prend la place, et le panneau ne revient qu’après la dernière. */
  const [bubble, setBubble] = useState<"observed" | "carnet" | null>(null);
  /** En avance sur l’état : passer d’une bulle à l’autre ouvre puis ferme dans le même rendu. */
  const bubbleNow = useRef<"observed" | "carnet" | null>(null);
  const takeBubble = (owner: "observed" | "carnet", open: boolean) => {
    const before = bubbleNow.current;
    const after = open ? owner : before === owner ? null : before;
    bubbleNow.current = after;
    setBubble(after);
    if ((before === null) !== (after === null)) onObservedBubble(after !== null);
  };
  const panelCovers = !desktop && sheet !== "peek";
  // La carte n’est créée qu’après l’hydratation : ses réglages mémorisés (3D, thème) sont alors connus.
  const hydrated = useSyncExternalStore(subscribeNothing, () => true, () => false);

  const terrainStatus = terrain.status === "ok" ? "ok" : "unavailable";
  const view: ViewState = { mode: terrainStatus === "ok" ? prefs.mode : "2d", last3d, terrainStatus };
  const basemap = resolveBasemap({ preference: prefs.basemap, center: mapView, ignStatus: ign.status, photoStatus: photo.status, swissMapStatus: swissMap.status, swissPhotoStatus: swissPhoto.status });
  const inSwitzerland = isInSwitzerland(mapView.lng, mapView.lat) && !isInIgnCoverage(mapView.lng, mapView.lat);
  const swissRoutesOn = providers.swissSki.enabled && prefs.layers.swissRoutes;
  const slopesOn = providers.slopes.enabled && prefs.layers.slopes;
  const computedSlopesOn = providers.terrain.enabled && prefs.layers.computedSlopes;
  const aspectsOn = providers.terrain.enabled && prefs.layers.aspects;
  const slopes = slopesNotice({ on: slopesOn, center: mapView, zoom: mapView.zoom, failed: !!overlayFailed.slopes });
  const tracesOn = providers.ignTraces.enabled && prefs.layers.ignTraces;
  const reliefOn = providers.ignRelief.enabled && prefs.layers.ignRelief;
  const ignOverlays = [
    { id: "ignTraces" as const, source: "ign-traces", text: ignTexts.traces, notice: layerNotice({ on: tracesOn, center: mapView, zoom: mapView.zoom, minZoom: TRACES_MIN_ZOOM, failed: !!overlayFailed.ignTraces }) },
    { id: "ignRelief" as const, source: "ign-relief", text: ignTexts.relief, notice: layerNotice({ on: reliefOn, center: mapView, zoom: mapView.zoom, minZoom: RELIEF_MIN_ZOOM, failed: !!overlayFailed.ignRelief }) },
    { id: "swissRoutes" as const, source: "swiss-ski", text: swissTexts.routes, notice: layerNotice({ on: swissRoutesOn, center: mapView, zoom: mapView.zoom, minZoom: SWISS_ROUTES_MIN_ZOOM, failed: !!overlayFailed.swissRoutes, covers: isInSwitzerland }) },
  ];
  const palette = getDirection(ACTIVE_DIRECTION)[theme];
  const segments = track?.gpx.segments ?? NO_SEGMENTS;
  // Sur la carte : les repères du fichier, puis les points ajoutés par la personne.
  const waypoints = useMemo(() => {
    if (!track) return NO_WAYPOINTS;
    const added = outing.checkpoints.filter((c) => c.origin === "ajout").map(({ index, name }) => ({ lat: track.samples[index].lat, lon: track.samples[index].lon, ele: track.samples[index].ele, name }));
    return added.length ? [...track.gpx.waypoints, ...added] : track.gpx.waypoints;
  }, [track, outing.checkpoints]);

  const variantSegments = outing.variant?.gpx.segments ?? NO_SEGMENTS;
  /** Les itinéraires en ligne se lisent dans « Changer » avec une trace ; sans trace, dès qu'une recherche ou une fiche existe. */
  const routesShown = track ? isOpen("change") : routes.search.step !== "idle" || !!routes.open;
  // L'aperçu ne reste que tant que sa fiche est ouverte, à l'écran, dans l'onglet Trace (hors tracé à la main).
  const previewSegments = routePreview && tab === "trace" && draft === null && routesShown && routePreview.open === routes.open ? routePreview.segments : NO_SEGMENTS;
  // On ne pose des points que sur l'onglet Trace : ailleurs, toucher la carte ne change rien au tracé.
  const drawing = draft !== null && tab === "trace";
  const draftPoints = draft ?? NO_DRAFT;

  // Météo animée : rien ne part vers le DWD ni RainViewer avant le choix d'une couche.
  const weatherLayerDef = weatherLayerId === "none" ? null : weatherLayerById(weatherLayerId);
  // La barre de temps météo repousse les commandes de la carte vers le haut, sans les couvrir.
  const timeBar = !!weatherLayerDef && mapStatus !== "no-webgl";
  useEffect(() => {
    const root = mapArea.current?.parentElement;
    const bar = mapArea.current?.querySelector(".weather-time-bar");
    if (!root || !bar) return;
    const observer = new ResizeObserver(() => root.style.setProperty("--timebar-h", `${Math.ceil(bar.getBoundingClientRect().height)}px`));
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--timebar-h");
    };
  }, [timeBar]);
  // Sur une carte étroite, les sources passent sur plusieurs lignes : ce qui est au-dessus d'elles monte d'autant.
  useEffect(() => {
    const root = mapArea.current?.parentElement;
    const credit = mapArea.current?.querySelector(".maplibregl-ctrl-attrib");
    if (!root || !credit) return;
    // Une seule ligne : rien ne bouge. Au-delà, l'échelle passe au-dessus des sources.
    const observer = new ResizeObserver(() => {
      const height = Math.ceil(credit.getBoundingClientRect().height);
      root.style.setProperty("--attrib-extra", `${height > 30 ? height : 0}px`);
    });
    observer.observe(credit);
    return () => observer.disconnect();
  }, [mapStatus, compact]);
  // Les images du DWD (24 h à venir), d'EUMETView (6 h passées) et de GIBS (6 jours) partent de l'heure du choix de la couche (jamais du rendu du serveur).
  const [frameTimes, setFrameTimes] = useState<string[]>([]);
  const chooseWeatherLayer = (id: WeatherLayerId | "none") => {
    setWeatherLayerId(id);
    const source = id === "none" ? null : weatherLayerById(id).source;
    if (source === "dwd") setFrameTimes(dwdFrames(new Date()));
    if (source === "eumetsat") setFrameTimes(eumetviewFrames(new Date()));
    if (source === "gibs") setFrameTimes(gibsFrames(new Date()));
    // Les nuages s'ouvrent sur l'image la plus récente, la neige sur la veille, les autres couches sur la première heure.
    setWeatherFrame(source === "eumetsat" ? EUMETVIEW_FRAME_COUNT - 1 : source === "gibs" ? GIBS_DEFAULT_FRAME : 0);
    setWeatherPlaying(false);
    setWeatherImageFailed(false);
    // Sur téléphone, la barre de temps n'a de place que panneau replié : il se replie au choix d'une couche.
    if (id !== "none") setSheet("peek");
  };
  // Page laissée ouverte : les heures des nuages se recalculent toutes les 10 min et au retour sur l'onglet, jamais pendant la lecture.
  const refreshClouds = useEffectEvent(() => {
    if (weatherPlaying) return;
    const next = eumetviewRefresh(frameTimes, weatherFrameIndex, new Date());
    if (next.times === frameTimes) return;
    setFrameTimes(next.times);
    setWeatherFrame(next.index);
  });
  const cloudsActive = weatherLayerDef?.source === "eumetsat";
  useEffect(() => {
    if (!cloudsActive) return;
    const timer = window.setInterval(() => refreshClouds(), CLOUDS_REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshClouds();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [cloudsActive]);
  useEffect(() => {
    if (weatherLayerId !== "radar" || radar) return;
    let cancelled = false;
    void fetchRainviewer().then((answer) => {
      if (!cancelled) setRadar(answer);
    });
    return () => {
      cancelled = true;
    };
  }, [weatherLayerId, radar]);
  const weatherTimes: number[] =
    weatherLayerDef?.source === "dwd" || weatherLayerDef?.source === "eumetsat" || weatherLayerDef?.source === "gibs" ? frameTimes.map((iso) => new Date(iso).getTime())
    : weatherLayerDef?.source === "rainviewer" && radar?.status === "ok" ? radar.frames.map((frame) => frame.time * 1000)
    : [];
  const weatherFrameIndex = Math.min(weatherFrame, Math.max(0, weatherTimes.length - 1));
  const weatherTileUrl =
    weatherLayerDef?.source === "dwd" ? dwdTileUrl(providers.dwdWms.url, weatherLayerDef.layer!, frameTimes[weatherFrameIndex])
    : weatherLayerDef?.source === "eumetsat" && frameTimes[weatherFrameIndex] ? eumetviewTileUrl(providers.eumetview.url, frameTimes[weatherFrameIndex])
    : weatherLayerDef?.source === "gibs" && frameTimes[weatherFrameIndex] ? gibsTileUrl(providers.gibs.url, GIBS_SNOW_LAYER, frameTimes[weatherFrameIndex])
    : weatherLayerDef?.source === "rainviewer" && radar?.status === "ok" && radar.frames[weatherFrameIndex]
      ? rainviewerTileUrl(radar.host, radar.frames[weatherFrameIndex].path)
      : null;
  const weatherLegendUrl = weatherLayerDef?.source === "dwd" ? dwdLegendUrl(providers.dwdWms.url, weatherLayerDef.layer!) : null;
  const weatherLayer = useMemo(
    () => (weatherLayerDef && weatherTileUrl
      ? {
        id: weatherLayerDef.id, tiles: weatherTileUrl, tileSize: weatherLayerDef.tileSize ?? 256, opacity: weatherLayerDef.opacity, paint: weatherLayerDef.paint,
        maxzoom: weatherLayerDef.source === "rainviewer" ? RAINVIEWER_MAXZOOM : weatherLayerDef.maxzoom,
        attribution: weatherLayerDef.source === "eumetsat" ? eumetviewAttributionText(frameTimes.at(-1)) : weatherLayerDef.attributionText,
      }
      : null),
    [weatherLayerDef, weatherTileUrl, frameTimes],
  );
  useEffect(() => setWeatherImageFailed(false), [weatherTileUrl]);

  const styleInput = useMemo(
    () => ({ palette, providers, basemap: basemap.active, terrain: view.mode === "3d", layers: prefs.layers, segments, waypoints, variant: variantSegments, preview: previewSegments, draft: draftPoints, pistes: ski.pistes, bulletinMatch, weatherLayer, live: { segments: live.segments, position: live.position } }),
    [palette, basemap.active, view.mode, prefs.layers, segments, waypoints, variantSegments, previewSegments, draftPoints, ski.pistes, bulletinMatch, weatherLayer, live.segments, live.position],
  );

  const applyView = (change: ViewChange) => {
    setLast3d(change.state.last3d);
    if (change.state.mode !== prefs.mode) setPrefs({ ...prefs, mode: change.state.mode });
    api.current?.ease(change.camera);
  };
  const chooseMode = (mode: ViewMode) => applyView(switchMode(view, mode, api.current?.camera() ?? { pitch: 0, bearing: 0 }));

  const onTile = (service: "ign" | "photo" | "swiss-map" | "swiss-photo" | "terrain", ok: boolean) => {
    const event = ok ? "tile-ok" : "tile-error";
    if (service === "swiss-map" || service === "swiss-photo") {
      (service === "swiss-map" ? sendSwissMap : sendSwissPhoto)(event);
      return;
    }
    if (service === "photo") {
      sendPhoto(event);
      return;
    }
    if (service === "ign") {
      sendIgn(event);
      return;
    }
    if (sendTerrain(event) === "unavailable") applyView(setTerrainStatus(view, "unavailable", api.current?.camera()));
  };
  const retry = (service: "ign" | "terrain") => {
    if (service === "ign") {
      sendIgn("retry");
      api.current?.reload(["ign"]);
    } else {
      sendTerrain("retry");
      api.current?.reload(["terrain-dem", "hillshade-dem"]);
    }
  };

  /** L'adresse suit le panneau, sans ajouter d'étape au retour en arrière. */
  const writeUrl = (next: PanelTab) => {
    const href = panelHref(next);
    if (`${location.pathname}${location.search}` !== href) history.replaceState(null, "", href);
  };
  /** Sur téléphone, passer à un onglet de lecture ouvre le panneau en grand. */
  const opensFull = (next: PanelTab) => !isDesktop() && isReadingTab(next) && !reading;
  const openTab = (next: PanelTab) => {
    if (next !== tab) saveScroll();
    if (opensFull(next)) setSheet("full");
    setTab(next);
    writeUrl(next);
  };
  const showPanel = () => {
    setMapChoice((now) => (now === "large" ? choiceBefore.current : now));
    setSheet((now) => (now === "peek" ? "half" : now));
  };
  /** L'inverse : un onglet du haut ou une adresse demande un onglet ; le panneau se montre pour y répondre. */
  const onAsked = (next: PanelTab, asked: ReturnType<typeof parsePanelSection>) => {
    if (asked) {
      setExploreView(asked.view);
      if (asked.section) openFold(asked.section);
    }
    if (next === tab) return;
    saveScroll();
    setTab(next);
    showPanel();
    if (opensFull(next)) setSheet("full");
  };
  useEffect(() => {
    const show = () => showPanel();
    window.addEventListener(PANEL_SHOW_EVENT, show);
    return () => window.removeEventListener(PANEL_SHOW_EVENT, show);
  }, []);

  const fromParsed = (gpx: ParsedGpx, text: string, fileName: string, demo: boolean): LoadedTrack =>
    ({ gpx, samples: buildProfile(gpx.segments), stats: computeStats(gpx.segments), fileName, demo, text });
  /** Un gros fichier se lit dans un worker : la page ne se fige pas pendant l'analyse. */
  const readGpx = async (text: string, fileName: string, demo: boolean) => fromParsed(await readGpxOffThread(text, makeGpxWorker), text, fileName, demo);
  const showTrack = (next: LoadedTrack, tabAfter: PanelTab, prepare: () => void) => {
    // Le panneau prend sa taille avant le cadrage.
    flushSync(() => {
      setTrack(next);
      setDraft(null);
      prepare();
      setCursor(null);
      setGpxError(null);
      setOpenError(null);
      // La nouvelle trace s'ouvre sur ses chiffres, pas sur les commandes qui l'ont chargée.
      setFolds((now) => new Set([...now].filter((key) => key !== "change" && key !== "routes")));
      setTab(tabAfter);
      setSheet("half");
      setMapChoice((now) => (now === "large" ? choiceBefore.current : now));
    });
    writeUrl(tabAfter);
    reframe();
    const bounds = trackBounds([...next.gpx.segments]);
    if (bounds) api.current?.fit(bounds);
  };
  /** Trace dessinée ici : petite, lue tout de suite. */
  const loadDrawn = (text: string) => showLoaded(fromParsed(parseGpx(text), text, DRAWN_FILE, false));
  const showLoaded = (next: LoadedTrack) => {
    const fromFile = checkpointsFromFile(next.samples, next.gpx.waypoints);
    showTrack(next, "trace", () => outing.startFrom(next.gpx.name, fromFile.checkpoints, fromFile.tooFar));
  };
  const openSaved = async (saved: SavedOuting) => {
    // Un brouillon sans tracé se reprend dans le parcours.
    if (!saved.main) return location.assign(prepHref(saved.prep?.step ?? "lieu", saved.id));
    try {
      const next = await readGpx(saved.main.text, saved.main.fileName, saved.main.demo);
      const variant = saved.variant ? { ...saved.variant, gpx: await readGpxOffThread(saved.variant.text, makeGpxWorker) } : null;
      showTrack(next, "sortie", () =>
        outing.restore({
          title: saved.title, savedId: saved.id, base: saved, status: saved.status, done: saved.done, timing: saved.timing, tooFar: saved.tooFar, planB: saved.planB, rating: saved.rating, details: saved.details, checklist: saved.checklist, pack: saved.pack, huts: saved.huts, nights: saved.nights, dayStarts: saved.dayStarts, prep: saved.prep, variant,
          checkpoints: saved.checkpoints.filter((c) => c.index < next.samples.length),
        }),
      );
    } catch (error) {
      console.warn("Sortie illisible", error);
      setOpenError(fr.saved.unopenable);
    }
  };
  const flyFromPanel = (center: [number, number], zoom: number) => {
    // Depuis la synthèse, la carte peut être masquée. La hauteur du panneau est retenue pour y revenir.
    flushSync(() => {
      seeMapOnPhone();
      if (size === "hidden") setMapChoice("side");
    });
    reframe();
    api.current?.flyTo(center, zoom);
  };
  const startDrawing = (from: DraftPoint[]) => {
    setDraft(from);
    setCursor(null);
    setGpxError(null);
    openTab("trace");
    setSheet("half");
  };
  // Le point météo se choisit dans l'onglet Météo, ou dans l'étape Conditions de « Préparer » : nulle part ailleurs.
  const weatherShown = providers.weather.enabled && (tab === "meteo" || (tab === "sortie" && !!track && outing.step === "conditions"));
  const { timing, checkpoints, details, rating } = outing;
  const passage = useMemo(() => (track ? passageOf(track.gpx.segments, { timing, checkpoints, details, rating }) : null), [track, timing, checkpoints, details, rating]);
  const now = useNow();
  const notices = weatherNotices({ step: weather.step, shown: weather.shown, point: weather.point, now, outingDate: details.date, passage });
  const noticesShown = notices.length > 0 && (desktop ? size === "large" : sheet === "peek" && reading);
  /** Alertes demandées depuis le bandeau alors que le panneau Météo n'était pas encore arrivé. */
  const noticesAsked = useRef(false);
  const toNotices = () => {
    // Deux recherches : l'alerte est dans la section, un seul sélecteur rendrait toujours la section.
    const inPanel = (id: string) => document.querySelector<HTMLElement>(`.panel-content [data-testid="${id}"]`);
    const target = inPanel("weather-alerts") ?? inPanel("weather-read");
    target?.scrollIntoView({ block: "start" });
    target?.focus({ preventScroll: true });
    return !!target;
  };
  useEffect(() => {
    if (noticesAsked.current && (!weatherShown || toNotices())) noticesAsked.current = false;
  });
  /** Du bandeau posé sur la carte aux alertes écrites en haut de la prévision, sur l'onglet Météo si besoin. */
  const seeNotices = () => {
    flushSync(() => {
      if (desktop) leaveLarge();
      else backToPanel();
      if (!weatherShown) openTab("meteo");
    });
    noticesAsked.current = !toNotices();
  };
  const outingCode = outingBlock.use(tab === "sortie");
  const weatherCode = weatherBlock.use(tab === "meteo" || (tab === "sortie" && outing.step === "conditions"));
  const exploreCode = exploreBlock.use(tab === "explorer");
  // Avec une trace, la recherche d'itinéraire reste montée dans « Changer », repliée ou non.
  const routesCode = routesBlockCode.use(!!track || routesShown);
  // Le réseau peut tomber en cours de page : les blocs arrivent d'avance au premier geste, et sans l'attendre
  // quand une trace ou des sorties enregistrées sont là. Sans rien de cela, ils ne pèsent pas sur l'arrivée.
  useEffect(() => {
    const stop = () => FIRST_GESTURES.forEach((type) => window.removeEventListener(type, first, true));
    const first = () => {
      stop();
      preloadBlocks();
    };
    FIRST_GESTURES.forEach((type) => window.addEventListener(type, first, { capture: true, passive: true }));
    hasSavedOutings().then((saved) => saved && first(), (error: unknown) => console.warn("Sorties enregistrées illisibles", error));
    return stop;
  }, []);
  useEffect(() => {
    if (track) preloadBlocks();
  }, [track]);
  const weatherPanel = weatherCode.module ? <>{weatherCode.status}<weatherCode.module.WeatherPanel weather={weather} avalanche={avalanche} euregio={euregio} french={braAvailable ? french : null} passage={passage} segments={track?.gpx.segments ?? null} highPoint={track ? track.samples.reduce((top, s) => (s.ele !== null && (top === null || s.ele > top.ele) ? { lat: s.lat, lng: s.lon, ele: s.ele } : top), null as { lat: number; lng: number; ele: number } | null) : null} onCenter={() => weather.choose({ lat: mapView.lat, lng: mapView.lng })} /></> : weatherCode.status;
  const pick = ({ lng, lat }: { lng: number; lat: number }) => {
    if (drawing) setDraft((now) => now && addDraftPoint(now, { lat, lon: lng }));
    else if (weatherShown) weather.choose({ lat, lng });
  };
  const finishDrawing = () => {
    if (draft && draft.length > 1) loadDrawn(draftToGpx(draft));
  };
  const resumable = track?.fileName === DRAWN_FILE ? draftFromGpx(track.gpx) : null;
  const [elevating, setElevating] = useState(false);
  const [elevateError, setElevateError] = useState<string | null>(null);
  const addElevations = async () => {
    if (!resumable) return;
    setElevating(true);
    setElevateError(null);
    const result = await elevateFromRelief(resumable, providers.terrain);
    setElevating(false);
    if (result.status === "ok") loadDrawn(draftToGpx(resumable, result.elevated));
    else setElevateError(result.status === "incomplete" ? frExplorateur.draw.incomplete(result.missing) : result.status === "too-wide" ? frExplorateur.draw.tooWide : frExplorateur.draw.reliefOff);
  };
  /** Mêmes points, autres altitudes : la préparation en cours est gardée. */
  const applyAltitudes = async (text: string) => {
    const base = track;
    if (!base) return;
    const next = await readGpx(text, base.fileName, base.demo);
    if (shownTrack.current === base) setTrack(next);
  };
  const showParking = (parking: Parking) => {
    setParked({ lng: parking.lng, lat: parking.lat, name: parking.name ?? "Parking sans nom", kind: "parking", track });
    flyFromPanel([parking.lng, parking.lat], 16);
  };
  /** Même repère que pour un parking, posé à l'entrée du tracé dans la zone. */
  const showZone = (zone: TouchedZone) => {
    const [lng, lat] = zone.at;
    setParked({ lng, lat, name: zone.name ?? "Zone sans nom", kind: "zone", track });
    flyFromPanel([lng, lat], 14);
  };
  const showPlace = (place: Place) => {
    places.mark(place);
    flyFromPanel([place.lng, place.lat], place.zoom);
  };
  /** Itinéraire camptocamp trouvé par son nom : même fiche que la liste « autour du centre », et la carte vient dessus. */
  /** Fiche ouverte depuis les résultats par nom : à sa fermeture, le clavier revient sur sa ligne. */
  const fromName = useRef<string | null>(null);
  const openKey = routes.open ? `${routes.open.route.source}-${routes.open.route.id}` : null;
  const shownKey = useRef<string | null>(null);
  useEffect(() => {
    const closed = shownKey.current;
    shownKey.current = openKey;
    if (openKey || !closed || closed !== fromName.current) return;
    fromName.current = null;
    document.querySelector<HTMLElement>(`.trace-search [data-route="${closed}"]`)?.focus();
  }, [openKey]);
  const showSearchedRoute = async (route: RouteSummary) => {
    fromName.current = `${route.source}-${route.id}`;
    if (track) openFold("change");
    openTab("trace");
    const answer = await routes.openRoute(route, mapView);
    if (answer?.status === "ok") {
      const bounds = trackBounds(routeSegments(answer.route.segments));
      if (bounds) api.current?.fit(bounds);
    }
  };
  /** Lieu choisi dans la barre de l'onglet Trace : ses itinéraires autour, dans la ligne « Chercher un itinéraire » ou « Changer ». */
  const chosenActivity = routes.choice && routes.choice.from === outing.rating.activity ? routes.choice.value : outing.rating.activity;
  /** Cadrage de la dernière recherche dans la zone (ou de l'arrivée) : « Rechercher dans cette zone » attend que la carte s'en éloigne. */
  const [zoneFrom, setZoneFrom] = useState<MapView>(() => ({ lng: CARTE_VIEW.center[0], lat: CARTE_VIEW.center[1], zoom: CARTE_VIEW.zoom }));
  const routesAround = (place: Place) => {
    if (track) openFold("change");
    setZoneFrom({ lng: place.lng, lat: place.lat, zoom: place.zoom });
    void routes.find({ lat: place.lat, lng: place.lng }, chosenActivity);
  };
  const searchZone = () => {
    setZoneFrom(mapView);
    if (track) openFold("change");
    openTab("trace");
    // Sur téléphone, la liste monte sous la carte : on garde la zone cherchée en vue.
    if (!isDesktop()) setSheet("half");
    void routes.find({ lat: mapView.lat, lng: mapView.lng }, chosenActivity);
  };
  /** Même repère que la recherche de lieux. */
  const mappedHuts = useMemo(
    () => (refuges.mapped && refuges.search.step === "found" ? refuges.search.answer.huts.map(({ id, lng, lat, name }) => ({ id, lng, lat, name })) : []),
    [refuges.mapped, refuges.search],
  );
  /** Toucher un repère ouvre la fiche du refuge, dans l'onglet Explorer. */
  const onHutMarker = (id: number) => {
    const found = refuges.search.step === "found" ? refuges.search.answer.huts.find((hut) => hut.id === id) : undefined;
    if (!found) return;
    setExploreView("chercher");
    openFold("refuges");
    openTab("explorer");
    void refuges.show(found);
  };
  const showHut = (hut: { id: number | string; name: string; kind: string; lng: number; lat: number }) => showPlace({ id: `refuge-${hut.id}`, name: hut.name, kind: hut.kind, where: "", lng: hut.lng, lat: hut.lat, zoom: 14 });
  /** Vrai quand la trace est chargée ; faux quand elle est refusée (l'erreur est alors dite dans l'onglet Trace). */
  const readTrack = async (read: () => Promise<string>, fileName: string, demo = false): Promise<boolean> => {
    setBusy(true);
    try {
      showLoaded(await readGpx(await read(), fileName, demo));
      return true;
    } catch (error) {
      // La trace déjà affichée est conservée quand le nouveau fichier est refusé.
      setGpxError(error instanceof GpxError ? fr.gpxErrors[error.code] : fr.gpxUnreadable);
      openTab("trace");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const onFile = (file: File) => {
    if (file.size > GPX_LIMITS.maxBytes) setGpxError(fr.gpxErrors["too-large"]);
    else void readTrack(() => file.text(), file.name);
  };
  /** Pose une variante à côté de la trace ouverte ; la préparation en cours est gardée. */
  /** Vrai quand la variante est posée. */
  const setVariantFromText = async (text: string, fileName: string): Promise<boolean> => {
    const base = track;
    if (!base) return false;
    try {
      const gpx = await readGpxOffThread(text, makeGpxWorker);
      // La trace a changé pendant l'analyse : la variante n'a plus de trace à côté de laquelle se poser.
      if (shownTrack.current !== base) return false;
      outing.update({ variant: { gpx, fileName, text }, variantError: null });
      // Les deux traces dans la partie visible.
      const bounds = trackBounds([...base.gpx.segments, ...gpx.segments]);
      if (bounds) api.current?.fit(bounds);
      return true;
    } catch (error) {
      outing.update({ variantError: error instanceof GpxError ? fr.gpxErrors[error.code] : fr.gpxUnreadable });
      return false;
    }
  };
  const onVariant = async (file: File) => {
    if (!track) return;
    if (file.size > GPX_LIMITS.maxBytes) {
      outing.update({ variantError: fr.gpxErrors["too-large"] });
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      outing.update({ variantError: fr.gpxUnreadable });
      return;
    }
    await setVariantFromText(text, file.name);
  };
  /** Aperçu d'un itinéraire en ligne : la carte le cadre, l'onglet et la trace ouverte ne changent pas. */
  const previewRoute = (lines: RouteDetails["segments"]) => {
    if (!routes.open) return;
    const segments = routeSegments(lines);
    setRoutePreview({ open: routes.open, segments });
    const bounds = trackBounds(segments);
    if (bounds) api.current?.fit(bounds);
  };
  /** Comme l'import d'un fichier : la préparation repart de zéro. L'aperçu ne part qu'une fois la trace chargée. */
  const loadRoute = async (details: LoadedRoute) => {
    if (await readTrack(() => routeGpx(details), routeFileName(details.source, details.id))) setRoutePreview(null);
  };
  /** Même GPX, posé en variante : la préparation en cours est gardée. */
  const addRouteVariant = async (details: LoadedRoute) => {
    const base = track;
    setBusy(true);
    let posed = false;
    try {
      const text = await routeGpx(details);
      // La trace a été retirée ou remplacée pendant la lecture du relief : il n'y a plus rien à côté de quoi la poser.
      if (!base || shownTrack.current !== base) return;
      posed = await setVariantFromText(text, routeFileName(details.source, details.id));
    } catch {
      outing.update({ variantError: fr.gpxUnreadable });
    } finally {
      setBusy(false);
    }
    if (posed) setRoutePreview(null);
    // La variante, ou ce qui l'a empêchée, se lit dans « Préparer », à l'étape Itinéraire.
    outing.update({ step: "itineraire" });
    openTab("sortie");
  };
  const swapWithVariant = () => {
    const { variant } = outing;
    if (!track || !variant) return;
    // Déjà lue quand elle a été posée : pas de nouvelle analyse.
    const next = fromParsed(variant.gpx, variant.text, variant.fileName, variant.demo ?? false);
    const plans = swapPlans(outing, variant.prep, next.gpx);
    const ratings = swapRatings(outing.rating, variant.rating);
    flushSync(() => {
      setTrack(next);
      setCursor(null);
      outing.update({ ...plans.next, rating: ratings.main, variant: { gpx: track.gpx, fileName: track.fileName, text: track.text, demo: track.demo, prep: plans.kept, rating: ratings.variant }, variantError: null });
    });
    const bounds = trackBounds([...next.gpx.segments, ...track.gpx.segments]);
    if (bounds) api.current?.fit(bounds);
  };
  const onDemo = () =>
    void readTrack(async () => {
      const response = await fetch("/demo/boucle-fictive.gpx");
      if (!response.ok) throw new Error("démo indisponible");
      return response.text();
    }, "boucle-fictive.gpx", true);

  const recenter = () => {
    const bounds = track && trackBounds(track.gpx.segments);
    if (bounds) api.current?.fit(bounds);
  };
  const onMapReady = (next: MapApi | null) => {
    api.current = next;
    reframe();
  };
  const onStatus = (status: MapStatus) => {
    setMapStatus(status);
    const bounds = track && trackBounds(track.gpx.segments);
    if (status === "ready" && bounds) api.current?.fit(bounds);
  };
  const onTrackPoint = ({ lng, lat }: { lng: number; lat: number }) => {
    if (!track) return;
    let best = -1;
    let score = Number.POSITIVE_INFINITY;
    const k = Math.cos((lat * Math.PI) / 180);
    track.samples.forEach((sample, i) => {
      const value = ((sample.lon - lng) * k) ** 2 + (sample.lat - lat) ** 2;
      if (value < score) [best, score] = [i, value];
    });
    if (best >= 0) setCursor(best);
  };
  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) onFile(file);
  };

  // Un suivi en cours, en pause ou à récupérer ne se replie pas et passe en tête de l'onglet.
  const tracking = !!live.track || live.storageStatus === "error" || live.storageStatus === "full";
  // Ouvert aussi : après « Supprimer cette trace », la ligne reste dépliée là où la personne agit.
  if (tracking && !folds.has("gps")) openFold("gps");
  const wasTracking = useRef(tracking);
  useEffect(() => {
    const element = scroller();
    // Lancé depuis l'entrée du bas : le bloc monte en tête, le panneau le suit.
    if (tracking && !wasTracking.current && element) element.scrollTop = 0;
    wasTracking.current = tracking;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracking]);
  const onTrace = tab === "trace" && !draft;

  // Une fiche ouverte prend la place des résultats : la barre garde la requête, les résultats reviennent au retour.
  const searchBlock = onTrace && <TraceSearch key="search" search={places} resultsHidden={!!routes.open} onPick={showPlace} onPickRoute={(route) => void showSearchedRoute(route)} onAround={routesAround} />;
  const routesSection = ROUTES_ENABLED && (
    <>
      {routesCode.status}
      {routesCode.module && (
        <routesCode.module.RoutesSection
          routes={routes} closures={closures} activity={outing.rating.activity} onPreview={previewRoute} onLoad={(details) => void loadRoute(details)} onVariant={(details) => void addRouteVariant(details)} hasTrack={!!track} busy={busy} onImport={onFile}
          backLabel={places.state.step === "found" && routes.search.step !== "found" ? fr.routes.backToResults : undefined}
        />
      )}
    </>
  );
  const routesBlock = onTrace && !track && routesShown && <div key="routes" className="stack">{routesSection}</div>;
  const startBlock = onTrace && !track && !routesShown && places.state.step !== "found" && (
    <SortieStart key="start" onOpen={(saved) => void openSaved(saved)} onMassif={(massif) => flyFromPanel(massif.center, massif.zoom)} />
  );
  const gpxPanel = onTrace && (track || !routes.open || gpxError) && (
    <GpxPanel
      key="gpx" isOpen={isOpen} onToggle={toggleFold}
      onDraw={() => startDrawing([])} onResume={resumable ? () => startDrawing(resumable) : undefined} onElevate={resumable && providers.terrain.enabled ? () => void addElevations() : undefined} onAltitudes={providers.terrain.enabled ? (text) => void applyAltitudes(text) : undefined} variantText={outing.variant?.text} elevating={elevating} elevateError={elevateError} elevated={track?.gpx.segments[0]?.name === ELEVATED_NAME} reliefAltitudes={!!track?.gpx.origin && track.stats.elevation !== "absent"} track={track} error={gpxError} busy={busy} cursor={cursor} onCursor={setCursor} onFile={onFile} onRecenter={recenter} onPrepare={() => openTab("sortie")}
      onRemove={() => { setTrack(null); setCursor(null); setGpxError(null); toggleFold("change"); outing.clear(); }}
      bulletin={track && providers.terrain.enabled ? <BulletinCrossing key={track.fileName + track.stats.pointCount + track.gpx.altitudes} track={track} avalanche={avalanche} euregio={euregio} onPortions={setBulletinMatch} /> : undefined}
      onConditions={providers.weather.enabled ? () => openTab("meteo") : undefined}
      routes={<>{track && searchBlock}{routesSection}</>}
    />
  );
  const liveBlock = tab === "trace" && (!draft || tracking) && (
    <Fold key="live" title={tracking || track ? frSuivi.liveTrack.title : frExplorateur.traceStart.gps} hint={track ? undefined : frExplorateur.traceStart.gpsHint} open={isOpen("gps")} onToggle={() => toggleFold("gps")} pinned={tracking}>
      <LiveTrackPanel live={live} hasOpenTrack={!!track} hasDraft={!!draft?.length} onOpenAsTrack={(text, fileName) => void readTrack(() => Promise.resolve(text), fileName)} />
    </Fold>
  );
  // Toujours monté : l'envoi des points continue hors de l'onglet Trace.
  const shareBlock = providers.accounts.enabled && <ShareSection key="share" live={live} visible={tab === "trace" && (!draft || tracking)} unfolded={tracking || isOpen("gps")} />;
  const start = track && trackStart(track.gpx.segments);
  const parkingBlock = onTrace && start && providers.routes.osm.enabled && (
    <Fold key="parkings" title="Parkings et transports" open={isOpen("parkings-start")} onToggle={() => toggleFold("parkings-start")}>
      {isOpen("parkings-start") && <ParkingsSection parkings={startParkings} origin="start" point={start} outingDate={details.date} onShow={showParking} onUnmark={unmarkParking} />}
    </Fold>
  );
  const roadsBlock = onTrace && start && (
    <Fold key="roads" title="Routes et cols" open={isOpen("roads")} onToggle={() => toggleFold("roads")}>
      {isOpen("roads") && <RoutesSection roads={roadEvents} point={start} />}
    </Fold>
  );
  const unmarkZone = parked?.kind === "zone" ? () => setParked(null) : undefined;
  const zonesBlock = onTrace && track && (
    <Fold key="zones" title="Zones protégées" open={isOpen("zones")} onToggle={() => toggleFold("zones")}>
      {isOpen("zones") && <ZonesSection zones={zones} segments={track.gpx.segments} onShow={showZone} onUnmark={unmarkZone} />}
    </Fold>
  );
  const closuresBlock = onTrace && track && swissTrack && (
    <Fold key="closures" title={frTraces.closuresTitle} open={isOpen("closures")} onToggle={() => toggleFold("closures")}>
      {isOpen("closures") && <SwissClosures closures={closures} search={track.gpx.segments} lines={track.gpx.segments.map((segment) => segment.points)} partial={!!(track.gpx.origin?.cut || track.gpx.origin?.gaps)} title="h3" />}
    </Fold>
  );
  const footer = onTrace && (track || !routes.open) && <TraceFooter key="footer" busy={busy} onDemo={track ? undefined : onDemo} onPlaces={() => openTab("explorer")} />;

  const layersShown = shownLayers({ layers: prefs.layers, slopesAvailable: providers.slopes.enabled, aspectsAvailable: providers.terrain.enabled, weatherLayer: weatherLayerId, pistes: ski.pistes.length > 0, photo: prefs.basemap === "photo" && (inSwitzerland ? providers.swissPhoto : providers.ignPhoto).enabled, swissPhoto: inSwitzerland });
  const weatherValidity = weatherLayerDef
    ? `${weatherTimes[weatherFrameIndex] === undefined ? "heure inconnue" : weatherLayerDef.source === "gibs" ? dayLabel(weatherTimes[weatherFrameIndex]) : timeLabel(weatherTimes[weatherFrameIndex], weatherLayerDef.source === "eumetsat")} · ${frExplorateur.weatherLayers.nature[weatherLayerDef.nature]}`
    : null;
  /** Depuis la barre de temps, sur téléphone. */
  const changeLayer = () => {
    setExploreView("couches");
    openFold("meteo");
    openTab("explorer");
    setSheet("half");
  };

  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const menuOpened = compact && menuOpen;
  useEffect(() => {
    if (!menuOpened) return;
    const outside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [menuOpened]);
  const centerText = `Centre ${mapView.lat.toFixed(4)}, ${mapView.lng.toFixed(4)} · zoom ${mapView.zoom.toFixed(1)}`;
  const chooseBasemap = (value: BasemapId) => {
    if (value === "ign" && ign.status === "unavailable") retry("ign");
    // La source de la photo est retirée après une panne : la remettre suffit à redemander ses images.
    if (value === "photo" && photo.status === "unavailable") sendPhoto("retry");
    if (value === "ign" && swissMap.status === "unavailable") sendSwissMap("retry");
    if (value === "photo" && swissPhoto.status === "unavailable") sendSwissPhoto("retry");
    if (value === "photo" && prefs.basemap !== "photo") beforePhoto.current = prefs.basemap;
    setPrefs({ ...prefs, basemap: value });
  };
  const basemapSwitch = (
    <Segmented<BasemapId>
      legend="Fond de carte" value={prefs.basemap} onChange={chooseBasemap}
      options={[{ value: "topo-alpes", label: frExplorateur.basemaps["topo-alpes"] }, { value: "ign", label: inSwitzerland && providers.swissMap.enabled ? frExplorateur.basemaps["swiss-map"] : frExplorateur.basemaps.ign }, ...(providers.ignPhoto.enabled ? [{ value: "photo" as const, label: frExplorateur.basemaps.photo }] : [])]}
    />
  );
  const modeSwitch = (
    <Segmented<ViewMode>
      legend="Vue en deux ou trois dimensions" value={view.mode} onChange={chooseMode}
      options={[{ value: "2d", label: "2D" }, { value: "3d", label: "3D", disabled: terrainStatus === "unavailable", title: terrainStatus === "unavailable" ? "Relief indisponible" : "Relief réel, non exagéré" }]}
    />
  );
  const mapMenu = compact && (
    <div
      ref={menu} className="map-menu-wrap"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !menuOpened) return;
        event.stopPropagation();
        setMenuOpen(false);
        menu.current?.querySelector<HTMLElement>(".map-menu-button")?.focus();
      }}
    >
      <button type="button" className="map-control map-menu-button" aria-expanded={menuOpened} aria-controls="map-menu" aria-label={frExplorateur.mapMenu.label} onClick={() => setMenuOpen(!menuOpened)}>{frExplorateur.mapMenu.short}</button>
      {menuOpened && (
        <div id="map-menu" className="map-menu" role="group" aria-label={frExplorateur.mapMenu.popup}>
          {basemapSwitch}
          {modeSwitch}
          <p className="chip" data-testid="active-basemap">Fond affiché : <strong>{frExplorateur.basemaps[basemap.active]}</strong></p>
          <p className="map-menu-center">{centerText}</p>
        </div>
      )}
    </div>
  );
  const gaps = stepGaps(outing);
  const states = railStates({
    hasTrack: !!track, routeOpen: !!routes.open, gaps: gaps.objectif.length + gaps.itineraire.length + gaps.equipe.length, saved: !!outing.savedId,
    weather: weather.point ? { asking: weather.step === "asking", askedAt: weather.shown?.askedAt ?? null } : null,
  });
  const railItems: RailItem[] = RAIL.map((item) => ({ ...item, state: states[item.id] }));
  /** Dernière étape ouverte avant le récapitulatif : « Organisation » y ramène. */
  const lastStep = useRef<StepId>("objectif");
  if (outing.step !== "fiche") lastStep.current = outing.step;
  const openRail = (id: RailId) => {
    const next: PanelTab = id === "organisation" || id === "recap" ? "sortie" : id;
    if (id === "recap" && outing.step !== "fiche") outing.update({ step: "fiche" });
    if (id === "organisation" && outing.step === "fiche") outing.update({ step: lastStep.current });
    const full = opensFull(next);
    openTab(next);
    if (sheet === "peek" && !full) setSheet("half");
  };
  const zoneShown = ROUTES_ENABLED && tab === "trace" && !draft && mapStatus === "ready" && framingChanged(zoneFrom, mapView);
  const step = (direction: 1 | -1) => setSheet(SHEET_ORDER[Math.max(0, Math.min(2, SHEET_ORDER.indexOf(sheet) + direction))]);
  const selected = cursor === null || !track ? null : track.samples[cursor];
  const ready = mapStatus === "ready";

  return (
    <div
      ref={root} className="explorer" data-drawing={drawing || undefined} data-mode={view.mode} data-basemap={basemap.active} data-map-status={mapStatus} data-sheet={sheet} data-weather={weatherLayerDef ? "on" : undefined} data-map={size} data-compact={compact || undefined} data-reading={reading ? "" : undefined} data-panel={size === "large" ? "closed" : "open"}
      onDragOver={(event) => event.dataTransfer.types.includes("Files") && event.preventDefault()}
      onDrop={onDrop}
    >
      <section ref={panel} className="panel" aria-label="Panneau de la carte" hidden={desktop && size === "large"} onScroll={onPanelScroll}>
        {size === "hidden" && (
          <div className="map-bar"><button type="button" className="map-control" data-map-control="reopen" onClick={reopenMap}>{frExplorateur.mapSize.reopen}</button></div>
        )}
        <div className="sheet-handle" {...sheetDrag}>
          <button type="button" onClick={() => step(1)} disabled={sheet === "full"} aria-label="Agrandir le panneau"><Icon name="up" /></button>
          <button type="button" className="map-control sheet-handle-map" onClick={sheet === "peek" ? backToPanel : seeMapOnPhone}>{sheet === "peek" ? frExplorateur.mapSize.backTo[tab] : frExplorateur.mapSize.seeMap}</button>
          <button type="button" onClick={() => step(-1)} disabled={sheet === "peek"} aria-label="Réduire le panneau"><Icon name="down" /></button>
        </div>
        {track && (tab === "sortie" || tab === "meteo") ? (
          <>
            <div className="sr-only">{intro}</div>
            <OutingHeader track={track} outing={outing} section={sectionLabel(tab, outing.step)} />
          </>
        ) : intro}
        <Suspense fallback={null}><PanelUrl onAsk={onAsked} /></Suspense>
        <Suspense fallback={null}><MassifUrl ready={ready} onMassif={(massif) => api.current?.flyTo(massif.center, massif.zoom)} /></Suspense>
        <SortieRail items={railItems} current={railFor(tab, outing.step)} onOpen={openRail} />
        <div role="tabpanel" id="panel-content" aria-labelledby={tab === "explorer" ? "explorer-title" : `tab-${railFor(tab, outing.step)}`} className="panel-content" onScroll={onPanelScroll}>
          {/* Les clés gardent chaque bloc monté quand le suivi passe en tête. */}
          <div className="stack trace-tab">
            {tracking ? [liveBlock, shareBlock, !track && searchBlock, routesBlock, startBlock, gpxPanel, parkingBlock, roadsBlock, zonesBlock, closuresBlock, footer] : [!track && searchBlock, routesBlock, startBlock, gpxPanel, parkingBlock, roadsBlock, zonesBlock, closuresBlock, liveBlock, shareBlock, footer]}
          </div>
          {tab === "trace" && draft && (
            <DrawPanel
              points={draft} replaces={!!track} error={gpxError} onChange={setDraft} onFinish={finishDrawing} onCancel={() => setDraft(null)}
              onAddCenter={() => setDraft((now) => now && addDraftPoint(now, { lat: mapView.lat, lon: mapView.lng }))}
            />
          )}
          {tab === "sortie" && outingCode.status}
          {tab === "sortie" && outingCode.module && (
            <outingCode.module.OutingPanel
              track={track} outing={outing} cursor={cursor} openError={openError} onCursor={setCursor} onImport={() => openTab("trace")}
              onVariant={(file) => void onVariant(file)} onSwap={swapWithVariant} onOpen={(saved) => void openSaved(saved)} conditions={providers.weather.enabled ? weatherPanel : undefined}
              synthesisSources={{ weather, avalanche, euregio, french: braAvailable ? french : null, webcams: webcamsAvailable ? webcams : null, passage }}
              nearby={{ parkings: providers.routes.osm.enabled ? startParkings : null, outingDate: details.date, roads: roadEvents, zones, isOpen, toggle: toggleFold, onShowParking: showParking, onShowZone: showZone, onUnmarkParking: unmarkParking, onUnmarkZone: unmarkZone }}
            />
          )}
          {tab === "meteo" && weatherPanel}
          {tab === "explorer" && (
            <div className="stack">
              <div className="explore-head">
                <h2 id="explorer-title">{frExplorateur.explore.title}</h2>
                <button type="button" className="button button-quiet" onClick={() => openTab("trace")}>{frExplorateur.explore.back}</button>
              </div>
              {exploreCode.status}
              {exploreCode.module && ((blocks) => (
                <div className="stack">
                <div className="explore-views" role="group" aria-label={frExplorateur.explore.views}>
                  {(["chercher", "couches"] as const).map((view) => (
                    <button key={view} type="button" className="button" aria-pressed={exploreView === view} onClick={() => setExploreView(view)}>
                      {view === "chercher" ? frExplorateur.explore.search : frExplorateur.explore.layers(layersShown.length + Number(observedOn) + Number(carnetOn))}
                    </button>
                  ))}
                </div>
                <div className="stack" hidden={exploreView !== "chercher"}>
                  <blocks.PlacesPanel search={places} onPick={showPlace} onPickRoute={(route) => void showSearchedRoute(route)} />
                  <section aria-labelledby="around-title" className="folds">
                    <h2 id="around-title">{frExplorateur.explore.around}</h2>
                    {providers.refuges.enabled && (
                      <Fold title={fr.refuges.title} open={isOpen("refuges")} onToggle={() => toggleFold("refuges")}>
                        <blocks.RefugesSection refuges={refuges} center={mapView} segments={segments} onShow={showHut} kept={track ? outing.huts : null} onKeep={(hut) => outing.update((now) => ({ huts: keepHut(now.huts, hut, new Date().toISOString().slice(0, 10)) }))} />
                      </Fold>
                    )}
                    {providers.routes.osm.enabled && (
                      <Fold id="ski" title="Domaines skiables" open={isOpen("ski")} onToggle={() => toggleFold("ski")}>
                        <blocks.SkiSection ski={ski} center={mapView} onShow={(area) => api.current?.flyTo([area.center.lng, area.center.lat], 13)} />
                      </Fold>
                    )}
                    {providers.routes.osm.enabled && (
                      <Fold title="Parkings" open={isOpen("parkings")} onToggle={() => toggleFold("parkings")}>
                        {isOpen("parkings") && <ParkingsSection parkings={centerParkings} origin="center" point={mapView} outingDate={details.date} onShow={showParking} onUnmark={unmarkParking} />}
                      </Fold>
                    )}
                    {webcamsAvailable && (
                      <Fold title={frExplorateur.webcams.title} open={isOpen("webcams")} onToggle={() => toggleFold("webcams")}>
                        <blocks.WebcamsSection webcams={webcams} center={mapView} />
                      </Fold>
                    )}
                    <Fold title={frExplorateur.explore.massifs} open={isOpen("massifs")} onToggle={() => toggleFold("massifs")}>
                      <blocks.MassifsPanel onSelect={(massif) => flyFromPanel(massif.center, massif.zoom)} onAll={() => flyFromPanel(ALPS_VIEW.center, ALPS_VIEW.zoom)} />
                    </Fold>
                  </section>
                </div>
                <div hidden={exploreView !== "couches"}>
                  <blocks.LayersPanel
                    layers={prefs.layers} shown={layersShown} ignActive={basemap.active !== "topo-alpes"} inSwitzerland={inSwitzerland} photoOn={prefs.basemap === "photo"} onPhoto={(on) => chooseBasemap(on ? "photo" : beforePhoto.current)} slopesAvailable={providers.slopes.enabled} aspectsAvailable={providers.terrain.enabled}
                    weatherLayer={weatherLayerId} weatherValidity={weatherValidity} onWeatherLayer={chooseWeatherLayer} isOpen={isOpen} onFold={toggleFold}
                    onRemovePistes={ski.clear}
                    observed={providers.incidents.enabled ? { on: observedOn, status: observedStatus, onChange: setObservedOn } : undefined}
                    carnet={{ on: carnetOn, onChange: setCarnetOn }}
                    onFindSki={providers.routes.osm.enabled ? () => {
                      flushSync(() => { setExploreView("chercher"); openFold("ski"); });
                      panel.current?.querySelector<HTMLElement>("[data-fold=ski] .fold-toggle")?.focus();
                    } : undefined}
                    onToggle={(id, visible) => {
                      // Les images d'une surcouche sont redemandées à chaque allumage : un ancien échec ne vaut plus.
                      setOverlayFailed((failed) => ({ ...failed, [id]: false }));
                      setPrefs({ ...prefs, layers: { ...prefs.layers, [id]: visible } });
                    }}
                  />
                </div>
                </div>
              ))(exploreCode.module)}
            </div>
          )}
        </div>
      </section>

      <div ref={mapArea} className="map-area" inert={desktop && size === "hidden"}>
        {hydrated && (
          <MapCanvas
            styleInput={styleInput} initialView={CARTE_VIEW} rotation={view.mode === "3d"} cursor={selected} place={places.marked} parking={parked} weatherPoint={weatherShown ? weather.point : null}
            huts={mappedHuts} onHut={onHutMarker}
            onApi={onMapReady} onStatus={onStatus} onView={setMapView} onTile={onTile} onDataError={() => setDataError(true)} onOverlayError={(layer) => setOverlayFailed((failed) => ({ ...failed, [layer]: true }))}
            onWeatherError={() => setWeatherImageFailed(true)} onTrackPoint={onTrackPoint}
            drawing={drawing} onPick={pick} compactCredit={compact}
          />
        )}
        {observedOn && ready && <IncidentsLayer api={api} view={mapView} onStatus={setObservedStatus} noRoom={panelCovers || bubble === "carnet"} onBubble={(open) => takeBubble("observed", open)} />}
        {carnetOn && ready && <CarnetLayer api={api} noRoom={panelCovers || bubble === "observed"} onBubble={(open) => takeBubble("carnet", open)} />}
        {mapStatus === "no-webgl" && <p role="alert" className="map-fallback">{fr.noWebgl}</p>}
        {weatherLayerDef && mapStatus !== "no-webgl" && (
          <WeatherTimeBar
            layer={weatherLayerDef} times={weatherTimes} index={weatherFrameIndex} playing={weatherPlaying} imageFailed={weatherImageFailed}
            serviceFailed={weatherLayerDef.source === "rainviewer" && radar?.status === "failed"} legend={weatherLegendUrl}
            onIndex={setWeatherFrame} onChangeLayer={changeLayer}
            onTogglePlay={() => {
              // Depuis la dernière image, « Lecture » repart du début.
              if (!weatherPlaying && weatherFrameIndex >= weatherTimes.length - 1) setWeatherFrame(0);
              setWeatherPlaying((now) => !now);
            }}
          />
        )}
        {drawing && mapStatus !== "no-webgl" && (
          // La croix marque le centre de la partie visible : c'est là qu'« Ajouter le centre » pose un point.
          <span className="draw-aim" aria-hidden="true" style={{ left: `calc(50% + ${(covered.left - covered.right) / 2}px)`, top: `calc(50% + ${(covered.top - covered.bottom) / 2}px)` }} />
        )}
        <div className="overlay overlay-top">
          {compact ? mapMenu : (<>{basemapSwitch}{modeSwitch}</>)}
        </div>
        {zoneShown && (
          <div className="overlay overlay-zone">
            <button type="button" className="map-control map-zone" onClick={searchZone}><Icon name="search" /><span>{fr.routes.zone}</span></button>
          </div>
        )}
        <div className="overlay overlay-status" role="status">
          {noticesShown && <MapNotices notices={notices} onDetail={seeNotices} />}
          {!compact && <p className="chip" data-testid="active-basemap">Fond affiché : <strong>{frExplorateur.basemaps[basemap.active]}</strong></p>}
          {basemap.reason && (inSwitzerland && basemap.reason === "unavailable" ? (
            <p className="banner">
              {swissTexts.down}
              <button type="button" onClick={() => (prefs.basemap === "photo" ? sendSwissPhoto : sendSwissMap)("retry")}>{swissTexts.retry}</button>
            </p>
          ) : prefs.basemap === "photo" ? (
            <p className="banner">
              {ignTexts.photoFallback[basemap.reason]}
              {basemap.reason === "unavailable" && <button type="button" onClick={() => sendPhoto("retry")}>{ignTexts.retryPhoto}</button>}
            </p>
          ) : (
            <p className="banner">
              {fr.fallback[basemap.reason]}
              {basemap.reason === "unavailable" && <button type="button" onClick={() => retry("ign")}>Réessayer l’IGN</button>}
            </p>
          ))}
          {terrainStatus === "unavailable" && (
            <p className="banner">
              {providers.terrain.enabled ? fr.terrainDown : "Le relief n’est pas configuré : la carte reste en 2D."}
              {providers.terrain.enabled && <button type="button" onClick={() => retry("terrain")}>Réessayer le relief</button>}
            </p>
          )}
          {dataError && (
            <p className="banner">{frExplorateur.mapDataSlow}<button type="button" onClick={() => { setDataError(false); api.current?.reload(["openmaptiles"]); }}>Réessayer</button></p>
          )}
          {slopes && (
            <p className="banner" data-testid="slopes-notice">
              {frExplorateur.slopes[slopes]}
              {slopes === "incomplete" && <button type="button" onClick={() => { setOverlayFailed((failed) => ({ ...failed, slopes: false })); api.current?.reload(["slopes"]); }}>Recharger les pentes</button>}
            </p>
          )}
          {ignOverlays.map(({ id, source, text, notice }) => notice && (
            <p key={id} className="banner" data-testid={`${id}-notice`}>
              {text[notice]}
              {notice === "incomplete" && <button type="button" onClick={() => { setOverlayFailed((failed) => ({ ...failed, [id]: false })); api.current?.reload(id === "swissRoutes" ? [source, "swiss-snowshoe"] : [source]); }}>{text.retry}</button>}
            </p>
          ))}
          {mapStatus !== "no-webgl" && (basemap.active === "photo" || basemap.active === "swiss-photo") && <PhotoKey />}
          {mapStatus !== "no-webgl" && swissRoutesOn && inSwitzerland && mapView.zoom >= SWISS_ROUTES_MIN_ZOOM && <SwissRoutesKey />}
          {mapStatus !== "no-webgl" && tracesOn && mapView.zoom >= TRACES_MIN_ZOOM && <TracesKey />}
          {/* Dès que des couleurs peuvent être à l'écran, y compris près de la frontière. */}
          {mapStatus !== "no-webgl" && ((slopesOn && mapView.zoom >= SLOPES_MIN_ZOOM) || (computedSlopesOn && mapView.zoom >= COMPUTED_SLOPES_MIN_ZOOM)) && (
            <SlopesKey computed={computedSlopesOn && mapView.zoom >= COMPUTED_SLOPES_MIN_ZOOM} />
          )}
          {computedSlopesOn && mapStatus !== "no-webgl" && mapView.zoom < COMPUTED_SLOPES_MIN_ZOOM && (
            <p className="banner" data-testid="computed-slopes-notice">Pentes calculées : visibles à partir du zoom {COMPUTED_SLOPES_MIN_ZOOM}. Zoome pour les lire.</p>
          )}
          {aspectsOn && mapStatus !== "no-webgl" && (mapView.zoom >= ASPECT_MIN_ZOOM
            ? <AspectsKey />
            : <p className="banner" data-testid="aspects-notice">Orientations des versants : visibles à partir du zoom {ASPECT_MIN_ZOOM}. Zoome pour les lire.</p>)}
        </div>
        {mapStatus !== "no-webgl" && (
          <div className="overlay overlay-camera" role="group" aria-label="Commandes de la carte">
            <button type="button" disabled={!ready} onClick={() => api.current?.zoomBy(1)} aria-label="Zoomer"><Icon name="plus" /></button>
            <button type="button" disabled={!ready} onClick={() => api.current?.zoomBy(-1)} aria-label="Dézoomer"><Icon name="minus" /></button>
            {view.mode === "3d" && (
              <>
                <button type="button" onClick={() => api.current?.ease({ bearing: (api.current?.camera().bearing ?? 0) - 30 })} aria-label="Tourner vers la gauche"><Icon name="rotateLeft" /></button>
                <button type="button" onClick={() => api.current?.ease({ bearing: (api.current?.camera().bearing ?? 0) + 30 })} aria-label="Tourner vers la droite"><Icon name="rotateRight" /></button>
                <button type="button" onClick={() => api.current?.ease({ pitch: Math.min(78, (api.current?.camera().pitch ?? 0) + 10) })} aria-label="Incliner davantage"><Icon name="tiltDown" /></button>
                <button type="button" onClick={() => api.current?.ease({ pitch: Math.max(0, (api.current?.camera().pitch ?? 0) - 10) })} aria-label="Redresser la vue"><Icon name="tiltUp" /></button>
                <button type="button" onClick={() => api.current?.ease({ bearing: 0 })} aria-label="Remettre le nord en haut"><Icon name="north" /></button>
              </>
            )}
            {track && <button type="button" disabled={!ready} onClick={recenter} aria-label="Recentrer la carte sur la trace"><Icon name="target" /></button>}
          </div>
        )}
        <div className="overlay overlay-map-controls" role="group" aria-label={frExplorateur.mapSize.controls}>
          <button type="button" className="map-control overlay-panel-toggle" data-map-control="enlarge" onClick={() => { focusNext.current = "enlarge"; if (size === "large") leaveLarge(); else enlarge(); }}>{size === "large" ? frExplorateur.mapSize.backTo[tab] : frExplorateur.mapSize.enlarge}</button>
          {reading && size === "side" && <button type="button" className="map-control" data-map-control="hide" onClick={hideMap}>{frExplorateur.mapSize.hide}</button>}
          {tab !== "explorer" && size !== "large" && <button type="button" className="map-control" onClick={() => openTab("explorer")}><Icon name="layers" /><span>{frExplorateur.explore.open}</span></button>}
        </div>
        {compact
          ? <span className="sr-only" data-testid="map-center">{centerText}</span>
          : <p className="overlay overlay-center" data-testid="map-center">{centerText}</p>}
      </div>
    </div>
  );
}
