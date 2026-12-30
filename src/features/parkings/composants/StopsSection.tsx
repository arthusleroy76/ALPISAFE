import dynamic from "next/dynamic";
import { useState } from "react";
import { More } from "@/ui/composants/More";
import { inSwitzerland } from "@/features/parkings/logique/departures";
import type { LatLng } from "@/features/parkings/logique/parkings";
import { listedStops, STOPS_SHOWN, type LinePage, type Stop } from "@/features/parkings/logique/stops";
import { sourceDay } from "@/features/itineraires/logique/routes";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { providers } from "@/shared/providers";
import { formatDistance } from "@/shared/trace/format";
import { haversineM } from "@/shared/trace/stats";
import { frParkings, type Origin } from "@/shared/i18n/fr-parkings";
import { frStops as t } from "@/shared/i18n/fr-arrets";
import type { Parkings } from "./useParkings";
import "./departures.css";

/** Sans ce repli, un code introuvable (réseau coupé) ferait tomber tout le panneau. */
const Missing = () => <p role="alert" className="notice">{t.departuresMissing}</p>;
/** Sans `loading`, l'attente remonterait à la rubrique entière des parkings, qui disparaîtrait. */
const Departures = dynamic(() => import("./Departures").catch(() => ({ default: Missing })), {
  loading: () => <p role="status" className="hint">{t.departuresLoading}</p>,
});

/** Au-delà, la réponse ne vaut plus pour le centre de la carte. */
const MOVED_M = 500;

/** Au-delà, les fiches se replient : une gare peut en porter des dizaines. */
const PAGES_SHOWN = 3;

function LinePages({ pages }: { pages: LinePage[] }) {
  const items = pages.map(({ lines, url }) => {
    const same = pages.filter((page) => page.lines.join() === lines.join());
    const rank: [number, number] | undefined = same.length > 1 ? [same.findIndex((page) => page.url === url) + 1, same.length] : undefined;
    return <p key={url} className="stop-links"><a href={url} target="_blank" rel="noopener noreferrer">{t.linePage.before(lines, rank)}</a>{t.linePage.after}</p>;
  });
  return pages.length > PAGES_SHOWN ? <details><summary>{t.linePages(pages.length)}</summary>{items}</details> : items;
}

function Item({ stop, origin, outingDate, onShow }: { stop: Stop; origin: Origin; outingDate: string; onShow?: (stop: Stop) => void }) {
  const [departures, setDepartures] = useState(false);
  const swiss = providers.departures.enabled && inSwitzerland(stop);
  const modified = sourceDay(stop.modified);
  const lines = t.lines(stop.lines, stop.kind);
  return (
    <li>
      <p><strong>{stop.name ?? t.unnamed}</strong> · {frParkings.distance[origin](formatDistance(stop.distanceM))}</p>
      <p>{[t.kind(stop.kind), lines].filter(Boolean).join(" · ")}</p>
      {stop.networks.length > 0 && <p>{t.networks(stop.networks)}</p>}
      {stop.operators.length > 0 && <p>{t.operators(stop.operators)}</p>}
      <LinePages pages={stop.pages} />
      <p className="hint">{modified ? frParkings.modified(modified) : frParkings.noDate}</p>
      <div className="row stop-links">
        {onShow && <button type="button" className="button button-quiet" onClick={() => onShow(stop)} aria-label={frParkings.showLabel(stop.name ?? t.unnamed)}>{frParkings.show}</button>}
        {stop.website && !stop.pages.some((page) => page.url === stop.website) && <a href={stop.website} target="_blank" rel="noopener noreferrer">{t.site}</a>}
        <a href={`https://www.openstreetmap.org/${stop.type}/${stop.id}`} target="_blank" rel="noopener noreferrer">{t.link}</a>
      </div>
      {swiss && (
        <button type="button" className="button button-quiet departure-toggle" aria-expanded={departures} aria-label={t.departuresFor(stop.name ?? t.unnamed)} onClick={() => setDepartures((open) => !open)}>
          {t.departures}
        </button>
      )}
      {departures && <Departures stop={stop} outingDate={outingDate} />}
    </li>
  );
}

export function StopsSection({ stops, origin, point, outingDate, onShow }: { stops: Parkings["stops"]; origin: Origin; point: LatLng; outingDate: string; onShow?: (stop: Stop) => void }) {
  const { search, find } = stops;
  // Une réponse sur un autre point de départ ne vaut plus ; autour du centre, elle reste.
  const stale = origin !== "center" && search.step !== "idle" && (search.from.lat !== point.lat || search.from.lng !== point.lng);
  const shown = stale ? { step: "idle" as const } : search;
  const movedM = origin === "center" && shown.step === "found" ? haversineM({ lat: shown.from.lat, lon: shown.from.lng }, { lat: point.lat, lon: point.lng }) : 0;
  return (
    <section className="stack" aria-label={t.title}>
      <h3>{t.title}</h3>
      <p className="hint">{t.intro[origin]} <More label={t.sentLabel}>{frParkings.sent[origin]}</More></p>
      <button type="button" className="button" data-tone={shown.step === "busy" || shown.step === "failed" ? "moyen" : undefined} disabled={shown.step === "asking"} onClick={() => void find({ lat: point.lat, lng: point.lng })}>
        {shown.step === "busy" || shown.step === "failed" ? t.retry : t.search}
      </button>
      {shown.step === "asking" && <p role="status" className="hint">{t.asking}</p>}
      {shown.step === "busy" && <p role="alert" className="notice">{t.busy}</p>}
      {shown.step === "failed" && <p role="alert" className="notice">{t.failed}</p>}
      {shown.step === "found" && (
        <>
          {movedM > MOVED_M && <p role="status" className="notice">{frParkings.moved(formatDistance(movedM))}</p>}
          <p role="status">{shown.list.stops.length === 0 ? t.none[origin] : t.found(shown.list.stops.length)}</p>
          {shown.list.stops.length > 0 && (
            <ul className="parking-list" aria-label={t.list}>
              {listedStops(shown.list.stops).map((stop) => <Item key={`${stop.type}-${stop.id}`} stop={stop} origin={origin} outingDate={outingDate} onShow={onShow} />)}
            </ul>
          )}
          {shown.list.stops.length > STOPS_SHOWN && <p className="hint">{t.more(STOPS_SHOWN, shown.list.stops.length)}</p>}
          <p className="hint">{t.limits}</p>
          <p className="hint">{frParkings.asked(formatMoment(shown.askedAt / 1000, Intl.DateTimeFormat().resolvedOptions().timeZone))}</p>
        </>
      )}
    </section>
  );
}
