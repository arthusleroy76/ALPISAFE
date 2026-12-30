"use client";

/** Chargé seulement à l'ouverture de la ligne : la carte n'en porte pas le poids avant. */
import { Fragment, type ReactNode } from "react";
import { More } from "@/ui/composants/More";
import { isInSwitzerland } from "@/features/carte/logique/basemap";
import { useNow } from "@/shared/hooks/useNow";
import { sourceDay } from "@/features/itineraires/logique/routes";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { fileAge, nearbyEvents, sectorsFor, type LatLng, type NearbyEvent } from "@/features/routes-et-cols/logique/events";
import type { Closure } from "@/features/routes-et-cols/logique/ign";
import { departmentsNear } from "@/features/routes-et-cols/logique/departments";
import type { Roads } from "@/features/routes-et-cols/donnees/roads";
import { isOldBase, readDeclaration, type ColEntry } from "@/features/routes-et-cols/logique/osm-cols";
import { formatDistance } from "@/shared/trace/format";
import { frRoutes as t, frRoutesPlace } from "@/shared/i18n/fr-routes";
import type { RoadsNearby } from "./useRoads";

/** Les plus proches d'abord ; le reste reste à un clic. */
const SHOWN = 10;
const TIME_ZONE = "Europe/Paris";
const DAY_MS = 86_400_000;
type Texts = typeof t;
const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: TIME_ZONE });
const moment = (at: number) => formatMoment(at / 1000, TIME_ZONE);

/** Valeurs de l'émetteur, en espagnol, chacune suivie de sa traduction quand elle est connue. */
function Terms({ values }: { values: string[] }) {
  return values.map((value, index) => (
    <Fragment key={value}>
      {index > 0 && " · "}
      <span lang="es">{value}</span>
      {t.navarre.term(value) && ` (${t.navarre.term(value)})`}
    </Fragment>
  ));
}

function Event({ event, t }: { event: NearbyEvent; t: Texts }) {
  const validity = [
    event.start !== null && (event.planned ? t.from : t.since)(day.format(event.start)),
    event.endAt !== null ? t.until(day.format(event.endAt)) : t.noEnd,
  ].filter(Boolean).join(" ");
  const origin = [
    event.published !== null && (event.source === "bolzano" ? t.changed : t.published)(day.format(event.published)),
    event.emitter ?? (event.source === "bolzano" ? t.bolzano.emitter : null),
  ].filter(Boolean).join(" · ");
  return (
    <li>
      <p>{event.planned && <><strong>{t.planned}</strong> · </>}<strong>{event.terms?.length ? <Terms values={event.terms} /> : event.natures.map((nature) => t.natures[nature]).join(" · ")}</strong></p>
      <p>{[event.road ?? t.unknownRoad, event.place, t.distance(formatDistance(event.distanceM))].filter(Boolean).join(" · ")}</p>
      {event.text.map((paragraph) => <p key={paragraph} lang={event.lang}>{paragraph}</p>)}
      <p>{validity.charAt(0).toUpperCase() + validity.slice(1)}{event.periods ? ` · ${event.periods}` : ""}</p>
      {event.natures.includes("winterClosed") && event.endAt !== null && <p>{t.winter}</p>}
      {origin && <p className="hint">{origin}</p>}
    </li>
  );
}

function ClosureItem({ closure, t }: { closure: Closure; t: Texts }) {
  const modified = sourceDay(closure.modified);
  return (
    <li>
      <p><strong>{closure.road ?? t.ign.unnamed}</strong> · {t.distance(formatDistance(closure.distanceM))}</p>
      <p>{closure.periods.map(t.period).join(" ; ")}</p>
      {modified && <p className="hint">{t.ign.modified(modified)}</p>}
    </li>
  );
}

function Declared({ entry, t }: { entry: ColEntry; t: Texts }) {
  const unnamed = !entry.pass && entry.roads.length === 0;
  const several = unnamed && entry.count > 1;
  const title = entry.pass ? [entry.pass, entry.ele && `${entry.ele} m`].filter(Boolean).join(", ") : several ? t.osm.unnamed(entry.count) : entry.roads.join(", ") || t.ign.unnamed;
  const distance = (several ? t.osm.nearest : t.distance)(formatDistance(entry.distanceM));
  // Deux étiquettes qui se lisent pareil : une seule phrase, chaque valeur brute à sa suite.
  const sentences = new Map<string, string[]>();
  for (const { key, value } of entry.declarations) {
    const sentence = t.osm.declaration(key, readDeclaration(key, value));
    sentences.set(sentence, [...(sentences.get(sentence) ?? []), `${key} = ${value}`]);
  }
  return (
    <li>
      <p><strong>{title}</strong> · {[entry.pass && entry.roads.join(", "), distance].filter(Boolean).join(" · ")}</p>
      {[...sentences].map(([sentence, raw]) => (
        <p key={sentence}>{sentence}{raw.map((one) => <Fragment key={one}> · <code>{one}</code></Fragment>)}</p>
      ))}
      {entry.fromNearby && <p className="hint">{t.osm.nearby}</p>}
    </li>
  );
}

