"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import MapCanvas, { type MapApi, type MapStatus, type MapView } from "@/features/carte/composants/MapCanvas";
import { initialTileHealth, tileHealthReducer } from "@/features/carte/logique/basemap";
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

export function GlacierMapView({ texts: t, target }: GlacierMapViewProps) {
  const theme = useEffectiveTheme();
  const [status, setStatus] = useState<MapStatus | "loading">("loading");
  const [view, setView] = useState<MapView>({ lng: INITIAL_VIEW.center[0], lat: INITIAL_VIEW.center[1], zoom: INITIAL_VIEW.zoom });
  const [terrain, onTerrain] = useReducer(tileHealthReducer, providers.terrain.enabled, initialTileHealth);
  const [dataError, setDataError] = useState(false);
  const [shown, setShown] = useState<Record<Year, boolean>>({ 1973: true, 2023: true });
  const [down, setDown] = useState<Record<Year, boolean>>({ 1973: false, 2023: false });
  const api = useRef<MapApi | null>(null);

  const onApi = useCallback((next: MapApi | null) => {
    api.current = next;
    if (!next) setStatus("loading");
  }, []);

  useEffect(() => {
    if (status === "ready") api.current?.fit(target ?? SWISS_ALPS);
  }, [status, target]);

  const terrainDown = terrain.status === "unavailable";
  const styleInput = useMemo(
    () => ({
      palette: getDirection(ACTIVE_DIRECTION)[theme],
      providers: terrainDown ? { ...providers, terrain: { ...providers.terrain, enabled: false } } : providers,
      basemap: "topo-alpes" as const,
      terrain: false,
      // La glace d'OpenStreetMap, elle aussi tiretée, se confondrait avec le contour de 1973.
      layers: { ...DEFAULT_LAYERS, glaciers: false, glacierOutlines1973: shown[1973], glacierOutlines2023: shown[2023] },
      segments: NONE, waypoints: NONE, variant: NONE, preview: NONE,
    }),
    [theme, terrainDown, shown],
  );
  const words = useMemo(() => ({ title: t.mapTitle, sources: t.sourcesButton, marker: (name: string) => name, gestures: t.gestures }), [t]);

  const toggle = (year: Year, on: boolean) => {
    setShown((now) => ({ ...now, [year]: on }));
    // La source est retirée avec la case : la recocher redemande le fichier.
    setDown((now) => ({ ...now, [year]: false }));
  };

  const notices = [
    down[1973] ? t.contourDown1973 : "",
    down[2023] ? t.contourDown2023 : "",
    terrainDown ? carteTexts.terrainDown : "",
    dataError ? carteTexts.dataDown : "",
  ].filter(Boolean);

  if (status === "no-webgl") return <p className="notice notice-warn">{t.noWebgl}</p>;

  return (
    <>
      <fieldset className="checks glacier-legende">
        <legend>{t.legend}</legend>
        {YEARS.map((year) => (
          <label key={year}>
            <input type="checkbox" checked={shown[year]} onChange={(event) => toggle(year, event.target.checked)} />
            <span className={`swatch swatch-glacier-${year}`} aria-hidden="true" />
            <span>{year === "1973" ? t.year1973 : t.year2023}</span>
          </label>
        ))}
      </fieldset>
      {notices.map((notice) => <p key={notice} role="status" className="notice notice-warn">{notice}</p>)}
      <div className="map-area glacier-carte" data-status={status} data-zoom={view.zoom.toFixed(2)} data-center={`${view.lat.toFixed(4)}, ${view.lng.toFixed(4)}`}>
        <MapCanvas
          styleInput={styleInput} initialView={INITIAL_VIEW} rotation={false} cursor={null} place={null} weatherPoint={null} huts={NONE} onHut={noop}
          onApi={onApi} onStatus={setStatus} onView={setView} onTile={(service, ok) => service === "terrain" && onTerrain(ok ? "tile-ok" : "tile-error")}
          onDataError={() => setDataError(true)} onGlacierError={(year) => setDown((now) => ({ ...now, [year]: true }))} onOverlayError={noop} onWeatherError={noop}
          onTrackPoint={noop} drawing={false} onPick={noop} compactCredit cooperativeGestures words={words}
        />
        {status === "ready" && (
          <div className="glacier-zoom">
            <button type="button" className="map-control" onClick={() => api.current?.zoomBy(1)} aria-label={carteTexts.zoomIn}><Icon name="plus" /></button>
            <button type="button" className="map-control" onClick={() => api.current?.zoomBy(-1)} aria-label={carteTexts.zoomOut}><Icon name="minus" /></button>
          </div>
        )}
      </div>
    </>
  );
}
