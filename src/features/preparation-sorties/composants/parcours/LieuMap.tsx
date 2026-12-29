"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState } from "react";
import { Icon } from "@/ui/composants/Icon";
import type { MapApi, MapView } from "@/features/carte/composants/MapCanvas";
import { slopesLayer, slopesShown, type SlopesLayer } from "@/features/carte/logique/slopes-choice";
import { framingChanged } from "@/features/carte/logique/zone";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { fr } from "@/shared/i18n/fr";
import { SIDE_PANEL, useMedia } from "@/shared/hooks/useMedia";
import { providers } from "@/shared/providers";
import { deferred } from "@/ui/composants/deferred";
import { usePrepMap } from "./usePrepMap";

const t = fr.prepare.place;
const MapCanvas = dynamic(() => import("@/features/carte/composants/MapCanvas"), { ssr: false, loading: () => <p className="map-loading">{t.mapLoading}</p> });

const NONE: never[] = [];
const noop = () => {};
const SOURCES = { ign: providers.slopes.enabled, relief: providers.terrain.enabled };
/** Légende et textes des pentes : leur code n'arrive qu'avec la couche. */
const slopesInfo = deferred(() => import("./SlopesInfo"), null);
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

  const [slopesOn, setSlopesOn] = useState(false);
  const available = slopesLayer(view, SOURCES);
  const layer = slopesOn ? available : null;
  const input = useMemo(() => (layer ? { ...styleInput, layers: { ...styleInput.layers, [layer]: true } } : styleInput), [styleInput, layer]);
  /** L'échec ne vaut que pour la couche et la carte où il a eu lieu : toute nouvelle demande de tuiles l'efface. */
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState<{ layer: SlopesLayer | null; marked: typeof marked }>({ layer, marked });
  if (asked.layer !== layer || asked.marked !== marked) {
    setAsked({ layer, marked });
    setFailed(false);
  }
  const mapApi = useCallback((next: MapApi | null) => {
    setFailed(false);
    onApi(next);
  }, [onApi]);
  const notice = layer ? slopesShown({ layer, center: view, zoom: view.zoom, failed }) : null;
  const info = slopesInfo.use(!!layer);
  const reload = () => {
    setFailed(false);
    api.current?.reload([layer === "slopes" ? "slopes" : "slopes-computed"]);
  };
  const detail = layer && info.module && <info.module.SlopesDetail layer={layer} notice={notice} />;

  return (
    <>
    <div className="prep-map" role="region" aria-label={t.mapLabel} data-status={status} onPointerDownCapture={userMoves} onWheelCapture={userMoves} onKeyDownCapture={userMoves}>
      {status === "no-webgl" ? (
        <p className="prep-map-fallback">{t.noWebgl}</p>
      ) : (
        <MapCanvas
          styleInput={input} initialView={initialView} rotation={false} cursor={cursor} place={marked} parking={pending} weatherPoint={null} huts={NONE} onHut={noop}
          onApi={mapApi} onStatus={setStatus} onView={moved} onTile={noop} onDataError={noop} onOverlayError={(id) => id === layer && setFailed(true)} onWeatherError={noop}
          onTrackPoint={report} drawing={false} onPick={touch} compactCredit={narrow}
        />
      )}
      {status === "ready" && (
        <>
          <div className="prep-zoom">
            <button type="button" className="map-control" onClick={() => { own.current = false; api.current?.zoomBy(1); }} aria-label={t.zoomIn}><Icon name="plus" /></button>
            <button type="button" className="map-control" onClick={() => { own.current = false; api.current?.zoomBy(-1); }} aria-label={t.zoomOut}><Icon name="minus" /></button>
          </div>
          {available && (
            <button type="button" className="map-control prep-slopes" aria-pressed={slopesOn} onClick={() => setSlopesOn((on) => !on)}><Icon name="layers" />{t.slopes}</button>
          )}
          {layer && (
            <div className="prep-slopes-box">
              {info.status}
              {info.module && <info.module.SlopesBrief layer={layer} notice={notice} onReload={reload} />}
              {side && detail}
            </div>
          )}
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
    {!side && detail && <div className="prep-slopes-below">{detail}</div>}
    </>
  );
}
