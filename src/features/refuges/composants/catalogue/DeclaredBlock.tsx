"use client";

/**
 * Bloc « Déclaré par le refuge » de la fiche publique. Chargé seulement si le réseau gardiens est allumé ; les mots
 * de la langue affichée le sont avec lui.
 */
import { useEffect, useState } from "react";
import { publicDeclarations } from "@/features/refuges/donnees/declarations";
import { readState, STATE_VALUES, type StateField } from "@/features/refuges/logique/catalogue/claims";
import type { Structure } from "@/features/refuges/logique/catalogue/structure";
import { declaredToday, reconfirmAfter, upcoming, type Declaration, type DeclaredStatus } from "@/features/refuges/logique/declarations";
import type { DeclaredWords } from "@/shared/i18n/refuges/declarations/fr";
import type { RefugeLocale } from "@/shared/i18n/refuges/locales";
import { useTexts } from "./texts";

const WORDS: Record<RefugeLocale, () => Promise<DeclaredWords>> = {
  fr: () => import("@/shared/i18n/refuges/declarations/fr").then((module) => module.fr),
  en: () => import("@/shared/i18n/refuges/declarations/en").then((module) => module.en),
  it: () => import("@/shared/i18n/refuges/declarations/it").then((module) => module.it),
  es: () => import("@/shared/i18n/refuges/declarations/es").then((module) => module.es),
  de: () => import("@/shared/i18n/refuges/declarations/de").then((module) => module.de),
};

const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (slot, name: string) => values[name] ?? slot);

/** Une fiche réunie à une autre : son identifiant, puis les anciens qui y mènent. La base en lit 5 au plus. */
export const declarationIds = (id: string, moved: Record<string, string>): string[] =>
  [id, ...Object.keys(moved).filter((old) => moved[old] === id)].slice(0, 5);

export type DeclaredRead = { status: "loading" } | { status: "failed" } | { status: "ok"; declarations: Declaration[] };

type EntryProps = {
  declaration: Declaration;
  /** `null` : période à venir. */
  status: DeclaredStatus | null;
  structure: Structure;
  today: string;
  words: DeclaredWords;
};

function Entry({ declaration, status, structure, today, words }: EntryProps) {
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

  const period = end === null
    ? start === declaredOn ? null : fill(words.from, { start: day(start) })
    : start === end ? fill(words.on, { start: day(start) }) : fill(words.between, { start: day(start), end: day(end) });

  // Le bloc « État » garde sa valeur : la différence est dite, sans choisir.
  const sheetState = status === "actuel" && field in STATE_VALUES ? readState(structure, field as StateField, today) : null;
  const differs = sheetState?.claim && sheetState.value !== "inconnu" && sheetState.value !== value ? sheetState : null;

  return (
    <li className="sheet-state">
      <h4>{label}</h4>
      {status === "a-actualiser" ? (
        <>
          <strong>{words.stale}</strong>
          <span>{words.lastKnown} {shown}</span>
        </>
      ) : <Value>{shown}</Value>}
      {free && <span className="hint">{words.asWritten}</span>}
      {status === "annonce" && end !== null
        ? <span>{fill(start === end ? words.announcedDay : words.announced, { start: day(start), end: day(end), declared: day(declaredOn) })}</span>
        : period && <span className="hint">{period}</span>}
      <span className="hint">{words.roles[role]}</span>
      <span className="hint">{fill(words.confirmed, { date: day(confirmedOn) })}</span>
      {status === "actuel" && <span className="hint">{fill(words.reconfirm, { date: day(reconfirmAfter(declaration)) })}</span>}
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

type ViewProps = { read: DeclaredRead; structure: Structure; today: string; words: DeclaredWords; retry: () => void };

export function DeclaredView({ read, structure, today, words, retry }: ViewProps) {
  const { catalogueTexts } = useTexts();
  // Dans l'ordre de l'espace gardien, pas dans celui des durées de validité.
  const order = Object.keys(words.fields);
  const current = read.status === "ok"
    ? declaredToday(read.declarations, today)
      .toSorted((a, b) => order.indexOf(a.field) - order.indexOf(b.field))
      .flatMap(({ status, declarations }) => declarations.map((declaration) => ({ declaration, status })))
    : [];
  const later = read.status === "ok" ? upcoming(read.declarations, today) : [];
  const shared = { structure, today, words };
  return (
    <section className="sheet-block">
      <h3>{words.title}</h3>
      {read.status === "loading" && <p role="status">{words.loading}</p>}
      {read.status === "failed" && (
        <div role="alert">
          <p>{words.failed}</p>
          <button type="button" className="button" onClick={retry}>{catalogueTexts.retry}</button>
        </div>
      )}
      {read.status === "ok" && current.length === 0 && later.length === 0 && <p>{words.none}</p>}
      {current.length > 0 && (
        <ul className="sheet-official">
          {current.map(({ declaration, status }, n) => <Entry key={n} declaration={declaration} status={status} {...shared} />)}
        </ul>
      )}
      {later.length > 0 && (
        <>
          <h4 style={{ fontWeight: 600 }}>{words.upcoming}</h4>
          <ul className="sheet-official">
            {later.map((declaration, n) => <Entry key={n} declaration={declaration} status={null} {...shared} />)}
          </ul>
        </>
      )}
    </section>
  );
}

type Props = {
  structure: Structure;
  /** Anciennes adresses des fiches réunies, vers la nouvelle. */
  moved?: Record<string, string>;
  today: string;
  locale: RefugeLocale;
};

/** À monter avec `key={structure.id}`. */
export function DeclaredBlock({ structure, moved = {}, today, locale }: Props) {
  const { catalogueTexts } = useTexts();
  const [words, setWords] = useState<DeclaredWords | "failed" | null>(null);
  const [read, setRead] = useState<DeclaredRead>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const asked = declarationIds(structure.id, moved).join(",");

  useEffect(() => {
    void WORDS[locale]().then(setWords, () => setWords("failed"));
  }, [locale]);
  useEffect(() => {
    let dropped = false;
    void publicDeclarations(asked.split(","))
      .then(({ outcome, declarations }): DeclaredRead => (outcome === "ok" ? { status: "ok", declarations } : { status: "failed" }))
      .catch((): DeclaredRead => ({ status: "failed" }))
      .then((result) => !dropped && setRead(result));
    return () => void (dropped = true);
  }, [asked, attempt]);

  if (words === "failed") return <p role="alert" className="notice notice-warn">{catalogueTexts.sheetFailed}</p>;
  if (!words) return null;
  const retry = () => {
    setRead({ status: "loading" });
    setAttempt((n) => n + 1);
  };
  return <DeclaredView read={read} structure={structure} today={today} words={words} retry={retry} />;
}
