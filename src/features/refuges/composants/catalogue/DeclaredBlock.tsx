"use client";

/**
 * Bloc « Déclaré par le refuge » de la fiche publique. Chargé seulement si le réseau gardiens est allumé ; ses mots
 * viennent de la page, qui les a avant lui.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { watchDay } from "@/features/refuges/composants/watch-day";
import { publicDeclarations } from "@/features/refuges/donnees/declarations";
import { readState, STATE_VALUES, type State, type StateField } from "@/features/refuges/logique/catalogue/claims";
import type { Structure } from "@/features/refuges/logique/catalogue/structure";
import { declaredToday, reconfirmAfter, upcoming, type Declaration, type DeclaredStatus } from "@/features/refuges/logique/declarations";
import type { DeclaredWords } from "@/shared/i18n/refuges/declarations/fr";
import { useTexts } from "./texts";

const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (slot, name: string) => values[name] ?? slot);

/** Les jours des déclarations sont ceux de Paris, quel que soit le fuseau de l'appareil. */
const parisDay = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });

/** Au-delà, la lecture passe pour ratée ; une réponse plus tardive s'affiche quand même. */
const ANSWER_MS = 10_000;

/** Les champs sous « À venir » descendent d'un niveau et gardent l'allure des autres. */
const LATER_TITLE = { margin: 0, fontSize: ".82rem", fontWeight: 400, color: "var(--as-ink-muted)" };

/** Une fiche réunie à une autre : son identifiant, puis les anciens qui y mènent. La base en lit 5 au plus. */
export const declarationIds = (id: string, moved: Record<string, string>): string[] =>
  [id, ...Object.keys(moved).filter((old) => moved[old] === id)].slice(0, 5);

export type DeclaredRead =
  | { status: "loading" }
  | { status: "failed" }
  /** `reread` : une relecture a échoué, ou est redemandée après un échec. Les déclarations déjà lues restent affichées. */
  | { status: "ok"; declarations: Declaration[]; reread?: "loading" | "failed" };

type EntryProps = {
  declaration: Declaration;
  /** `null` : période à venir. */
  status: DeclaredStatus | null;
  /** Le jour de Paris. */
  today: string;
  words: DeclaredWords;
  /** L'état du bloc « État » que cette déclaration contredit, à dire ici. */
  differs: State | null;
};

/** Le bloc « État » garde sa valeur : la différence est dite, sans choisir. */
function contradicted({ field, value }: Declaration, status: DeclaredStatus, structure: Structure, sheetDay: string): State | null {
  if ((status !== "actuel" && status !== "annonce") || !(field in STATE_VALUES)) return null;
  const state = readState(structure, field as StateField, sheetDay);
  return state.claim && state.value !== "inconnu" && state.value !== value ? state : null;
}

function Entry({ declaration, status, today, words, differs }: EntryProps) {
  const { catalogueTexts, refugeLabels } = useTexts();
  const day = catalogueTexts.date;
  const { field, value, role, start, end, declaredOn, confirmedOn } = declaration;
  const { label, values } = words.fields[field];
  const free = field === "restrictions" || field === "information";
  const places = field === "capacite" || field === "capaciteHiver";
  const written = places
    ? fill(new Intl.PluralRules(words.tag).select(Number(value)) === "one" ? words.places.one : words.places.other, { count: value })
    : values[value] ?? value;
  // Un texte libre reste dans la langue de son auteur, que la base ne dit pas. Jusqu'à 500 caractères : pas en gras.
  const shown = free ? <span lang="" style={{ whiteSpace: "pre-line" }}>{written}</span> : written;
  const Value = free ? "span" : "strong";
  const limit = words.limits[field]?.[value];

  const period = end === null
    ? start === declaredOn && status !== null ? null : fill(words.from, { start: day(start) })
    : start === end ? fill(words.on, { start: day(start) }) : fill(words.between, { start: day(start), end: day(end) });

  const reconfirmBy = status === "actuel" ? reconfirmAfter(declaration) : null;
  // Une fermeture en cours ou une période à venir que sa durée n'a pas attendue : annoncée, pas « à actualiser ».
  const unconfirmed = status === null ? today > reconfirmAfter(declaration) : status === "annonce";
  const since = confirmedOn !== declaredOn;
  const announced = end === null
    ? since ? words.announcedFromSince : words.announcedFrom
    : start === end
      ? since ? words.announcedDaySince : words.announcedDay
      : since ? words.announcedSince : words.announced;
  const Title = status === null ? "h5" : "h4";

  return (
    <li className="sheet-state">
      <Title style={status === null ? LATER_TITLE : undefined}>{label}</Title>
      {status === "a-actualiser" ? (
        <>
          <strong>{words.stale}</strong>
          <span>{words.lastKnown} {shown}</span>
        </>
      ) : <Value>{shown}</Value>}
      {limit && <span className="hint">{limit}</span>}
      {free && <span className="hint">{words.asWritten}</span>}
      {unconfirmed
        ? <span>{fill(announced, { start: day(start), end: end === null ? "" : day(end), declared: day(declaredOn), confirmed: day(confirmedOn) })}</span>
        : period && <span className="hint">{period}</span>}
      <span className="hint">{words.roles[role]}</span>
      <span className="hint">{fill(words.confirmed, { date: day(confirmedOn) })}</span>
      {reconfirmBy && (end === null || reconfirmBy < end) && <span className="hint">{fill(words.reconfirm, { date: day(reconfirmBy) })}</span>}
      {differs && (
        <span className="notice notice-warn">
          {fill(words.contradiction, {
            block: catalogueTexts.statesTitle,
            value: refugeLabels.values[field as StateField][differs.value],
            source: catalogueTexts.when(differs.claim!),
          })}
        </span>
      )}
    </li>
  );
}

