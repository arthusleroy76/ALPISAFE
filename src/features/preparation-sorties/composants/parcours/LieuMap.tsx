"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Icon } from "@/ui/composants/Icon";
import type { MapApi, MapView } from "@/features/carte/composants/MapCanvas";
import { MapBar, mapData, useMapFrame } from "@/features/carte/composants/MapFrame";
import { slopesLayer, slopesShown } from "@/features/carte/logique/slopes-choice";
import { framingChanged } from "@/features/carte/logique/zone";
import type { DraftPoint } from "@/features/preparation-sorties/logique/sortie/draw";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { placeTexts } from "@/shared/i18n/fr-lieu-date";
import { SIDE_PANEL, useMedia } from "@/shared/hooks/useMedia";
import { providers } from "@/shared/providers";
import type { Bounds } from "@/shared/trace/stats";
import { deferred } from "@/ui/composants/deferred";
import { usePrepMap } from "./usePrepMap";

const t = placeTexts;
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
export function LieuMap({ outing, frame: shown = null, touched, onTouch, onTake, onZone, cursor, onTrackPoint, draw = null, centerRef, onNoMap }: {
  outing: SavedOuting | null;
  /** Une emprise à montrer une fois. */
  frame?: Bounds | null;
  touched: Spot | null;
  onTouch: (spot: Spot | null) => void;
  onTake: (spot: Spot, zoom: number) => void;
  onZone: ((center: Spot) => void) | null;
  /** Point du profil, montré sur la trace. */
  cursor: { lon: number; lat: number } | null;
  /** Absent sans profil : un appui sur la trace propose alors le lieu, comme ailleurs sur la carte. */
  onTrackPoint: ((spot: Spot) => void) | null;
  /**
   * Tracé à la main en cours : un appui pose un point, et rien d'autre ne répond sur la carte. `bar` : ses commandes,
   * posées sur la carte quand le bandeau n'est pas à côté d'elle.
   */
  draw?: {
    points: DraftPoint[];
    onPoint: (spot: Spot) => void;
    bar: ReactNode;
    onHidden: (hidden: boolean) => void;
    /** Repère d'un massif, et trace en cours de reprise : ils couvriraient la croix et les points. */
    hidePlace: boolean;
    hideTrack: boolean;
  } | null;
  /** La carte ne s'affiche pas sur cet appareil. */
  onNoMap?: () => void;
  /** Le centre de la partie visible, pour « Ajouter le centre ». */
  centerRef?: RefObject<Spot | null>;
}) {
  const side = useMedia(SIDE_PANEL);
  // Carte étroite : les sources se replient derrière « i » pour ne pas couvrir l'échelle.
  const narrow = !useMedia("(min-width: 1200px)");
  const { api, onApi, status, setStatus, view, onView, initialView, styleInput, marked, home, relief } = usePrepMap(outing, side ? PANEL_PX : 0, null, undefined, shown);
  const frame = useRef<HTMLDivElement>(null);
  const { size, setSize } = useMapFrame(frame);
  const [from, setFrom] = useState<MapView>(view);
  /** Vrai tant que le prochain mouvement vient du site : un geste sur la carte l'annule. */
  const own = useRef(true);
  const lastMarked = useRef(marked);
  useEffect(() => {
    if (shown) own.current = true;
  }, [shown]);
  // Le dessin se fait sur la carte : masquée, elle revient.
  const [wasDrawing, setWasDrawing] = useState(false);
  if (wasDrawing !== !!draw) {
    setWasDrawing(!!draw);
    // Masquée, la carte revient pour dessiner ; agrandie, elle rend la page à la fin du dessin.
    if (draw ? size === "hidden" : size === "large") setSize("normal");
  }
  useEffect(() => {
    if (status === "no-webgl") onNoMap?.();
  }, [status, onNoMap]);
  const onHidden = draw?.onHidden;
  useEffect(() => onHidden?.(size === "hidden"), [onHidden, size]);
  useEffect(() => {
    if (centerRef) centerRef.current = { lng: view.lng, lat: view.lat };
  }, [centerRef, view.lng, view.lat]);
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
    if (!onTrackPoint || draw) return;
    onTrace.current = spot;
    onTrackPoint(spot);
  };
  const touch = (spot: Spot) => {
    if (draw) return draw.onPoint(spot);
    // Sur la trace, le point choisi avant hors d'elle s'efface.
    onTouch(onTrace.current?.lng === spot.lng && onTrace.current.lat === spot.lat ? null : spot);
  };
  const pending = useMemo(() => (touched ? { ...touched, name: written(touched) } : null), [touched]);

  const [slopesOn, setSlopesOn] = useState(false);
  const available = slopesLayer(view, SOURCES);
  const layer = slopesOn ? available : null;
  const draft = draw?.points;
  const hideTrack = !!draw?.hideTrack;
  const input = useMemo(() => {
    if (!layer && !draft) return styleInput;
    const traced = hideTrack ? { ...styleInput, segments: NONE, waypoints: NONE } : styleInput;
    // Pendant un dessin, la variante se cache : elle couvrirait la croix et les points.
    const shown = draft ? { ...traced, variant: NONE } : traced;
    return { ...shown, draft, layers: layer ? { ...styleInput.layers, [layer]: true } : styleInput.layers };
  }, [styleInput, layer, draft, hideTrack]);
  const source = layer === "slopes" ? "slopes" : layer ? "slopes-computed" : null;
  /** L'échec ne vaut que pour la couche et le lieu où il a eu lieu : toute nouvelle demande de tuiles l'efface. */
  const [failed, setFailed] = useState(false);
  /** La source dont toutes les images sont arrivées, réussies ou non. */
  const [loaded, setLoaded] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  // Les coordonnées, pas l'objet : relire la sortie en refait un sans changer de lieu.
  const where = marked ? `${marked.lng},${marked.lat}` : "";
  const [asked, setAsked] = useState({ layer, where });
  if (asked.layer !== layer || asked.where !== where) {
    setAsked({ layer, where });
    setFailed(false);
    setLoaded(null);
    // Même couche, autre lieu : les images en échec ne repartiraient pas seules.
    if (failed && asked.layer === layer) setRetry(retry + 1);
  }
  useEffect(() => {
    if (retry) api.current?.reload(["slopes", "slopes-computed"]);
  }, [api, retry]);
  const mapApi = useCallback((next: MapApi | null) => {
    setFailed(false);
    setLoaded(null);
    onApi(next);
  }, [onApi]);
  const notice = layer ? slopesShown({ layer, center: view, zoom: view.zoom, failed }) : null;
  const ready = !!source && loaded === source;
  const info = slopesInfo.use(!!layer);
  const toggle = useRef<HTMLButtonElement>(null);
  const reload = () => {
    setFailed(false);
    setLoaded(null);
    api.current?.reload([source!]);
    // « Recharger » s'efface : le clavier revient au bouton de la couche.
    toggle.current?.focus();
  };
  const detail = layer && info.module && <info.module.SlopesDetail layer={layer} notice={notice} ready={ready} />;
  /** Sur téléphone, « Prendre ce point » prend la place en bas de la carte : la clé et le message passent dessous. */
  const aside = !side && (!!touched || !!draw);
  // La zone annoncée est toujours là : elle doit exister avant son texte.
  const key = (
    <>
      <div role="status">{layer && info.module && <info.module.SlopesStatus layer={layer} notice={notice} loading={!ready} />}</div>
      {layer && info.status}
      {layer && info.module && <info.module.SlopesBrief layer={layer} notice={notice} onReload={reload} />}
    </>
  );

  return (
    <>
    <div ref={frame} className="prep-map" role="region" aria-label={t.mapLabel} data-status={status} data-map-size={size} data-trace={input.segments.length ? "" : undefined} data-variant={input.variant.length || undefined} {...mapData({ view, mode: relief.mode })} onPointerDownCapture={userMoves} onWheelCapture={userMoves} onKeyDownCapture={userMoves}>
      {status === "no-webgl" ? (
        <p className="prep-map-fallback">{t.noWebgl}</p>
      ) : (
        <MapCanvas
          styleInput={input} initialView={initialView} rotation={relief.mode === "3d"} cursor={cursor} place={draw?.hidePlace ? null : marked} hidePlaceName={!!draw} parking={pending} weatherPoint={null} huts={NONE} onHut={noop}
          onApi={mapApi} onStatus={setStatus} onView={moved} onTile={relief.onTile} onDataError={noop} onOverlayError={(id) => id === layer && setFailed(true)} onWeatherError={noop}
          watch={source} onWatch={(seen, loading) => setLoaded(loading ? null : seen)}
          onTrackPoint={report} drawing={!!draw} onPick={touch} compactCredit={narrow}
        />
      )}
      {status !== "no-webgl" && (
        <div className="prep-barre">
          <MapBar size={size} onSize={setSize} options={{ api, ready: status === "ready", view, mode: relief.mode, onMode: relief.choose, refused: relief.refused, home }} />
        </div>
      )}
      {status === "ready" && size !== "hidden" && (
        <>
          <div className="prep-zoom">
            <button type="button" className="button button-rond map-control" onClick={() => { own.current = false; api.current?.zoomBy(1); }} aria-label={t.zoomIn}><Icon name="plus" /></button>
            <button type="button" className="button button-rond map-control" onClick={() => { own.current = false; api.current?.zoomBy(-1); }} aria-label={t.zoomOut}><Icon name="minus" /></button>
          </div>
          {available && (
            <button ref={toggle} type="button" className="button button-petit map-control prep-slopes" aria-pressed={slopesOn} onClick={() => setSlopesOn((on) => !on)}><Icon name="layers" />{t.slopes}</button>
          )}
          {available && !aside && (
            <div className="prep-slopes-box" data-on={layer ? "" : undefined}>
              {key}
              {side && detail}
            </div>
          )}
          {onZone && !draw && framingChanged(from, view) && (
            <button type="button" className="button button-petit map-control map-zone prep-zone" onClick={() => { setFrom(view); onZone(view); }}><Icon name="search" />{t.zone}</button>
          )}
        </>
      )}
      {draw && size !== "hidden" && (
        <>
          <span className="draw-aim" aria-hidden="true" style={{ left: side ? `calc(50% + ${PANEL_PX / 2}px)` : "50%", top: "50%" }} />
          {(!side || size === "large") && draw.bar}
        </>
      )}
      {touched && !draw && (
        <div className="prep-touched" role="status">
          <p>{t.touched(written(touched))}</p>
          <button type="button" className="button button-primary" data-tone="valide" onClick={() => onTake(touched, view.zoom)}>{t.take}</button>
          <button type="button" className="button" data-tone="danger" onClick={() => onTouch(null)}>{t.drop}</button>
        </div>
      )}
    </div>
    {!side && layer && (aside || detail) && (
      <div className="prep-slopes-below">
        {aside && key}
        {detail}
      </div>
    )}
    </>
  );
}
