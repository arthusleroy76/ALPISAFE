"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MapCanvas, { type MapApi, type MapStatus, type MapView } from "@/features/carte/composants/MapCanvas";
import { MapFrame } from "@/features/carte/composants/MapFrame";
import { useMapMode } from "@/features/carte/composants/useMapMode";
import { DEFAULT_LAYERS } from "@/features/carte/style/style";
import { SWISS_GLACIER_BBOX } from "@/features/climat-glaciers/glacier-changes";
import { carteTexts } from "@/shared/i18n/fr-carte";
import { providers } from "@/shared/providers";
import type { Bounds } from "@/shared/trace/stats";
import { Icon } from "@/ui/composants/Icon";
import { useEffectiveTheme } from "@/ui/composants/ThemeToggle";
import { ACTIVE_DIRECTION, getDirection } from "@/ui/styles/tokens";
import type { GlacierMapTexts } from "./GlacierMap";

export type GlacierMapViewProps = { texts: GlacierMapTexts; target: Bounds | null };

const YEARS = ["1973", "2023"] as const;
type Year = (typeof YEARS)[number];

const { minLon, minLat, maxLon, maxLat } = SWISS_GLACIER_BBOX;
const SWISS_ALPS: Bounds = [[minLon, minLat], [maxLon, maxLat]];
const INITIAL_VIEW = { center: [(minLon + maxLon) / 2, (minLat + maxLat) / 2] as [number, number], zoom: 6.5 };
const NONE: never[] = [];
const noop = () => {};

/**
 * La page demande le fichier avant de poser sa couche : c'est ce qui dit l'attente et la panne. La carte le redemande
 * ensuite, et le navigateur ne fait alors que le revalider.
 */
function useContourFile(year: Year, wanted: boolean) {
  const [state, setState] = useState<"loading" | "ready" | "down">("loading");
  useEffect(() => {
    if (!wanted) return;
    const request = new AbortController();
    fetch(`/data/climat/suisse-${year}.geojson`, { signal: request.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`${response.status} ${response.url}`);
        await response.blob();
        if (!request.signal.aborted) setState("ready");
      })
      .catch((error: unknown) => {
        if (request.signal.aborted) return;
        console.warn("Contours indisponibles", error);
        setState("down");
      });
    // Case décochée ou page quittée : le prochain affichage repart de zéro.
    return () => {
      request.abort();
      setState("loading");
    };
  }, [year, wanted]);
  const fail = useCallback(() => setState("down"), []);
  return [state, fail] as const;
}