function Capped({ label, items }: { label: string; items: ReactNode[] }) {
  return (
    <>
      <ul className="road-list" aria-label={label}>{items.slice(0, SHOWN)}</ul>
      {items.length > SHOWN && (
        <details className="more">
          <summary className="button button-quiet button-petit">{t.more(items.length - SHOWN)}</summary>
          <ul className="road-list">{items.slice(SHOWN)}</ul>
        </details>
      )}
    </>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return <section className="stack" aria-label={title}><h3>{title}</h3>{children}</section>;
}

const events = (label: string, list: NearbyEvent[], none: string, texts: Texts) =>
  list.length === 0 ? <p>{none}</p> : <Capped label={label} items={list.map((event) => <Event key={event.id} event={event} t={texts} />)} />;

/** Ce qui vaut maintenant autour du départ, source par source. */
function read({ bison, ign, bolzano, navarre, osm }: Roads, from: LatLng, now: number) {
  return {
    bison, ign, bolzano, navarre, osm,
    age: bison?.status === "ok" ? fileAge(bison.publishedAt, now) : null,
    french: bison?.status === "ok" ? nearbyEvents(bison.events, from, now) : [],
    oldCols: osm?.status === "ok" && isOldBase(osm.dataDate, now),
    // Le fuseau du fichier n'est pas écrit : sans effet sur un seuil d'un jour.
    oldNavarre: navarre?.status === "ok" && navarre.updated !== null && now - Date.parse(`${navarre.updated} GMT`) > DAY_MS,
    sectors: sectorsFor(from),
    italian: bolzano?.status === "ok" ? nearbyEvents(bolzano.events, from, now) : [],
    spanish: navarre?.status === "ok" ? nearbyEvents(navarre.events, from, now) : [],
  };
}

/** Le résultat dit en une phrase, pour les lecteurs d'écran comme pour l'œil. */
function summary({ bison, ign, bolzano, navarre, osm, age, french, italian, spanish, oldCols, oldNavarre, sectors }: ReturnType<typeof read>) {
  const s = t.summary;
  const nothing = (bison?.status === "ok" && age !== "hidden" && french.length === 0) || (bolzano?.status === "ok" && italian.length === 0) || (ign?.status === "ok" && ign.list.length === 0) || (navarre?.status === "ok" && spanish.length === 0) || (osm?.status === "ok" && osm.list.length === 0);
  return [
    bison && (bison.status === "failed" ? s.failed(s.bison) : age === "hidden" ? s.hidden : s.events(french.length) + (age === "old" ? s.old : "")),
    bolzano && (bolzano.status === "failed" ? s.failed(s.bolzano) : s.announcements(italian.length)),
    ign && (ign.status === "failed" ? s.failed(s.ign) : s.closures(ign.list.length)),
    navarre && (navarre.status === "failed" ? s.failed(s.navarre) : s.navarreLines(spanish.length) + (navarre.unlocated > 0 ? s.unlocated(navarre.unlocated) : "") + (oldNavarre ? s.old : "")),
    osm && (osm.status === "ok" ? s.declared(osm.list.length) + (sectors.osmPartial ? s.partial : "") + (oldCols ? s.old : "") : s.failed(s.osm)),
    nothing && s.empty,
  ].filter(Boolean).map((line) => `${line}.`).join(" ");
}

function Results({ bison, ign, bolzano, navarre, osm, age, french, italian, spanish, oldCols, oldNavarre, sectors, t }: ReturnType<typeof read> & { t: Texts }) {
  return (
    <>
      {bison && (
        <Block title={t.bison.title}>
          {bison.status === "failed" ? <p className="notice">{t.bison.failed}</p> : (
            <>
              <p className="hint">{t.bison.from(moment(bison.publishedAt))}</p>
              {age === "old" && <p className="notice">{t.bison.old}</p>}
              {age === "hidden" ? <p className="notice">{t.bison.hidden}</p> : events(t.bison.title, french, t.none, t)}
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
              {events(t.bolzano.title, italian, t.bolzano.none, t)}
              <p className="hint">{t.bolzano.credit}</p>
            </>
          )}
        </Block>
      )}
      {navarre && (
        <Block title={t.navarre.title}>
          {navarre.status === "failed" ? <p className="notice">{t.navarre.failed}</p> : (
            <>
              <p className="hint">{t.navarre.stamp(navarre.updated, moment(navarre.readAt))}</p>
              {oldNavarre && <p className="notice">{t.navarre.old}</p>}
              {navarre.unlocated > 0 && <p className="notice">{t.navarre.unlocated(navarre.unlocated)}</p>}
              {events(t.navarre.title, spanish, t.navarre.none, t)}
              <p className="hint">{spanish.length === 0 ? t.navarre.limit : t.navarre.absent}</p>
              <p className="hint">{t.navarre.credit} <a href={t.navarre.licence} target="_blank" rel="noopener">CC BY 4.0</a>.</p>
            </>
          )}
        </Block>
      )}
      {osm && (
        <Block title={t.osm.title}>
          {osm.status !== "ok" ? <p className="notice">{t.osm.failed}</p> : (
            <>
              <p className="hint">{t.osm.intro(sourceDay(osm.dataDate.slice(0, 10)))}</p>
              {oldCols && <p className="notice">{t.osm.old}</p>}
              {sectors.osmPartial && <p className="notice">{t.osm.partial}</p>}
              {(sectors.france || sectors.bolzano || sectors.navarre) && <p className="hint">{t.osm.notYourRoute}</p>}
              {osm.list.length === 0 ? <p>{t.osm.none}</p> : <Capped label={t.osm.title} items={osm.list.map((entry) => <Declared key={entry.id} entry={entry} t={t} />)} />}
              {sectors.france && <p className="hint">{t.osm.frenchSide}</p>}
              <p className="hint">{t.osm.credit} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">openstreetmap.org/copyright</a></p>
            </>
          )}
          <p className="hint">{t.osm.limit}</p>
        </Block>
      )}
      {ign && (
        <Block title={t.ign.title}>
          {ign.status === "failed" ? <p className="notice">{t.ign.failed}</p> : (
            <>
              <p className="hint">{t.ign.intro}</p>
              {ign.truncated && <p className="notice">{t.ign.truncated}</p>}
              {ign.list.length === 0 ? <p>{t.ign.none}</p> : <Capped label={t.ign.title} items={ign.list.map((closure) => <ClosureItem key={`${closure.road}-${JSON.stringify(closure.periods)}`} closure={closure} t={t} />)} />}
              <p className="hint">{t.ign.credit}</p>
            </>
          )}
        </Block>
      )}
    </>
  );
}

/** `origin` : d'où vient `point`. « place » quand la recherche part du lieu d'une sortie, faute de trace. */
export default function RoutesSection({ roads, point, origin = "start" }: { roads: RoadsNearby; point: LatLng; origin?: "start" | "place" }) {
  const texts = origin === "place" ? frRoutesPlace : t;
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
    ...(sectors.navarre ? [t.links.navarre] : []),
    ...(isInSwitzerland(point.lng, point.lat) ? [t.links.switzerland] : []),
  ];
  const published = sectors.france || sectors.bolzano || sectors.navarre;
  const covered = published || sectors.osm;
  const found = shown.step === "found" ? read(shown.roads, point, Math.max(now, shown.askedAt)) : null;
  return (
    <>
      {covered ? (
        <>
          <p className="hint">{published ? texts.intro : texts.osm.only} <More>{[sectors.france && texts.sent.france, sectors.bolzano && t.sent.bolzano, sectors.navarre && t.sent.navarre, sectors.osm && t.sent.osm].filter(Boolean).join(" ")}</More></p>
          {/* `aria-disabled` et non `disabled` : le bouton garde le focus pendant la demande. */}
          <button type="button" className="button" aria-disabled={shown.step === "asking"} onClick={() => { if (shown.step !== "asking") void find({ lat: point.lat, lng: point.lng }); }}>{published ? t.search : t.osm.search}</button>
        </>
      ) : <p>{t.outside}</p>}
      {/* Toujours là : un lecteur d'écran n'annonce que ce qui change dans une zone déjà présente. */}
      <p role="status" className="hint">{shown.step === "asking" ? t.asking : found ? summary(found) : ""}</p>
      {shown.step === "failed" && <p role="alert" className="notice">{t.failed}</p>}
      {found && <Results {...found} t={texts} />}
      <p className="hint">{t.always}</p>
      {sectors.france && <p className="hint">{t.elsewhere}</p>}
      {links.length > 0 && (
        <ul className="published">{links.map((link) => <li key={link.href}><a href={link.href} target="_blank" rel="noopener">{link.label}</a></li>)}</ul>
      )}
    </>
  );
}
