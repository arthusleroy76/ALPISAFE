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
import { departmentsNear } from "@/features/routes-et-cols/logique/departments";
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
      {event.text.map((paragraph) => <p key={paragraph} lang={event.lang}>{paragraph}</p>)}
      <p>{validity.charAt(0).toUpperCase() + validity.slice(1)}{event.periods ? ` · ${event.periods}` : ""}</p>
      {event.natures.includes("winterClosed") && event.endAt !== null && <p>{t.winter}</p>}
      <p className="hint">{[
        event.published !== null && (event.source === "bolzano" ? t.changed : t.published)(day.format(event.published)),
        event.emitter ?? (event.source === "bolzano" ? t.bolzano.emitter : null),
      ].filter(Boolean).join(" · ")}</p>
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
        <details className="more">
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

const events = (label: string, list: NearbyEvent[], none: string) =>
  list.length === 0 ? <p>{none}</p> : <Capped label={label} items={list.map((event) => <Event key={event.id} event={event} />)} />;

/** Ce qui vaut maintenant autour du départ, source par source. */
function read({ bison, ign, bolzano }: Roads, from: LatLng, now: number) {
  return {
    bison, ign, bolzano,
    age: bison?.status === "ok" ? fileAge(bison.publishedAt, now) : null,
    french: bison?.status === "ok" ? nearbyEvents(bison.events, from, now) : [],
    italian: bolzano?.status === "ok" ? nearbyEvents(bolzano.events, from, now) : [],
  };
}

/** Le résultat dit en une phrase, pour les lecteurs d'écran comme pour l'œil. */
function summary({ bison, ign, bolzano, age, french, italian }: ReturnType<typeof read>) {
  const s = t.summary;
  const nothing = (bison?.status === "ok" && age !== "hidden" && french.length === 0) || (bolzano?.status === "ok" && italian.length === 0) || (ign?.status === "ok" && ign.list.length === 0);
  return [
    bison && (bison.status === "failed" ? s.failed(s.bison) : age === "hidden" ? s.hidden : s.events(french.length) + (age === "old" ? s.old : "")),
    bolzano && (bolzano.status === "failed" ? s.failed(s.bolzano) : s.announcements(italian.length)),
    ign && (ign.status === "failed" ? s.failed(s.ign) : s.closures(ign.list.length)),
    nothing && s.empty,
  ].filter(Boolean).map((line) => `${line}.`).join(" ");
}

function Results({ bison, ign, bolzano, age, french, italian }: ReturnType<typeof read>) {
  return (
    <>
      {bison && (
        <Block title={t.bison.title}>
          {bison.status === "failed" ? <p className="notice">{t.bison.failed}</p> : (
            <>
              <p className="hint">{t.bison.from(moment(bison.publishedAt))}</p>
              {age === "old" && <p className="notice">{t.bison.old}</p>}
              {age === "hidden" ? <p className="notice">{t.bison.hidden}</p> : events(t.bison.title, french, t.none)}
              <p className="hint">{t.bison.credit}</p>
            </>
          )}
        </Block>
      )}
      {bolzano && (
        <Block title={t.bolzano.title}>
          {bolzano.status === "failed" ? <p className="notice">{t.bolzano.failed}</p> : (
            <>
              <p className="hint">{t.bolzano.note}</p>
              {events(t.bolzano.title, italian, t.bolzano.none)}
              <p className="hint">{t.bolzano.credit}</p>
            </>
          )}
        </Block>
      )}
      {ign && (
        <Block title={t.ign.title}>
          {ign.status === "failed" ? <p className="notice">{t.ign.failed}</p> : (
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
  const departments = sectors.france ? departmentsNear(point) : [];
  const links = [
    ...(sectors.france ? [t.links.france] : []),
    ...departments.map((name) => t.links.departments[name]),
    ...(sectors.bolzano ? [t.links.bolzano] : []),
    ...(isInSwitzerland(point.lng, point.lat) ? [t.links.switzerland] : []),
  ];
  const covered = sectors.france || sectors.bolzano;
  const found = shown.step === "found" ? read(shown.roads, point, Math.max(now, shown.askedAt)) : null;
  return (
    <>
      {covered ? (
        <>
          <p className="hint">{t.intro} <More>{[sectors.france && t.sent.france, sectors.bolzano && t.sent.bolzano].filter(Boolean).join(" ")}</More></p>
          <button type="button" className="button" disabled={shown.step === "asking"} onClick={() => void find({ lat: point.lat, lng: point.lng })}>{t.search}</button>
        </>
      ) : <p>{t.outside}</p>}
      {/* Toujours là : un lecteur d'écran n'annonce que ce qui change dans une zone déjà présente. */}
      <p role="status" className="hint">{shown.step === "asking" ? t.asking : found ? summary(found) : ""}</p>
      {shown.step === "failed" && <p role="alert" className="notice">{t.failed}</p>}
      {found && <Results {...found} />}
      <p className="hint">{t.always}</p>
      {sectors.france && <p className="hint">{t.elsewhere}</p>}
      {links.length > 0 && (
        <ul className="published">{links.map((link) => <li key={link.href}><a href={link.href} target="_blank" rel="noopener">{link.label}</a></li>)}</ul>
      )}
    </>
  );
}