export function GlacierMapView({ texts: t, target }: GlacierMapViewProps) {
  const theme = useEffectiveTheme();
  const [status, setStatus] = useState<MapStatus | "loading">("loading");
  const [view, setView] = useState<MapView>({ lng: INITIAL_VIEW.center[0], lat: INITIAL_VIEW.center[1], zoom: INITIAL_VIEW.zoom });
  const [dataError, setDataError] = useState(false);
  const [shown, setShown] = useState<Record<Year, boolean>>({ 1973: true, 2023: true });
  const [file1973, fail1973] = useContourFile("1973", shown[1973]);
  const [file2023, fail2023] = useContourFile("2023", shown[2023]);
  const api = useRef<MapApi | null>(null);
  const relief = useMapMode(api);
  const threeD = relief.mode === "3d";
  const retryRelief = useRef(relief.retry);
  useEffect(() => {
    retryRelief.current = relief.retry;
  });
  /** Change à chaque « Réessayer » : la carte est recréée, seul moyen de redemander une tuile en échec. */
  const [attempt, setAttempt] = useState(0);
  const [drawn, setDrawn] = useState(false);

  const onApi = useCallback((next: MapApi | null) => {
    api.current = next;
    if (next) return;
    // Carte détruite (page quittée) : la suivante redemande tout, les pannes d'avant ne valent plus.
    setStatus("loading");
    setDataError(false);
    setDrawn(false);
    retryRelief.current();
  }, []);

  useEffect(() => {
    if (status === "ready") api.current?.fit(target ?? SWISS_ALPS);
  }, [status, target]);

  const terrainDown = relief.terrainDown;
  const waiting = (shown[1973] && file1973 === "loading") || (shown[2023] && file2023 === "loading");
  // Au premier affichage, les deux couches arrivent ensemble : MapLibre redemande un fichier déjà posé à chaque changement de style.
  if (!drawn && !waiting) setDrawn(true);
  const outline1973 = drawn && shown[1973] && file1973 === "ready";
  const outline2023 = drawn && shown[2023] && file2023 === "ready";
  const styleInput = useMemo(
    () => ({
      palette: getDirection(ACTIVE_DIRECTION)[theme],
      providers: terrainDown ? { ...providers, terrain: { ...providers.terrain, enabled: false } } : providers,
      basemap: "topo-alpes" as const,
      terrain: threeD,
      // La glace d'OpenStreetMap, elle aussi tiretée, se confondrait avec le contour de 1973.
      layers: { ...DEFAULT_LAYERS, glaciers: false, glacierOutlines1973: outline1973, glacierOutlines2023: outline2023 },
      segments: NONE, waypoints: NONE, variant: NONE, preview: NONE,
    }),
    [theme, terrainDown, threeD, outline1973, outline2023],
  );
  const words = useMemo(() => ({ title: t.mapTitle, sources: t.sourcesButton, marker: (name: string) => name, gestures: t.gestures }), [t]);

  /** Le bouton part avec son message : le clavier reste dans la section. */
  const retry = (button: HTMLElement) => {
    button.closest<HTMLElement>(".glacier-section")?.focus({ preventScroll: true });
    setAttempt((now) => now + 1);
  };

  if (status === "no-webgl") return <p className="notice notice-warn">{t.noWebgl}</p>;

  return (
    <>
      <fieldset className="checks glacier-legende">
        <legend>{t.legend}</legend>
        {YEARS.map((year) => (
          <label key={year}>
            <input type="checkbox" checked={shown[year]} onChange={(event) => setShown((now) => ({ ...now, [year]: event.target.checked }))} />
            <span className={`swatch swatch-glacier-${year}`} aria-hidden="true" />
            <span>{year === "1973" ? t.year1973 : t.year2023}</span>
          </label>
        ))}
      </fieldset>
      <p role="status" className="hint glacier-attente">{waiting && t.contoursLoading}</p>
      {shown[1973] && file1973 === "down" && <p role="status" className="notice notice-warn">{t.contourDown1973}</p>}
      {shown[2023] && file2023 === "down" && <p role="status" className="notice notice-warn">{t.contourDown2023}</p>}
      {[terrainDown && carteTexts.terrainDown, dataError && carteTexts.dataDown].map((notice) => notice && (
        <p key={notice} role="status" className="notice notice-warn">
          {notice}{" "}
          <button type="button" className="button button-quiet" data-tone="moyen" onClick={(event) => retry(event.currentTarget)}>{t.retry}</button>
        </p>
      ))}
      <MapFrame
        className="glacier-cadre"
        options={{ api, ready: status === "ready", view, mode: relief.mode, onMode: relief.choose, refused: relief.refused, home: () => ({ bounds: target ?? SWISS_ALPS }) }}
      >
      <div className="map-area glacier-carte" data-status={status} data-zoom={view.zoom.toFixed(2)} data-center={`${view.lat.toFixed(4)}, ${view.lng.toFixed(4)}`}>
        <MapCanvas
          key={attempt} styleInput={styleInput} initialView={INITIAL_VIEW} rotation={threeD} cursor={null} place={null} weatherPoint={null} huts={NONE} onHut={noop}
          onApi={onApi} onStatus={setStatus} onView={setView} onTile={relief.onTile}
          onDataError={() => setDataError(true)} onGlacierError={(year) => (year === "1973" ? fail1973() : fail2023())} onOverlayError={noop} onWeatherError={noop}
          onTrackPoint={noop} drawing={false} onPick={noop} compactCredit cooperativeGestures words={words}
        />
        {status === "ready" && (
          <div className="glacier-zoom">
            <button type="button" className="button button-rond map-control" onClick={() => api.current?.zoomBy(1)} aria-label={carteTexts.zoomIn}><Icon name="plus" /></button>
            <button type="button" className="button button-rond map-control" onClick={() => api.current?.zoomBy(-1)} aria-label={carteTexts.zoomOut}><Icon name="minus" /></button>
          </div>
        )}
      </div>
      </MapFrame>
    </>
  );
}
