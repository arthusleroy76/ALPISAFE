"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { BookingLink, bookingLimits } from "./BookingLink";
import { createCatalogue } from "@/features/refuges/donnees/catalogue";
import { bookingLink } from "@/features/refuges/logique/booking";
import { readState } from "@/features/refuges/logique/catalogue/claims";
import { aroundScope, distanceText, fullDay, inArea, stateLine } from "@/features/refuges/logique/catalogue/around";
import { CORRIDOR_RADII_M, nearby, type Nearby } from "@/features/refuges/logique/catalogue/corridor";
import type { TrackSegment } from "@/shared/gpx/types";
import { HUT_MAX } from "@/features/preparation-sorties/logique/parcours/prep";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";
import { organisationTexts } from "@/shared/i18n/fr-organisation";
import { refugeLabels } from "@/shared/i18n/fr-refuges-catalogue";
import { Segmented } from "@/ui/composants/Segmented";

const t = organisationTexts;
const a = t.around;
const SHOWN = 8;
/** Garde les fichiers lus d'une étape à l'autre. */
const catalogue = createCatalogue();

type Answer = Awaited<ReturnType<typeof catalogue.area>>;
type OnPick = ((name: string, id: string) => void) | null;
/** Ce que l'appelant offre sous chaque lieu, en plus de la fiche : le noter. */
type Note = (found: Nearby) => ReactNode;

function Row({ found, today, onPick, note }: { found: Nearby; today: string; onPick: OnPick; note: Note }) {
  const label = found.name ?? refugeLabels.unnamed(found.category);
  const facts = [found.name && refugeLabels.categories[found.category], refugeLabels.altitude(found.altitude), distanceText(found.distanceM)];
  const states = ["ouverture", "gardiennage"] as const;
  const bothUnknown = states.every((field) => readState(found, field, today).reliability === "inconnu");
  const booking = bookingLink(found, today);
  return (
    <li>
      <strong>{label}</strong>
      <span>{facts.filter(Boolean).join(" · ")}</span>
      {bothUnknown ? <span>{a.unknownStates}</span> : states.map((field) => <span key={field}>{stateLine(found, field, today)}</span>)}
      {found.missingSince && <span>{a.missing(fullDay(found.missingSince))}</span>}
      <div className="prep-links">
        <a href={refugeLabels.sheetHref(found.id)} target="_blank" rel="noopener" aria-label={frRoutesRecherche.newTab(`${refugeLabels.sheet} : ${label}`)}>{frRoutesRecherche.newTab(refugeLabels.sheet)}</a>
        {booking && <BookingLink booking={booking} words={refugeLabels.booking} limits={false} label={label} />}
        {onPick && found.name && <button type="button" className="button button-quiet button-petit" data-tone="valide" aria-label={t.choose(found.name)} onClick={() => onPick(found.name!, found.id)}>{a.choose}</button>}
        {note(found)}
      </div>
    </li>
  );
}

function Group({ title, list, today, onPick, note }: { title: string; list: Nearby[]; today: string; onPick: OnPick; note: Note }) {
  const [shown, setShown] = useState(SHOWN);
  const rows = useRef<HTMLUListElement>(null);
  /** Le bouton peut disparaître : le focus va à la première ligne ajoutée. */
  const more = (event: MouseEvent) => {
    event.preventDefault();
    flushSync(() => setShown(shown + SHOWN));
    rows.current?.children[shown]?.querySelector("a")?.focus();
  };
  if (!list.length) return null;
  return (
    <>
      <h3>{title}</h3>
      <ul ref={rows}>{list.slice(0, shown).map((found) => <Row key={found.id} found={found} today={today} onPick={onPick} note={note} />)}</ul>
      {list.length > shown && <button type="button" className="button" aria-label={`${a.more} : ${title}`} onClick={more}>{a.more}</button>}
    </>
  );
}

