"use client";

/** Chargé seulement à l'ouverture de la ligne : la carte n'en porte pas le poids avant. */
import { More } from "@/components/ui/More";
import type { LatLng, Parking } from "@/domain/parkings/parkings";
import { sourceDay } from "@/domain/routes/routes";
import { formatMoment } from "@/domain/weather/forecast";
import { formatDistance } from "@/domain/track/format";
import { haversineM } from "@/domain/track/stats";
import { frParkings as t, type Origin } from "@/i18n/fr-parkings";
import type { Parkings } from "./useParkings";

/** Dans une grande ville, des centaines d'objets : la liste s'arrête aux plus proches et le dit. */
const SHOWN = 20;
/** Au-delà, la réponse ne vaut plus pour le centre de la carte. */
const MOVED_M = 500;

function Item({ parking, origin, onShow }: { parking: Parking; origin: Origin; onShow: (parking: Parking) => void }) {
  const name = parking.name ?? t.unnamed;
  const declared = [
    t.access(parking.access),
    parking.fee && t.fee(parking.fee),
    parking.capacity && t.capacity(parking.capacity),
    parking.ele && t.ele(parking.ele),
    parking.maxheight && t.maxheight(parking.maxheight),
  ].filter(Boolean);
  const modified = sourceDay(parking.modified);
  return (
    <li>
      <p><strong>{name}</strong> · {t.distance[origin](formatDistance(parking.distanceM))}</p>
      <p>{declared.join(" · ")}</p>
      <p className="hint">{modified ? t.modified(modified) : t.noDate}</p>
      <div className="row">
        <button type="button" className="button button-quiet" onClick={() => onShow(parking)} aria-label={t.showLabel(name)}>{t.show}</button>
        <a href={`https://www.openstreetmap.org/${parking.type}/${parking.id}`} target="_blank" rel="noopener">{t.link}</a>
      </div>
    </li>
  );
}

type Props = {
  parkings: Parkings; origin: Origin; point: LatLng; onShow: (parking: Parking) => void;
  /** Présent quand un repère de parking est posé sur la carte. */
  onUnmark?: () => void;
};

export default function ParkingsSection({ parkings, origin, point, onShow, onUnmark }: Props) {
  const { search, find } = parkings;
  // Une réponse sur le départ d'une autre trace ne vaut plus ; autour du centre, elle reste.
  const stale = origin === "start" && search.step !== "idle" && (search.from.lat !== point.lat || search.from.lng !== point.lng);
  const shown = stale ? { step: "idle" as const } : search;
  const movedM = origin === "center" && shown.step === "found" ? haversineM({ lat: shown.from.lat, lon: shown.from.lng }, { lat: point.lat, lon: point.lng }) : 0;
  return (
    <>
      <p className="hint">{t.intro[origin]}</p>
      <More>{t.sent[origin]}</More>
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
              {shown.list.parkings.slice(0, SHOWN).map((parking) => <Item key={`${parking.type}-${parking.id}`} parking={parking} origin={origin} onShow={onShow} />)}
            </ul>
          )}
          {shown.list.parkings.length > SHOWN && <p className="hint">{t.more(SHOWN, shown.list.parkings.length)}</p>}
          <p className="hint">{t.asked(formatMoment(shown.askedAt / 1000, Intl.DateTimeFormat().resolvedOptions().timeZone))}</p>
        </>
      )}
      {onUnmark && <button type="button" className="button button-quiet" onClick={onUnmark}>{t.unmark}</button>}
      <ul className="limits" aria-label={t.limitsTitle}>
        {t.limits.map((limit) => <li key={limit}>{limit}</li>)}
      </ul>
      <p className="hint">{t.credit} <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a>.</p>
    </>
  );
}
