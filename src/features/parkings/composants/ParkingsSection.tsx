"use client";

/** Chargé seulement à l'ouverture de la ligne : la carte n'en porte pas le poids avant. */
import { More } from "@/ui/composants/More";
import { walkToStart, type LatLng, type Parking, type RoadRestriction, type Start } from "@/features/parkings/logique/parkings";
import { sourceDay } from "@/features/itineraires/logique/routes";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { formatDistance } from "@/shared/trace/format";
import { haversineM } from "@/shared/trace/stats";
import { frParkings as t, type Origin } from "@/shared/i18n/fr-parkings";
import type { Stop } from "@/features/parkings/logique/stops";
import type { Parkings } from "./useParkings";
import { StopsSection } from "./StopsSection";

/** Dans une grande ville, des centaines d'objets : la liste s'arrête aux plus proches et le dit. */
const SHOWN = 20;
/** Au-delà, la réponse ne vaut plus pour le centre de la carte. */
const MOVED_M = 500;

function Item({ parking, origin, startEle, onShow }: { parking: Parking; origin: Origin; startEle: number | null; onShow: (parking: Parking) => void }) {
  const name = parking.name ?? t.unnamed;
  const declared = [
    t.access(parking.access),
    parking.fee && t.fee(parking.fee),
    parking.capacity && t.capacity(parking.capacity),
    parking.ele && t.ele(parking.ele),
    parking.maxheight && t.maxheight(parking.maxheight),
  ].filter(Boolean);
  const modified = sourceDay(parking.modified);
  const walk = origin === "start" ? walkToStart(parking.distanceM, parking.ele, startEle) : null;
  return (
    <li>
      <p><strong>{name}</strong> · {t.distance[origin](formatDistance(parking.distanceM))}</p>
      <p>{declared.join(" · ")}</p>
      {parking.hours && <p>{t.hours(parking.hours)}</p>}
      {parking.conditions.map(({ key, value }) => <p key={key}>{t.condition(key, value)}</p>)}
      {walk && <p>{t.walk(walk)}</p>}
      <p className="hint">{modified ? t.modified(modified) : t.noDate}</p>
      <div className="row">
        <button type="button" className="button button-quiet" onClick={() => onShow(parking)} aria-label={t.showLabel(name)}>{t.show}</button>
        <a href={`https://www.openstreetmap.org/${parking.type}/${parking.id}`} target="_blank" rel="noopener">{t.link}</a>
      </div>
    </li>
  );
}

function Roads({ roads }: { roads: RoadRestriction[] }) {
  return (
    <section className="stack" aria-label={t.roadsTitle}>
      <h3>{t.roadsTitle}</h3>
      <p className="hint">{t.roadsIntro}</p>
      {roads.length === 0 ? <p>{t.roadsNone}</p> : (
        <ul className="limits">
          {roads.map((road) => {
            const modified = sourceDay(road.modified);
            return <li key={`${road.label}-${road.key}-${road.value}`}><strong>{road.label ?? t.roadUnnamed}</strong> · {t.condition(road.key, road.value)}{modified ? ` · ${t.roadModified(modified)}` : ""}</li>;
          })}
        </ul>
      )}
      <p className="hint">{t.roadsLimits}</p>
    </section>
  );
}

type Props = {
  parkings: Parkings; origin: Origin; point: LatLng | Start; onShow: (parking: Parking) => void;
  /** Date de la sortie, ou vide : le jour proposé pour les départs. */
  outingDate: string;
  /** Présent quand un repère de parking est posé sur la carte. */
  onUnmark?: () => void;
  /** Sans lui, les arrêts ne proposent pas de repère. */
  onShowStop?: (stop: Stop) => void;
};

export default function ParkingsSection({ parkings, origin, point, outingDate, onShow, onUnmark, onShowStop }: Props) {
  const { search, find } = parkings;
  // Une réponse sur un autre point de départ ne vaut plus ; autour du centre, elle reste.
  const stale = origin !== "center" && search.step !== "idle" && (search.from.lat !== point.lat || search.from.lng !== point.lng);
  const shown = stale ? { step: "idle" as const } : search;
  const startEle = "ele" in point ? point.ele : null;
  const movedM = origin === "center" && shown.step === "found" ? haversineM({ lat: shown.from.lat, lon: shown.from.lng }, { lat: point.lat, lon: point.lng }) : 0;
  return (
    <>
      <p className="hint">{t.intro[origin]} <More>{t.sent[origin]}</More></p>
      <button type="button" className="button" disabled={shown.step === "asking"} onClick={() => void find({ lat: point.lat, lng: point.lng })}>{t.search}</button>
      {shown.step === "asking" && <p role="status" className="hint">{t.asking}</p>}
      {shown.step === "busy" && <p role="alert" className="notice">{t.busy}</p>}
      {shown.step === "failed" && <p role="alert" className="notice">{t.failed}</p>}
      {shown.step === "found" && (
        <>
          {movedM > MOVED_M && <p role="status" className="notice">{t.moved(formatDistance(movedM))}</p>}
          <p role="status">{shown.list.parkings.length === 0 ? t.none : t.found(shown.list.parkings.length)}</p>
          {shown.list.parkings.length > 0 && (
            <ul className="parking-list" aria-label={t.list}>
              {shown.list.parkings.slice(0, SHOWN).map((parking) => <Item key={`${parking.type}-${parking.id}`} parking={parking} origin={origin} startEle={startEle} onShow={onShow} />)}
            </ul>
          )}
          {shown.list.parkings.length > SHOWN && <p className="hint">{t.more(SHOWN, shown.list.parkings.length)}</p>}
          {origin === "start" && shown.list.parkings.length > 0 && <p className="hint">{t.walkNote}</p>}
          <Roads roads={shown.list.roads} />
          <p className="hint">{t.asked(formatMoment(shown.askedAt / 1000, Intl.DateTimeFormat().resolvedOptions().timeZone))}</p>
        </>
      )}
      {onUnmark && <button type="button" className="button button-quiet" data-tone="danger" onClick={onUnmark}>{t.unmark}</button>}
      <ul className="limits" aria-label={t.limitsTitle}>
        {t.limits.map((limit) => <li key={limit}>{limit}</li>)}
      </ul>
      <StopsSection stops={parkings.stops} origin={origin} point={point} outingDate={outingDate} onShow={onShowStop} />
      <p className="hint">{t.credit} <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a>.</p>
    </>
  );
}