type ViewProps = {
  read: DeclaredRead;
  structure: Structure;
  /** Le jour de Paris. */
  today: string;
  sheetDay: string;
  words: DeclaredWords;
  retry: () => void;
  /** Une nouvelle tentative a déjà eu lieu : après un second échec, recharger la page est proposé. */
  retried: boolean;
};

export function DeclaredView({ read, structure, today, sheetDay, words, retry, retried }: ViewProps) {
  const { catalogueTexts } = useTexts();
  const title = useRef<HTMLHeadingElement>(null);
  // Une relecture réussie retire les boutons, même quand le clavier est sur l'un d'eux : le focus reste sur le bloc.
  const keepFocus = useCallback((actions: HTMLDivElement) => () => {
    if (actions.contains(document.activeElement)) title.current?.focus({ preventScroll: true });
  }, []);
  // Dans l'ordre de l'espace gardien, pas dans celui des durées de validité.
  const order = Object.keys(words.fields);
  const current = read.status === "ok"
    ? declaredToday(read.declarations, today)
      .toSorted((a, b) => order.indexOf(a.field) - order.indexOf(b.field))
      .flatMap(({ status, declarations }) => declarations.map((declaration) => ({ declaration, status })))
    : [];
  const later = read.status === "ok" ? upcoming(read.declarations, today) : [];
  const shared = { today, words };
  // Une seule fois par champ, sur la première déclaration qui diffère.
  const said = new Set<string>();
  const entries = current.map(({ declaration, status }) => {
    const differs = said.has(declaration.field) ? null : contradicted(declaration, status, structure, sheetDay);
    if (differs) said.add(declaration.field);
    return { declaration, status, differs };
  });
  const listed = current.length + later.length;
  const reread = read.status === "ok" ? read.reread : undefined;
  const failed = read.status === "failed" || reread === "failed";
  const message = read.status === "loading" || reread === "loading" ? words.loading
    : failed ? (listed > 0 ? words.outdated : words.failed)
      : listed > 0 ? words.read : words.none;
  return (
    <section className="sheet-block">
      <h3 ref={title} tabIndex={-1}>{words.title}</h3>
      {/* Toujours montée : un lecteur d'écran n'annonce que les changements d'une zone déjà là. */}
      <div role="status" className={listed === 0 ? undefined : failed ? "notice notice-warn" : reread ? undefined : "sr-only"}>
        <p>{message}</p>
      </div>
      {failed && (
        <div className="catalogue-around" ref={keepFocus}>
          <button
            type="button" className="button"
            // Le bouton disparaît pendant la lecture : le focus reste sur le bloc.
            onClick={() => { title.current?.focus(); retry(); }}
          >
            {catalogueTexts.retry}
          </button>
          {retried && <button type="button" className="button button-quiet" onClick={() => window.location.reload()}>{words.reload}</button>}
        </div>
      )}
      {current.length > 0 && (
        <ul className="sheet-official">
          {entries.map((entry, n) => <Entry key={n} {...entry} {...shared} />)}
        </ul>
      )}
      {later.length > 0 && (
        <>
          <h4 className="sheet-upcoming">{words.upcoming}</h4>
          <ul className="sheet-official">
            {later.map((declaration, n) => <Entry key={n} declaration={declaration} status={null} differs={null} {...shared} />)}
          </ul>
        </>
      )}
    </section>
  );
}

export type DeclaredBlockProps = {
  structure: Structure;
  /** Anciennes adresses des fiches réunies, vers la nouvelle. */
  moved?: Record<string, string>;
  /** Le jour du reste de la fiche. */
  sheetDay: string;
  words: DeclaredWords;
};

/** À monter avec une clé par fiche. */
export function DeclaredBlock({ structure, moved = {}, sheetDay, words }: DeclaredBlockProps) {
  const [read, setRead] = useState<DeclaredRead>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [retried, setRetried] = useState(false);
  const [today, setToday] = useState(parisDay);
  const asked = declarationIds(structure.id, moved).join(",");

  useEffect(() => {
    let dropped = false;
    const failed = () => setRead((before) => (before.status === "ok" ? { ...before, reread: "failed" } : { status: "failed" }));
    const timer = setTimeout(failed, ANSWER_MS);
    void publicDeclarations(asked.split(","))
      .then(({ outcome, declarations }) => (outcome === "ok" ? declarations : null))
      .catch(() => null)
      .then((declarations) => {
        if (dropped) return;
        clearTimeout(timer);
        if (!declarations) return failed();
        setRetried(false);
        setRead({ status: "ok", declarations });
      });
    return () => {
      dropped = true;
      clearTimeout(timer);
    };
  }, [asked, attempt]);

  // Fiche laissée ouverte : le jour suit, et la base est relue sans vider le bloc.
  useEffect(() => watchDay(parisDay, () => {
    setToday(parisDay());
    setAttempt((n) => n + 1);
  }), []);

  const retry = () => {
    setRead((before) => (before.status === "ok" ? { ...before, reread: "loading" } : { status: "loading" }));
    setRetried(true);
    setAttempt((n) => n + 1);
  };
  return (
    <DeclaredView read={read} structure={structure} today={today} sheetDay={sheetDay} words={words} retry={retry} retried={retried} />
  );
}
