"use client";

/** Chargé seulement à l'ouverture de la ligne : la carte n'en porte pas le poids avant. */
import type { ReactNode } from "react";
import { More } from "@/ui/composants/More";
import { isInSwitzerland } from "@/features/carte/logique/basemap";
import { useNow } from "@/shared/hooks/useNow";
import { sourceDay } from "@/features/itineraires/logique/routes";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { fileAge, nearbyEvents, sectorsFor, type LatLng, type NearbyEvent } from "@/features/routes-et-cols/logique/events";
import type { Closure } from "@/features/routes-et-cols/logique/ign";
import type { Roads } from "@/features/routes-et-cols/donnees/roads";
import { formatDistance } from "@/shared/trace/format";
import { frRoutes as t } from "@/shared/i18n/fr-routes";
import type { RoadsNearby } from "./useRoads";

/** Les plus proches d'abord ; le reste reste à un clic. */
const SHOWN = 10;
const TIME_ZONE = "Europe/Paris";
const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: TIME_ZONE });
const moment = (at: number) => formatMoment(at / 1000, TIME_ZONE);

function Event({ event }: { event: NearbyEvent }) {
  const validity = [
    event.start !== null && (event.planned ? t.from : t.since)(day.format(event.start)),
    event.endAt !== null ? t.until(day.format(event.endAt)) : t.noEnd,
  ].filter(Boolean).join(" ");
  return (
    <li>
      <p>{event.planned && <><strong>{t.planned}</strong> · </>}<strong>{event.natures.map((nature) => t.natures[nature]).join(" · ")}</strong></p>
      <p>{[event.road ?? t.unknownRoad, event.place, t.distance(formatDistance(event.distanceM))].filter(Boolean).join(" · ")}</p>
      {event.text && <p lang={event.lang}>{event.text}</p>}
      <p>{validity.charAt(0).toUpperCase() + validity.slice(1)}{event.periods ? ` · ${event.periods}` : ""}</p>
      {event.natures.includes("winterClosed") && <p>{t.winter}</p>}
      <p className="hint">{[event.published !== null && t.published(day.format(event.published)), event.emitter ?? t.bolzano.emitter].filter(Boolean).join(" · ")}</p>
    </li>
  );
}

function ClosureItem({ closure }: { closure: Closure }) {
  const modified = sourceDay(closure.modified);
  return (
    <li>
      <p><strong>{closure.road ?? t.ign.unnamed}</strong> · {t.distance(formatDistance(closure.distanceM))}</p>
      <p>{closure.periods.map(t.period).join(" ; ")}</p>
      {modified && <p className="hint">{t.ign.modified(modified)}</p>}
    </li>
  );
}

function Capped({ label, items }: { label: string; items: ReactNode[] }) {
  return (
    <>
      <ul className="road-list" aria-label={label}>{items.slice(0, SHOWN)}</ul>
      {items.length > SHOWN && (
        <details>
          <summary>{t.more(items.length - SHOWN)}</summary>
          <ul className="road-list">{items.slice(SHOWN)}</ul>
        </details>
      )}
    </>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return <section className="stack" aria-label={title}><h3>{title}</h3>{children}</section>;
}

const events = (label: string, list: NearbyEvent[]) =>
  list.length === 0 ? <p>{t.none}</p> : <Capped label={label} items={list.map((event) => <Event key={event.id} event={event} />)} />;

function Results({ roads, from, now }: { roads: Roads; from: LatLng; now: number }) {
  const { bison, ign, bolzano } = roads;
  const age = bison?.status === "ok" ? fileAge(bison.publishedAt, now) : null;
  return (
    <>
      {bison && (
        <Block title={t.bison.title}>
          {bison.status === "failed" ? <p role="alert" className="notice">{t.bison.failed}</p> : (
            <>
              <p className="hint">{t.bison.from(moment(bison.publishedAt))}</p>
              {age === "old" && <p className="notice">{t.bison.old}</p>}
              {age === "hidden" ? <p className="notice">{t.bison.hidden}</p> : events(t.bison.title, nearbyEvents(bison.events, from, now))}
              <p className="hint">{t.bison.credit}</p>
            </>
          )}
        </Block>
      )}
      {bolzano && (
        <Block title={t.bolzano.title}>
          {bolzano.status === "failed" ? <p role="alert" className="notice">{t.bolzano.failed}</p> : (
            <>
              <p className="hint">{t.bolzano.note}</p>
              {events(t.bolzano.title, nearbyEvents(bolzano.events, from, now))}
              <p className="hint">{t.bolzano.credit}</p>
            </>
          )}
        </Block>
      )}
      {ign && (
        <Block title={t.ign.title}>
          {ign.status === "failed" ? <p role="alert" className="notice">{t.ign.failed}</p> : (
            <>
              <p className="hint">{t.ign.intro}</p>
              {ign.truncated && <p className="notice">{t.ign.truncated}</p>}
              {ign.list.length === 0 ? <p>{t.ign.none}</p> : <Capped label={t.ign.title} items={ign.list.map((closure) => <ClosureItem key={`${closure.road}-${JSON.stringify(closure.periods)}`} closure={closure} />)} />}
              <p className="hint">{t.ign.credit}</p>
            </>
          )}
        </Block>
      )}
    </>
  );
}

export default function RoutesSection({ roads, point }: { roads: RoadsNearby; point: LatLng }) {
  const { search, find } = roads;
  const now = useNow();
  // Une réponse sur le départ d'une autre trace ne vaut plus.
  const shown = search.step !== "idle" && (search.from.lat !== point.lat || search.from.lng !== point.lng) ? { step: "idle" as const } : search;
  const sectors = sectorsFor(point);
  const links = [...(sectors.france ? t.links.france : []), ...(isInSwitzerland(point.lng, point.lat) ? t.links.switzerland : [])];
  const covered = sectors.france || sectors.bolzano;
  return (
    <>
      {covered ? (
        <>
          <p className="hint">{t.intro} <More>{[sectors.france && t.sent.france, sectors.bolzano && t.sent.bolzano].filter(Boolean).join(" ")}</More></p>
          <button type="button" className="button" disabled={shown.step === "asking"} onClick={() => void find({ lat: point.lat, lng: point.lng })}>{t.search}</button>
        </>
      ) : <p>{t.outside}</p>}
      {shown.step === "asking" && <p role="status" className="hint">{t.asking}</p>}
      {shown.step === "failed" && <p role="alert" className="notice">{t.failed}</p>}
      {shown.step === "found" && <Results roads={shown.roads} from={point} now={Math.max(now, shown.askedAt)} />}
      <p className="hint">{t.always}</p>
      {links.length > 0 && (
        <p className="hint">{links.map((link) => <span key={link.href}><a href={link.href} target="_blank" rel="noopener">{link.label}</a> </span>)}</p>
      )}
    </>
  );
}
