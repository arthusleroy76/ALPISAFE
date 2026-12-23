"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useEffectiveTheme } from "@/components/ThemeToggle";
import type { MapApi, MapStatus, MapView } from "@/components/map/MapCanvas";
import { CARTE_VIEW } from "@/content/massifs";
import { ACTIVE_DIRECTION, getDirection } from "@/design/tokens";
import { resolveBasemap } from "@/domain/map/basemap";
import { framingChanged } from "@/domain/map/zone";
import type { ParsedGpx } from "@/domain/gpx/types";
import type { PrepPlace } from "@/domain/prepare/prep";
import { trackBounds } from "@/domain/track/stats";
import { fr } from "@/i18n/fr";
import { useStoredValue } from "@/lib/browser-store";
import { parsePreferences } from "@/lib/preferences";
import { DEFAULT_LAYERS } from "@/map/style";
import { providers } from "@/providers";
import { SIDE_PANEL, useMedia } from "./useMedia";

const t = fr.prepare.place;
const MapCanvas = dynamic(() => import("@/components/map/MapCanvas"), { ssr: false, loading: () => <p className="map-loading">{t.mapLoading}</p> });

const NONE: never[] = [];
const noop = () => {};
/** Ce que le bandeau couvre à gauche de la carte : sa largeur et ses deux marges de 16 px. */
const PANEL_PX = 392;

export type Spot = { lng: number; lat: number };
export const written = ({ lat, lng }: Spot) => `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

/**
 * La carte de la page Lieu. Elle ne montre que la trace jointe, telle quelle : jamais de tracé inventé.
 * `onZone` : proposé après un déplacement fait par la personne, jamais après un cadrage du site.
 */
export function LieuMap({ place, track, touched, onTouch, onTake, onZone }: {
  place: PrepPlace | null;
  track: ParsedGpx | null;
  touched: Spot | null;
  onTouch: (spot: Spot | null) => void;
  onTake: (spot: Spot, zoom: number) => void;
  onZone: ((center: Spot) => void) | null;
}) {
  const theme = useEffectiveTheme();
  const side = useMedia(SIDE_PANEL);
  // Carte étroite : les sources se replient derrière « i » pour ne pas couvrir l'échelle.
  const narrow = !useMedia("(min-width: 1200px)");
  const [prefs] = useStoredValue("alpisafe:carte", parsePreferences);
  const [status, setStatus] = useState<MapStatus | "loading">("loading");
  const [initialView] = useState(() => (place ? { center: [place.lng, place.lat] as [number, number], zoom: place.zoom } : CARTE_VIEW));
  const [view, setView] = useState<MapView>({ lng: initialView.center[0], lat: initialView.center[1], zoom: initialView.zoom });
  const [from, setFrom] = useState(view);
  const api = useRef<MapApi | null>(null);
  /** Vrai tant que le prochain mouvement vient du site : un geste sur la carte l'annule. */
  const own = useRef(true);
  const userMoves = () => {
    own.current = false;
  };
  const onView = (next: MapView) => {
    setView(next);
    if (own.current) {
      own.current = false;
      setFrom(next);
    }
  };

  const lat = place?.lat;
  const lng = place?.lng;
  const zoom = place?.zoom;
  useEffect(() => {
    if (status !== "ready") return;
    const bounds = track && trackBounds(track.segments);
    own.current = true;
    // Le lieu se centre dans la partie que le bandeau laisse visible.
    api.current?.pad({ top: 0, right: 0, bottom: 0, left: side ? PANEL_PX : 0 });
    if (bounds) api.current?.fit(bounds);
    else if (lat !== undefined && lng !== undefined) api.current?.flyTo([lng, lat], zoom!);
  }, [status, track, lat, lng, zoom, side]);

  const basemap = resolveBasemap({ preference: prefs.basemap, center: view, ignStatus: providers.ign.enabled ? "ok" : "disabled" }).active;
  const segments = track?.segments ?? NONE;
  const waypoints = track?.waypoints ?? NONE;
  const styleInput = useMemo(
    () => ({ palette: getDirection(ACTIVE_DIRECTION)[theme], providers, basemap, terrain: false, layers: DEFAULT_LAYERS, segments, waypoints, variant: NONE, preview: NONE }),
    [theme, basemap, segments, waypoints],
  );
  const marked = useMemo(() => (place ? { lng: place.lng, lat: place.lat, name: place.name } : null), [place]);
  const pending = useMemo(() => (touched ? { ...touched, name: written(touched) } : null), [touched]);

  return (
    <div className="prep-map" role="region" aria-label={t.mapLabel} data-status={status} onPointerDownCapture={userMoves} onWheelCapture={userMoves} onKeyDownCapture={userMoves}>
      {status === "no-webgl" ? (
        <p className="prep-map-fallback">{t.noWebgl}</p>
      ) : (
        <MapCanvas
          styleInput={styleInput} initialView={initialView} rotation={false} cursor={null} place={marked} parking={pending} weatherPoint={null} huts={NONE} onHut={noop}
          onApi={(next) => { api.current = next; }} onStatus={setStatus} onView={onView} onTile={noop} onDataError={noop} onSlopesError={noop} onWeatherError={noop}
          onTrackPoint={noop} drawing={false} onPick={onTouch} compactCredit={narrow}
        />
      )}
      {status === "ready" && (
        <>
          <div className="prep-zoom">
            <button type="button" className="map-control" onClick={() => { own.current = false; api.current?.zoomBy(1); }} aria-label={t.zoomIn}><Icon name="plus" /></button>
            <button type="button" className="map-control" onClick={() => { own.current = false; api.current?.zoomBy(-1); }} aria-label={t.zoomOut}><Icon name="minus" /></button>
          </div>
          {onZone && framingChanged(from, view) && (
            <button type="button" className="map-control map-zone prep-zone" onClick={() => { setFrom(view); onZone(view); }}><Icon name="search" />{t.zone}</button>
          )}
        </>
      )}
      {touched && (
        <div className="prep-touched" role="status">
          <p>{t.touched(written(touched))}</p>
          <button type="button" className="button button-primary" onClick={() => onTake(touched, view.zoom)}>{t.take}</button>
          <button type="button" className="button" onClick={() => onTouch(null)}>{t.drop}</button>
        </div>
      )}
    </div>
  );
}
