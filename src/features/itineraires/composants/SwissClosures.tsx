"use client";

import { useState } from "react";
import { createSwiss, type ClosuresAnswer } from "@/features/itineraires/donnees/swiss";
import { closuresNear, NEAR_TRACE_M, type Closure } from "@/features/itineraires/logique/closures";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { frClosures as t } from "@/shared/i18n/fr-traces";

const DISCLAIMER = "https://www.suisse-rando.ch/fr/remarque-relative-a-lexhaustivite-des-donnees";
type Lines = Array<Array<{ lat: number; lon: number }>>;

/** Le français de la source en entier : un texte officiel n'est ni coupé ni résumé. */
function Item({ closure }: { closure: Closure }) {
  const facts = (w: Closure["german"]) => [w.type, w.duration, w.reason].filter(Boolean).join(" · ");
  const { german } = closure;
  return (
    <li>
      <h5>{closure.title || german.title}</h5>
      <p>{facts(closure)}</p>
      {closure.abstract && <p>{closure.abstract}</p>}
      {closure.provider && <p className="hint">{t.from(closure.provider)}</p>}
      <p><a href={closure.link} target="_blank" rel="noopener">{t.official}</a></p>
      {closure.more && <p><a href={closure.more} target="_blank" rel="noopener">{t.more}</a></p>}
      <details>
        <summary>{t.german}</summary>
        <div lang="de">
          <p>{german.title}</p>
          <p>{facts(german)}</p>
          {german.abstract && <p>{german.abstract}</p>}
        </div>
      </details>
    </li>
  );
}

/** Rien ne part sans un clic. À remonter avec une `key` quand le tracé change. */
export default function SwissClosures({ lines }: { lines: Lines }) {
  const [answer, setAnswer] = useState<ClosuresAnswer | "asking" | null>(null);
  const ask = async () => {
    setAnswer("asking");
    setAnswer(await createSwiss().closures(lines));
  };
  const found = answer && answer !== "asking" && answer.status === "ok" ? answer : null;
  const sorted = found && closuresNear(found.closures, lines);
  const farther = sorted ? found!.closures.filter((closure) => !sorted.near.includes(closure)) : [];
  const problem = answer && answer !== "asking" && answer.status !== "ok" ? t[answer.status] : null;
  return (
    <div className="stack closures">
      <p className="hint">{t.lead}</p>
      {!found && (
        <div className="hut-actions">
          <button type="button" className="button" disabled={answer === "asking"} onClick={() => void ask()}>{t.ask}</button>
        </div>
      )}
      <p role="status" className="hint">
        {answer === "asking" && t.asking}
        {sorted && (sorted.near.length ? t.near(sorted.near.length, NEAR_TRACE_M) : (found!.truncated ? t.noneCut : t.none)(NEAR_TRACE_M))}
      </p>
      {problem && <p role="alert" className="notice">{problem}</p>}
      {found && sorted && (
        <>
          {found.truncated && <p className="notice">{t.cut}</p>}
          {sorted.near.length > 0 && <ul>{sorted.near.map((closure) => <Item key={closure.id} closure={closure} />)}</ul>}
          {farther.length > 0 && (
            <details>
              <summary>{t.farther(farther.length, NEAR_TRACE_M)}</summary>
              <ul>{farther.map((closure) => <Item key={closure.id} closure={closure} />)}</ul>
            </details>
          )}
          <p className="hint">{t.source(formatMoment(found.readAt / 1000, "Europe/Zurich"))}</p>
          <p className="hint"><a href={DISCLAIMER} target="_blank" rel="noopener">{t.disclaimer}</a></p>
        </>
      )}
    </div>
  );
}
