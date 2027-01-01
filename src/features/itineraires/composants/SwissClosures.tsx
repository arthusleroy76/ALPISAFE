"use client";

import { closuresNear, NEAR_TRACE_M, periodState, type Closure } from "@/features/itineraires/logique/closures";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";
import { frClosures as t } from "@/shared/i18n/fr-traces";
import type { Closures } from "./useClosures";

const DISCLAIMER = "https://www.suisse-rando.ch/fr/remarque-relative-a-lexhaustivite-des-donnees";
type Lines = Array<Array<{ lat: number; lon: number }>>;
/** « 2026-12-28 », au jour de Suisse. */
const swissDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit" });

/** Le français de la source en entier : un texte officiel n'est ni coupé ni résumé. */
function Item({ closure, title: Title, today, detourOnly }: { closure: Closure; title: "h3" | "h5"; today: string; detourOnly: boolean }) {
  const facts = (w: Closure["german"]) => [w.type, w.duration, w.reason].filter(Boolean).join(" · ");
  const { german } = closure;
  const period = periodState(closure.duration, today);
  return (
    <li>
      {closure.title ? <Title>{closure.title}</Title> : <Title lang="de">{german.title}</Title>}
      {detourOnly && <p className="notice">{t.detourOnly(NEAR_TRACE_M)}</p>}
      <p>{facts(closure)}</p>
      {period && <p>{t[period]}</p>}
      {closure.state && closure.state !== "validé" && <p>{t.state(closure.state)}</p>}
      {closure.abstract && <p>{closure.abstract}</p>}
      {closure.provider && <p className="hint">{t.from(closure.provider)}</p>}
      <p><a href={closure.link} target="_blank" rel="noopener">{t.official}</a></p>
      {closure.more && <p><a href={closure.more} target="_blank" rel="noopener">{t.more}</a></p>}
      <details className="more">
        <summary className="button button-quiet button-petit">{t.german}</summary>
        <div lang="de">
          <p>{german.title}</p>
          <p>{facts(german)}</p>
          {german.abstract && <p>{german.abstract}</p>}
        </div>
      </details>
    </li>
  );
}

/**
 * Rien ne part sans un clic. `search` identifie le tracé demandé ; `partial` : seule une partie de ce tracé est chargée ;
 * `title` : niveau des titres de signalement, selon l'endroit où le bloc est posé.
 */
export default function SwissClosures({ closures, search, lines, partial, title }: { closures: Closures; search: object; lines: Lines; partial: boolean; title: "h3" | "h5" }) {
  const answer = closures.of(search);
  const asking = answer === "asking";
  const found = answer && answer !== "asking" && answer.status === "ok" ? answer : null;
  const sorted = found && closuresNear(found.closures, lines);
  const farther = sorted ? found!.closures.filter((closure) => !sorted.near.includes(closure)) : [];
  const problem = !answer || answer === "asking" || answer.status === "ok" ? null : answer.status === "unloaded" ? frRoutesRecherche.unloaded : t[answer.status];
  const item = (closure: Closure) => (
    <Item key={closure.id} closure={closure} title={title} today={swissDay.format(found!.readAt)} detourOnly={sorted!.detourOnly.includes(closure.id)} />
  );
  return (
    <div className="stack closures">
      <p className="hint">{t.lead}</p>
      {/* Toujours monté : un bouton retiré ferait perdre le focus au clavier. */}
      <div className="hut-actions">
        <button type="button" className="button" aria-disabled={asking} onClick={() => { if (!asking) void closures.find(search, lines); }}>{t.ask}</button>
      </div>
      <p role="status" className="hint">
        {asking && t.asking}
        {sorted && (sorted.near.length ? t.near(sorted.near.length, NEAR_TRACE_M) : (found!.truncated ? t.noneCut : t.none)(NEAR_TRACE_M))}
        {sorted && !sorted.near.length && farther.length > 0 && ` ${t.elsewhere}`}
      </p>
      {problem && <p role="alert" className="notice">{problem}</p>}
      {found && sorted && (
        <>
          <p className="hint">{t.uncovered}{partial && ` ${t.partial}`}</p>
          {found.truncated && <p className="notice">{t.cut}</p>}
          {sorted.near.length > 0 && <ul>{sorted.near.map(item)}</ul>}
          {farther.length > 0 && (
            <details className="more">
              <summary className="button button-quiet button-petit">{t.farther(farther.length, NEAR_TRACE_M)}</summary>
              <ul>{farther.map(item)}</ul>
            </details>
          )}
          <p className="hint">{t.source(formatMoment(found.readAt / 1000, "Europe/Zurich"))}</p>
          <p className="hint"><a href={DISCLAIMER} target="_blank" rel="noopener">{t.disclaimer}</a></p>
        </>
      )}
    </div>
  );
}
