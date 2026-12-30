"use client";

import { More } from "@/ui/composants/More";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MapApi, MapStatus, MapView } from "@/features/carte/composants/MapCanvas";
import { MapFrame } from "@/features/carte/composants/MapFrame";
import type { MapShown } from "@/features/carte/composants/useMapSize";
import { useMapMode } from "@/features/carte/composants/useMapMode";
import { DEFAULT_LAYERS } from "@/features/carte/style/style";
import { ALPS_VIEW } from "@/features/massifs/massifs";
import { availableWeatherLayers } from "@/features/meteo-avalanches/meteo/logique/layer-state";
import type { WeatherLayerId } from "@/features/meteo-avalanches/meteo/logique/layers";
import { useMedia, WIDE_BAR } from "@/shared/hooks/useMedia";
import { carteTexts } from "@/shared/i18n/fr-carte";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";
import { meteoCartesTexts as t } from "@/shared/i18n/fr-meteo-cartes";
import { providers } from "@/shared/providers";
import { Icon } from "@/ui/composants/Icon";
import { useEffectiveTheme } from "@/ui/composants/ThemeToggle";
import { releve } from "@/ui/styles/tokens";
import { useMeteo } from "./MeteoShell";
import { useWeatherLayers } from "./useWeatherLayers";
import { WeatherTimeBar } from "./WeatherTimeBar";

const MapCanvas = dynamic(() => import("@/features/carte/composants/MapCanvas"), { ssr: false, loading: () => <p className="map-loading">{carteTexts.loading}</p> });

const LAYERS = availableWeatherLayers(providers);
const SOURCES = [...new Set(LAYERS.map((layer) => layer.source))];
/** Assez large pour lire une perturbation autour du lieu, sans dépasser la finesse du radar. */
const PLACE_ZOOM = 8;
/** En 2D, sans le relief : la couche météo le couvrirait, et un fournisseur de moins est appelé. */
const MAP_PROVIDERS = { ...providers, terrain: { ...providers.terrain, enabled: false } };
const NONE: never[] = [];
const noop = () => {};

export function WeatherMapsView() {
  const { place } = useMeteo();
  const theme = useEffectiveTheme();
  const wide = useMedia(WIDE_BAR);
  const animated = useWeatherLayers();
  const [status, setStatus] = useState<MapStatus | "loading">("loading");
  const [view, setView] = useState<MapView>({ lng: ALPS_VIEW.center[0], lat: ALPS_VIEW.center[1], zoom: ALPS_VIEW.zoom });
  const [size, setSize] = useState<MapShown>("normal");
  const [dataError, setDataError] = useState(false);
  const api = useRef<MapApi | null>(null);
  const relief = useMapMode(api);
  const threeD = relief.mode === "3d";
  /** Relu par la carte quand Next réaffiche la page gardée en mémoire. */
  const lastView = useRef(view);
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
  const onView = (next: MapView) => {
    lastView.current = next;
    setView(next);
  };

  // La carte ne se recentre qu'au changement de lieu : revenir sur la page garde le cadrage choisi à la main.
  const centred = useRef<string | null>(null);
  useEffect(() => {
    const key = place && `${place.name} ${place.lat} ${place.lng}`;
    if (status !== "ready" || !place || centred.current === key) return;
    centred.current = key;
    api.current?.flyTo([place.lng, place.lat], PLACE_ZOOM);
  }, [place, status]);

  const marked = useMemo(() => (place ? { lng: place.lng, lat: place.lat, name: place.name } : null), [place]);
  const styleInput = useMemo(
    () => ({
      palette: releve[theme], providers: threeD ? providers : MAP_PROVIDERS, basemap: "topo-alpes" as const, terrain: threeD,
      layers: DEFAULT_LAYERS, segments: NONE, waypoints: NONE, variant: NONE, preview: NONE, weatherLayer: animated.layer,
    }),
    [theme, animated.layer, threeD],
  );

  return (
    <section className="meteo-cartes" aria-label={t.region}>
      {status !== "no-webgl" && (
        <div className="field">
          <label>
            {t.choice}
            <select value={animated.id} disabled={status !== "ready"} onChange={(event) => animated.choose(event.target.value as WeatherLayerId | "none")}>
              <option value="none">{t.none}</option>
              {t.groups.map((group) => {
                const offered = group.layers.filter((id) => LAYERS.some((layer) => layer.id === id));
                return offered.length > 0 && (
                  <optgroup key={group.label} label={group.label}>
                    {offered.map((id) => <option key={id} value={id}>{t.layers[id]}</option>)}
                  </optgroup>
                );
              })}
            </select>
          </label>
        </div>
      )}
      {status === "no-webgl" ? (
        <p role="alert" className="notice notice-warn">{t.noWebgl}</p>
      ) : (
        <>
          <p className="hint">{t.sent} <More label="Ce qui part">{t.sentMore(SOURCES.map((source) => t.providers[source]).join(", "))}</More></p>
          {dataError && <p role="status" className="notice notice-warn">{frExplorateur.mapDataSlow}</p>}
          <MapFrame
            className="meteo-cadre" size={size}
            onSize={(next) => {
              setSize(next);
              // Masquée, la carte emporte le bouton « Pause » : la lecture ne continue pas sans elle.
              if (next === "hidden" && animated.bar?.playing) animated.bar.onTogglePlay();
            }}
            options={{
              api, ready: status === "ready", view, mode: relief.mode, onMode: relief.choose, refused: relief.refused,
              home: () => (place ? { center: [place.lng, place.lat], zoom: PLACE_ZOOM } : ALPS_VIEW),
            }}
          >
          <div className="map-area meteo-carte" data-status={status} data-center={`${view.lat.toFixed(4)}, ${view.lng.toFixed(4)}`}>
            <MapCanvas
              styleInput={styleInput} initialView={initialView} rotation={threeD} cursor={null} place={marked} weatherPoint={null} huts={NONE} onHut={noop}
              onApi={(next) => {
                api.current = next;
                if (!next) setStatus("loading");
              }}
              onStatus={setStatus} onView={onView} onTile={relief.onTile} onDataError={() => setDataError(true)} onOverlayError={noop}
              onWeatherError={animated.onImageError} onTrackPoint={noop} drawing={false} onPick={noop} compactCredit={!wide} cooperativeGestures
            />
            {status === "ready" && (
              <div className="meteo-zoom">
                <button type="button" className="button button-rond map-control" onClick={() => api.current?.zoomBy(1)} aria-label={carteTexts.zoomIn}><Icon name="plus" /></button>
                <button type="button" className="button button-rond map-control" onClick={() => api.current?.zoomBy(-1)} aria-label={carteTexts.zoomOut}><Icon name="minus" /></button>
              </div>
            )}
          </div>
          {/* Dans le cadre : agrandie, la carte couvre et rend inerte tout ce qui est dehors. */}
          {animated.bar && <WeatherTimeBar {...animated.bar} cloudsLegend={t.cloudsLegend} />}
          </MapFrame>
        </>
      )}
    </section>
  );
}
