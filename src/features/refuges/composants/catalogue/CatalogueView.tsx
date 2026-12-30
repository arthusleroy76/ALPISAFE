"use client";

import dynamic from "next/dynamic";
import { lazy, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { MapApi, MapStatus, MapView } from "@/features/carte/composants/MapCanvas";
import { MapFrame } from "@/features/carte/composants/MapFrame";
import { useMapMode } from "@/features/carte/composants/useMapMode";
import { DEFAULT_LAYERS } from "@/features/carte/style/style";
import { watchDay } from "@/features/refuges/composants/watch-day";
import { applyFilters, availableFilters, NO_FILTER, unknownAltitudes, type Filters } from "@/features/refuges/logique/catalogue/filters";
import { covers, inBounds, listed, toFeatures } from "@/features/refuges/logique/catalogue/view";
import type { DeclaredWords } from "@/shared/i18n/refuges/declarations/fr";
import type { RefugesWords } from "@/shared/i18n/refuges/fr";
import { LOCALE_TAGS, type RefugeLocale } from "@/shared/i18n/refuges/locales";
import { useMedia, WIDE_BAR } from "@/shared/hooks/useMedia";
import { providers } from "@/shared/providers";
import { Icon } from "@/ui/composants/Icon";
import { useEffectiveTheme } from "@/ui/composants/ThemeToggle";
import { ACTIVE_DIRECTION, getDirection } from "@/ui/styles/tokens";
import { FavoriteButton, FavoriteList } from "@/features/refuges/composants/avis/Favorites";
import { VisitReviews } from "@/features/refuges/composants/avis/VisitReviews";
import type { DeclaredBlockProps } from "./DeclaredBlock";
import { FicheUrl } from "./FicheUrl";
import { FiltersForm } from "./FiltersForm";
import { LanguageNav } from "./LanguageNav";
import { OfficialCredits } from "./OfficialSources";
import { ShapeIcon } from "./ShapeIcon";
import { StructureSheet } from "./StructureSheet";
import { TextsProvider, useTexts } from "./texts";
import { usePoints, useStructure } from "./useCatalogue";

const MapCanvas = dynamic(() => import("@/features/carte/composants/MapCanvas"), { ssr: false, loading: () => <MapLoading /> });

function MapLoading() {
  return <p className="map-loading">{useTexts().catalogueTexts.mapLoading}</p>;
}

/** Le bloc des déclarations tant que son paquet arrive, ou s'il n'arrive pas : jamais un vide. */
function DeclaredStandIn({ words, failed }: { words: DeclaredWords; failed?: boolean }) {
  return (
    <section className="sheet-block">
      <h3>{words.title}</h3>
      <p role={failed ? "alert" : "status"}>{failed ? words.failed : words.loading}</p>
      {failed && (
        <div className="catalogue-around">
          <button type="button" className="button" data-tone="moyen" onClick={() => window.location.reload()}>{words.reload}</button>
        </div>
      )}
    </section>
  );
}

// Interrupteur éteint, le paquet du bloc n'est pas demandé.
const DeclaredBlock = providers.guardians.enabled
  ? lazy(() => import("./DeclaredBlock").then(
    (module) => ({ default: module.DeclaredBlock }),
    () => ({ default: ({ words }: DeclaredBlockProps) => <DeclaredStandIn words={words} failed /> }),
  ))
  : null;

const NONE: never[] = [];
const noop = () => {};
const PAGE_SIZE = 30;
/** Les Alpes et les Pyrénées à l'écran d'un ordinateur comme d'un téléphone. */
const INITIAL = { center: [6.5, 45.3] as [number, number], zoom: 4.6 };
/** Au-delà du regroupement : le point ouvert se voit seul. */
const SHEET_ZOOM = 13;
const AROUND_ZOOM = 11;

type Position = { lat: number; lng: number };

/** `?fiche=` vide compte comme aucune fiche. */
const shownInAddress = () => !!new URLSearchParams(window.location.search).get("fiche");
/** « AAAA-MM-JJ » à l'heure de la personne. */
const localDay = () => new Date().toLocaleDateString("sv-SE");
const subscribeDay = (changed: () => void) => watchDay(localDay, changed);

type Props = {
  intro: ReactNode;
  words: RefugesWords;
  locale: RefugeLocale;
  /** Les langues proposées, la française comprise ; vide tant que le français est seul. */
  languages: RefugeLocale[];
  /** Mots des déclarations ; absents quand le réseau gardiens est éteint. */
  declaredWords?: DeclaredWords;
};

export function CatalogueView({ words, locale, ...props }: Props) {
  return (
    <TextsProvider words={words} locale={locale}>
      <Catalogue locale={locale} {...props} />
    </TextsProvider>
  );
}

function Catalogue({ intro, locale, languages, declaredWords }: Omit<Props, "words">) {
  const { catalogueTexts: t, refugeLabels, frame } = useTexts();
  const theme = useEffectiveTheme();
  const wide = useMedia(WIDE_BAR);
  const { data, retry } = usePoints();
  const [filters, setFilters] = useState<Filters>(NO_FILTER);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [fiche, setFiche] = useState<string | null>(null);
  const [status, setStatus] = useState<MapStatus | "loading">("loading");
  /** La vue dont la liste prend la zone et le centre. */
  const [listView, setListView] = useState<MapView>();
  const [position, setPosition] = useState<Position | null>(null);
  const [locating, setLocating] = useState<"" | "asking" | "refused" | "failed">("");
  const [mapDown, setMapDown] = useState(false);
  // Le jour de la personne : une page gardée en cache ne doit pas vieillir une information d'un jour sur l'autre.
  const today = useSyncExternalStore(subscribeDay, localDay, () => "");

  const api = useRef<MapApi | null>(null);
  const relief = useMapMode(api);
  const threeD = relief.mode === "3d";
  const [camera, setCamera] = useState<MapView>({ lng: INITIAL.center[0], lat: INITIAL.center[1], zoom: INITIAL.zoom });
  const list = useRef<HTMLDivElement>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const sheetHeading = useRef<HTMLHeadingElement>(null);
  /** La fiche a été ouverte depuis la page : « précédent » y ramène, et la carte revient où elle était. */
  const opened = useRef<MapView | null>(null);
  const shownFiche = useRef<string | null>(null);
  const lastView = useRef<MapView>({ lng: INITIAL.center[0], lat: INITIAL.center[1], zoom: INITIAL.zoom });
  const initialView = useMemo(
    () => ({
      get center(): [number, number] {
        return [lastView.current.lng, lastView.current.lat];
      },
      get zoom() {
        return lastView.current.zoom;
      },
      get bearing() {
        return lastView.current.bearing;
      },
      get pitch() {
        return lastView.current.pitch;
      },
    }),
    [],
  );

  const points = data.status === "ok" ? data.points : NONE;
  const deferred = useDeferredValue(filters);
  const found = useMemo(() => applyFilters(points, deferred, today), [points, deferred, today]);
  const features = useMemo(() => toFeatures(found), [found]);
  const available = useMemo(() => availableFilters(points, today), [points, today]);
  // Sans recherche, la liste suit la carte ; avec une recherche, elle porte sur tout le catalogue.
  const area = deferred.query.trim() ? null : listView?.bounds ?? null;
  const center = (area && listView) || null;
  const rows = useMemo(() => listed(found, area, position, center), [found, area, position, center]);
  const noAltitude = useMemo(() => unknownAltitudes(inBounds(points, area), deferred, today), [points, area, deferred, today]);

  // Ancienne adresse d'une fiche réunie à une autre : la nouvelle prend sa place.
  const target = fiche && data.status === "ok" && Object.hasOwn(data.moved, fiche) ? data.moved[fiche] : null;
  const shown = target ?? fiche;
  const [reunited, setReunited] = useState<string | null>(null);
  if (target && reunited !== target) setReunited(target);
  else if (!target && reunited && reunited !== fiche) setReunited(null);
  useEffect(() => {
    if (target) window.history.replaceState(null, "", refugeLabels.sheetHref(target));
  }, [target, refugeLabels]);

  const point = useMemo(() => (shown ? points.find((p) => p.id === shown) : undefined), [points, shown]);
  const { sheet, retry: retrySheet } = useStructure(shown, point, data);

  const onApi = useCallback((next: MapApi | null) => {
    api.current = next;
    if (!next) setStatus("loading");
  }, []);
  const onView = (next: MapView) => {
    lastView.current = next;
    setCamera(next);
    // Fiche ouverte, la carte va sur son point : la liste garde la zone d'où l'on vient.
    if (!shownInAddress()) setListView(next);
  };

  const open = useCallback((id: string) => {
    const href = refugeLabels.sheetHref(id);
    // Une fiche remplace l'autre : « Revenir à la liste » ne doit jamais retomber sur la précédente.
    if (shownInAddress()) window.history.replaceState(null, "", href);
    else {
      opened.current = lastView.current;
      window.history.pushState(null, "", href);
    }
  }, [refugeLabels]);
  const onFiche = useCallback((id: string | null) => {
    setFiche(id);
    // Ouverte par son adresse, la fiche n'a pas de vue où revenir : la liste suit la carte affichée.
    if (!id && !opened.current) setListView(lastView.current);
  }, []);
  const close = () => {
    if (opened.current) window.history.back();
    else window.history.replaceState(null, "", window.location.pathname);
  };

  useEffect(() => {
    const before = shownFiche.current;
    shownFiche.current = fiche;
    if (fiche || !before) return;
    const origin = opened.current;
    opened.current = null;
    if (origin) api.current?.flyTo([origin.lng, origin.lat], origin.zoom);
    const row = list.current?.querySelector<HTMLButtonElement>(`[data-id="${CSS.escape(before)}"]`);
    (row ?? listHeading.current)?.focus();
  }, [fiche]);

  const uncovered = data.status === "ok" && area !== null && !covers(area, data.cells);
  const sheetStatus = fiche ? sheet.status : null;
  useEffect(() => {
    if (sheetStatus && sheetStatus !== "loading") sheetHeading.current?.focus();
  }, [fiche, sheetStatus]);

  useEffect(() => {
    if (point && status === "ready") api.current?.flyTo([point.lng, point.lat], SHEET_ZOOM);
  }, [point, status]);

  const locate = () => {
    setLocating("asking");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating("");
        setLimit(PAGE_SIZE);
        setPosition({ lat: coords.latitude, lng: coords.longitude });
        api.current?.flyTo([coords.longitude, coords.latitude], AROUND_ZOOM);
      },
      (error) => setLocating(error.code === error.PERMISSION_DENIED ? "refused" : "failed"),
      { timeout: 10_000, maximumAge: 60_000 },
    );
  };
  const change = (next: Filters) => {
    setFilters(next);
    setLimit(PAGE_SIZE);
  };

  const styleInput = useMemo(
    () => ({
      palette: getDirection(ACTIVE_DIRECTION)[theme], basemap: "topo-alpes" as const, terrain: threeD,
      providers: { ...providers, terrain: { ...providers.terrain, enabled: providers.terrain.enabled && !relief.terrainDown, attribution: providers.terrain.attribution.replace(/^Relief : /, frame.reliefCredit) } },
      layers: DEFAULT_LAYERS, segments: NONE, waypoints: NONE, variant: NONE, preview: NONE, structures: true,
      names: { language: locale, tag: LOCALE_TAGS[locale], spots: frame.mapSpots },
    }),
    [theme, locale, frame, threeD, relief.terrainDown],
  );
  const moved = data.status === "ok" ? data.moved : undefined;
  /** La fiche affichée et les anciennes qu'elle réunit : un favori ou un avis gardé avant la réunion la suit. */
  const idsOf = (id: string) => [id, ...Object.keys(moved ?? {}).filter((old) => moved![old] === id)];
  const marked = useMemo(() => (point ? { lng: point.lng, lat: point.lat, name: point.name ?? refugeLabels.unnamed(point.category) } : null), [point, refugeLabels]);
  const me = useMemo(() => (position ? { ...position, name: t.you } : null), [position, t]);
  const mapWords = useMemo(() => ({ title: frame.mapTitle, sources: frame.mapSources, marker: (name: string) => frame.marker.replace("{name}", () => name), gestures: frame.mapGestures }), [frame]);

  return (
    <div className="catalogue" data-status={status} data-zoom={camera.zoom.toFixed(2)}>
      <div className="catalogue-intro">
        {intro}
        {languages.length > 0 && <LanguageNav label={frame.languages} locales={languages} current={locale} fiche={shown} />}
      </div>
      <MapFrame
        className="catalogue-cadre" words={frame.mapBar}
        options={{
          api, ready: status === "ready", view: camera, mode: relief.mode, onMode: relief.choose, refused: relief.refused,
          home: () => (point ? { center: [point.lng, point.lat], zoom: SHEET_ZOOM } : INITIAL),
        }}
      >
      <div className="catalogue-map">
        <div className="map-area">
          {status === "no-webgl" ? (
            <p className="map-fallback">{t.noWebgl}</p>
          ) : (
            <MapCanvas
              styleInput={styleInput} initialView={initialView} rotation={threeD} cursor={null} place={marked} parking={me} weatherPoint={null}
              huts={NONE} onHut={noop} structures={features} onStructure={open}
              onApi={onApi} onStatus={setStatus} onView={onView} onTile={relief.onTile} onDataError={() => setMapDown(true)} onOverlayError={noop}
              onWeatherError={noop} onTrackPoint={noop} drawing={false} onPick={noop} compactCredit={!wide} words={mapWords} cooperativeGestures={!wide}
            />
          )}
          {status === "ready" && (
            <div className="catalogue-zoom">
              <button type="button" className="button button-rond map-control" onClick={() => api.current?.zoomBy(1)} aria-label={t.zoomIn}><Icon name="plus" /></button>
              <button type="button" className="button button-rond map-control" onClick={() => api.current?.zoomBy(-1)} aria-label={t.zoomOut}><Icon name="minus" /></button>
            </div>
          )}
        </div>
      </div>
      </MapFrame>

      <div className="catalogue-panel">
        {mapDown && <p role="status" className="notice notice-warn">{t.mapDown}</p>}
        {fiche && (
          <section className="catalogue-sheet" aria-label={refugeLabels.sheet}>
            <button type="button" className="button" onClick={close}>{t.back}</button>
            {sheet.status === "ok" && reunited === shown && <p className="hint">{t.reunited}</p>}
            {sheet.status === "ok" && (
              <StructureSheet
                structure={sheet.structure} today={today} heading={sheetHeading}
                favorite={<FavoriteButton key={sheet.structure.id} hut={sheet.structure} ids={idsOf(sheet.structure.id)} />}
                visits={today && <VisitReviews key={`visits:${sheet.structure.id}`} hut={sheet.structure.id} ids={idsOf(sheet.structure.id)} today={today} />}
                declared={DeclaredBlock && declaredWords && (
                  // Une clé par fiche : la réponse de la précédente ne s'affiche jamais ici. Préfixée : la fiche monte un
                  // autre bloc sous la clé de l'identifiant seul, et deux voisins de même clé se dédoublent.
                  <Suspense key={`declare:${sheet.structure.id}`} fallback={<DeclaredStandIn words={declaredWords} />}>
                    <DeclaredBlock structure={sheet.structure} moved={data.status === "ok" ? data.moved : undefined} sheetDay={today} words={declaredWords} />
                  </Suspense>
                )}
              />
            )}
            {sheet.status === "loading" && <p role="status" className="catalogue-loading">{t.opening}</p>}
            {sheet.status === "missing" && <h2 ref={sheetHeading} tabIndex={-1}>{t.unknownSheet}</h2>}
            {sheet.status === "failed" && (
              <div role="alert" className="notice notice-warn">
                <h2 ref={sheetHeading} tabIndex={-1}>{t.sheetFailed}</h2>
                <button type="button" className="button" data-tone="moyen" onClick={data.status === "failed" ? retry : retrySheet}>{t.retry}</button>
              </div>
            )}
          </section>
        )}

        <div ref={list} hidden={fiche !== null}>
          {/* Avant la lecture : ce qui arrive ensuite ne la pousse pas. */}
          <FavoriteList points={data.status === "ok" ? data.points : null} moved={moved ?? {}} onOpen={open} />
          {data.status === "loading" && <p role="status" className="catalogue-loading">{t.loading}</p>}
          {data.status === "failed" && (
            <div role="alert" className="notice notice-warn">
              <p>{t.failed}</p>
              <button type="button" className="button" data-tone="moyen" onClick={retry}>{t.retry}</button>
            </div>
          )}
          {data.status === "ok" && (
            <>
              <p className="field">
                <label>
                  {t.search}
                  <input type="search" name="recherche" autoComplete="off" spellCheck={false} placeholder={t.searchHint} value={filters.query} onChange={(event) => change({ ...filters, query: event.target.value })} />
                </label>
              </p>
              <FiltersForm filters={filters} available={available} onChange={change} />
              <div className="catalogue-around">
                <button type="button" className="button" onClick={locate} disabled={locating === "asking"}><Icon name="target" />{t.aroundMe}</button>
                {position && <button type="button" className="button button-quiet" data-tone="danger" onClick={() => setPosition(null)}>{t.forget}</button>}
              </div>
              <p className="hint">{t.positionNote}</p>
              <p role="status" className="catalogue-geo">
                {locating === "asking" ? t.locating : locating === "refused" ? t.positionRefused : locating === "failed" ? t.positionFailed : ""}
              </p>

              <h2 ref={listHeading} tabIndex={-1}>{t.list}</h2>
              <p role="status" className="hint">
                {!area ? t.everywhere(rows.length) : position ? t.inView(rows.length) : t.inViewFromCentre(rows.length)}
                {noAltitude > 0 && `. ${t.unknownAltitude(noAltitude)}`}
              </p>
              {rows.length === 0 && <p>{uncovered ? t.outside : t.empty}</p>}
              <ul className="catalogue-list">
                {rows.slice(0, limit).map(({ point: p, distanceM }) => (
                  <li key={p.id}>
                    <button type="button" data-id={p.id} onClick={() => open(p.id)}>
                      <ShapeIcon category={p.category} />
                      <strong>{p.name ?? refugeLabels.unnamed(p.category)}</strong>
                      <span>
                        {[refugeLabels.categories[p.category], refugeLabels.altitude(p.altitude), p.massif ?? t.countries(p.countries), distanceM === null ? null : t.distance(distanceM)].filter(Boolean).join(" · ")}
                      </span>
                      {p.missing && <span className="catalogue-gone">{t.missing}</span>}
                    </button>
                  </li>
                ))}
              </ul>
              {rows.length > limit && <button type="button" className="button" onClick={() => setLimit(limit + PAGE_SIZE)}>{t.more}</button>}
            </>
          )}
        </div>
        <p className="hint">{refugeLabels.credit(data.status === "ok" && data.dataDate ? t.date(data.dataDate) : null)}</p>
        <OfficialCredits />
      </div>
      <Suspense>
        <FicheUrl onFiche={onFiche} />
      </Suspense>
    </div>
  );
}
