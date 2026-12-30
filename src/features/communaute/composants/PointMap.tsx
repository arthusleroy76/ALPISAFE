"use client";

/** La carte de l'écran « Où ». MapLibre n'est chargé qu'avec ce fichier. */
import { useCallback, useMemo, useReducer, useRef, useState } from "react";
import MapCanvas, { type MapApi, type MapStatus, type MapView } from "@/features/carte/composants/MapCanvas";
import { MapFrame } from "@/features/carte/composants/MapFrame";
import { useMapMode } from "@/features/carte/composants/useMapMode";
import { initialTileHealth, resolveBasemap, tileHealthReducer } from "@/features/carte/logique/basemap";
import { DEFAULT_LAYERS } from "@/features/carte/style/style";
import type { Spot } from "@/features/communaute/logique/observation";
import { CARTE_VIEW } from "@/features/massifs/massifs";
import { observationTexts } from "@/shared/i18n/fr-observations";
import { providers } from "@/shared/providers";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { parsePreferences } from "@/shared/stockage/preferences";
import { useEffectiveTheme } from "@/ui/composants/ThemeToggle";
import { Icon } from "@/ui/composants/Icon";
import { ACTIVE_DIRECTION, getDirection } from "@/ui/styles/tokens";

const t = observationTexts.where;
const NONE: never[] = [];
const noop = () => {};

export default function PointMap({ point, onPick }: { point: Spot | null; onPick: (point: Spot) => void }) {
  const theme = useEffectiveTheme();
  const [prefs] = useStoredValue("alpisafe:carte", parsePreferences);
  const [status, setStatus] = useState<MapStatus | "loading">("loading");
  const [initialView] = useState(() => (point ? { center: [point.lng, point.lat] as [number, number], zoom: 13 } : CARTE_VIEW));
  const [view, setView] = useState<MapView>({ lng: initialView.center[0], lat: initialView.center[1], zoom: initialView.zoom });
  const [ign, onIgn] = useReducer(tileHealthReducer, providers.ign.enabled, initialTileHealth);
  const api = useRef<MapApi | null>(null);
  const relief = useMapMode(api);
  const onApi = useCallback((next: MapApi | null) => void (api.current = next), []);

  const basemap = resolveBasemap({ preference: prefs.basemap === "photo" ? "topo-alpes" : prefs.basemap, center: view, ignStatus: ign.status });
  const terrainDown = relief.terrainDown;
  const threeD = relief.mode === "3d";
  const styleInput = useMemo(
    () => ({
      palette: getDirection(ACTIVE_DIRECTION)[theme],
      providers: terrainDown ? { ...providers, terrain: { ...providers.terrain, enabled: false } } : providers,
      basemap: basemap.active, terrain: threeD, layers: DEFAULT_LAYERS, segments: NONE, waypoints: NONE, variant: NONE, preview: NONE,
    }),
    [theme, basemap.active, terrainDown, threeD],
  );
  const marked = useMemo(() => (point ? { ...point, name: t.marker } : null), [point]);

  if (status === "no-webgl") return <p className="notice">{t.noMap}</p>;
  return (
    <>
      <MapFrame
        className="obs-cadre"
        options={{ api, ready: status === "ready", view, mode: relief.mode, onMode: relief.choose, refused: relief.refused, home: () => initialView }}
      >
      <div className="obs-map" data-status={status}>
        <MapCanvas
          styleInput={styleInput} initialView={initialView} rotation={threeD} cursor={null} place={marked} weatherPoint={null} huts={NONE} onHut={noop}
          onApi={onApi} onStatus={setStatus} onView={setView} onTile={(service, ok) => (service === "ign" ? onIgn(ok ? "tile-ok" : "tile-error") : relief.onTile(service, ok))}
          onDataError={noop} onOverlayError={noop} onWeatherError={noop} onTrackPoint={noop} drawing={false} onPick={onPick} compactCredit cooperativeGestures
        />
        <div className="obs-zoom">
          <button type="button" className="button button-rond map-control" onClick={() => api.current?.zoomBy(1)} aria-label={t.zoomIn}><Icon name="plus" /></button>
          <button type="button" className="button button-rond map-control" onClick={() => api.current?.zoomBy(-1)} aria-label={t.zoomOut}><Icon name="minus" /></button>
        </div>
      </div>
      </MapFrame>
      {/* Au clavier, on déplace la carte avec les flèches puis on prend son centre. */}
      <button type="button" className="button" data-tone="valide" disabled={status !== "ready"} onClick={() => onPick({ lat: view.lat, lng: view.lng })}>{t.center}</button>
    </>
  );
}