export default function CorridorHuts({ place, attached, unreadable, segments, attachHref, today, hut, onPick, note, noteFoot }: {
  place: { kind: string; lat: number; lng: number };
  attached: boolean;
  /** Une trace est jointe, mais sa lecture a échoué. */
  unreadable: boolean;
  /** `null` : la trace jointe n'est pas encore lue. */
  segments: TrackSegment[] | null;
  attachHref: string;
  today: string;
  /** Le refuge noté pour la nuit, tel que le champ le montre. */
  hut: string;
  /** `null` : aucune nuit prévue, rien à choisir. */
  onPick: OnPick;
  note: Note;
  /** Une phrase dite une fois sous les listes : la liste des lieux notés est pleine. */
  noteFoot: string | null;
}) {
  const [radius, setRadius] = useState<number>(CORRIDOR_RADII_M[1]);
  const { kind, lat, lng } = place;
  const scope = useMemo(() => aroundScope({ kind, lat, lng }, attached, segments, radius), [kind, lat, lng, attached, segments, radius]);
  const area = scope.kind === "track" || scope.kind === "center" ? scope.area : null;
  const [result, setResult] = useState<{ area: typeof area; answer: Answer } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!area) return;
    let cancelled = false;
    void catalogue.area(area).then((answer) => {
      if (!cancelled) setResult({ area, answer });
    });
    return () => {
      cancelled = true;
    };
  }, [area, attempt]);

  // Une réponse demandée pour une autre zone ne s'affiche pas.
  const answer = result && result.area === area ? result.answer : null;
  const list = useMemo(() => (area && answer?.status === "ok" ? nearby(inArea(answer.structures, area), area) : null), [area, answer]);
  const pick: OnPick = onPick && ((name, id) => {
    onPick(name, id);
    setPicked(name);
  });
  // On ne confirme que ce que le champ contient encore, coupé à sa longueur.
  const noted = !!onPick && !!picked && hut === picked.slice(0, HUT_MAX);
  const retry = () => {
    setResult(null);
    setAttempt(attempt + 1);
    heading.current?.focus();
  };

  const booked = (list ?? []).flatMap((found) => bookingLink(found, today)?.tool ?? []);

  const status = scope.kind === "waiting" ? a.reading
    : !area ? ""
    : !answer ? a.loading
    : answer.status === "outside" ? a.outside
    : !list ? ""
    : list.length ? a.count(list.length)
    : [a.none, scope.kind === "track" && radius < CORRIDOR_RADII_M.at(-1)! && a.wider].filter(Boolean).join(" ");
  const group = (title: string, found: Nearby[]) => <Group key={`${title}-${radius}-${found[0]?.id}`} title={title} list={found} today={today} onPick={pick} note={note} />;

  return (
    <section className="prep-around" aria-labelledby="prep-around-title">
      <h2 id="prep-around-title" ref={heading} tabIndex={-1}>{scope.kind === "track" || scope.kind === "waiting" ? a.title : a.titlePlace}</h2>
      {unreadable && <p className="notice notice-warn">{a.unreadable}</p>}
      {scope.kind === "massif" && (
        <>
          <p>{a.massif}</p>
          <p className="prep-links"><Link href={attachHref}>{a.attach}</Link></p>
        </>
      )}
      {scope.kind === "center" && <p className="hint">{a.circle}</p>}
      {scope.kind === "track" && (
        <>
          <p className="hint" aria-hidden="true">{a.radius}</p>
          <Segmented legend={a.radius} value={String(radius)} options={CORRIDOR_RADII_M.map((value) => ({ value: String(value), label: a.radii[value] }))} onChange={(value) => setRadius(Number(value))} />
        </>
      )}
      <p role="status" className="hint">{status}</p>
      {answer?.status === "failed" && (
        <>
          <p role="alert" className="notice notice-warn">{a.failed}</p>
          <button type="button" className="button" data-tone="moyen" onClick={retry}>{a.retry}</button>
        </>
      )}
      {answer?.status === "ok" && answer.partial && <p className="notice notice-warn">{a.partial}</p>}
      {list && scope.kind === "track" && (
        <>
          {group(a.onRoute, list.filter((found) => found.onRoute))}
          {group(a.detour, list.filter((found) => !found.onRoute))}
        </>
      )}
      {list && scope.kind === "center" && group(a.near, list)}
      {list && list.length > 0 && noteFoot && <p className="hint">{noteFoot}</p>}
      <p role="status" className={noted ? "hint" : "sr-only"}>{noted ? a.picked(picked) : ""}</p>
      {booked.length > 0 && <p className="hint">{bookingLimits(refugeLabels.booking, booked)}</p>}
      <p className="hint">{refugeLabels.notRescue}</p>
      {answer?.status === "ok" && <p className="hint">{refugeLabels.credit(answer.dataDate && fullDay(answer.dataDate))}</p>}
    </section>
  );
}
