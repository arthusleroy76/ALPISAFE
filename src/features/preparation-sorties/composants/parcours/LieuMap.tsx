"use client";

import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";
import { Icon } from "@/ui/composants/Icon";
import type { MapView } from "@/features/carte/composants/MapCanvas";
import { framingChanged } from "@/features/carte/logique/zone";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { fr } from "@/shared/i18n/fr";
import { SIDE_PANEL, useMedia } from "@/shared/hooks/useMedia";
import { usePrepMap } from "./usePrepMap";

const t = fr.prepare.place;
const MapCanvas = dynamic(() => import("@/features/carte/composants/MapCanvas"), { ssr: false, loading: () => <p className="map-loading">{t.mapLoading}</p> });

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
export function LieuMap({ outing, touched, onTouch, onTake, onZone, cursor, onTrackPoint }: {
  outing: SavedOuting | null;
  touched: Spot | null;
  onTouch: (spot: Spot | null) => void;
  onTake: (spot: Spot, zoom: number) => void;
  onZone: ((center: Spot) => void) | null;
  /** Point du profil, montré sur la trace. */
  cursor: { lon: number; lat: number } | null;
  /** Absent sans profil : un appui sur la trace propose alors le lieu, comme ailleurs sur la carte. */
  onTrackPoint: ((spot: Spot) => void) | null;
}) {
  const side = useMedia(SIDE_PANEL);
  // Carte étroite : les sources se replient derrière « i » pour ne pas couvrir l'échelle.
  const narrow = !useMedia("(min-width: 1200px)");
  const { api, onApi, status, setStatus, view, onView, initialView, styleInput, marked } = usePrepMap(outing, side ? PANEL_PX : 0);
  const [from, setFrom] = useState<MapView>(view);
  /** Vrai tant que le prochain mouvement vient du site : un geste sur la carte l'annule. */
  const own = useRef(true);
  const lastMarked = useRef(marked);
  const userMoves = () => {
    own.current = false;
  };
  const moved = (next: MapView) => {
    onView(next);
    // Un autre lieu : ce cadrage-là vient du site.
    if (own.current || lastMarked.current !== marked) {
      own.current = false;
      lastMarked.current = marked;
      setFrom(next);
    }
  };
  /** La carte annonce un appui sur la trace avant l'appui sur le fond : celui-là ne propose pas un autre lieu. */
  const onTrace = useRef<Spot | null>(null);
  const report = (spot: Spot) => {
    if (!onTrackPoint) return;
    onTrace.current = spot;
    onTrackPoint(spot);
  };
  const touch = (spot: Spot) => {
    // Sur la trace, le point choisi avant hors d'elle s'efface.
    onTouch(onTrace.current?.lng === spot.lng && onTrace.current.lat === spot.lat ? null : spot);
  };
  const pending = useMemo(() => (touched ? { ...touched, name: written(touched) } : null), [touched]);

  return (
    <div className="prep-map" role="region" aria-label={t.mapLabel} data-status={status} onPointerDownCapture={userMoves} onWheelCapture={userMoves} onKeyDownCapture={userMoves}>
      {status === "no-webgl" ? (
        <p className="prep-map-fallback">{t.noWebgl}</p>
      ) : (
        <MapCanvas
          styleInput={styleInput} initialView={initialView} rotation={false} cursor={cursor} place={marked} parking={pending} weatherPoint={null} huts={NONE} onHut={noop}
          onApi={onApi} onStatus={setStatus} onView={moved} onTile={noop} onDataError={noop} onOverlayError={noop} onWeatherError={noop}
          onTrackPoint={report} drawing={false} onPick={touch} compactCredit={narrow}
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
