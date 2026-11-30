"use client";

import { bulletinAt, bulletinState, OFFICIAL_BULLETIN, type Bulletin, type Rating } from "@/domain/avalanche/slf";
import type { Point } from "@/domain/weather/forecast";
import { fr } from "@/i18n/fr";
import type { Avalanche } from "./useAvalanche";
import { useNow } from "./useNow";

/** Heure suisse : celle dans laquelle le bulletin est écrit. */
const moment = (value: number) =>
  new Intl.DateTimeFormat("fr-CH", { timeZone: "Europe/Zurich", weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(value);
const period = (value: string) => (value === "earlier" ? "Début de période" : value === "later" ? "Plus tard dans la période" : null);

const degree = ({ level, word, subdivision }: Rating) => (level === null ? word : `Degré ${level}${subdivision} sur 5 : ${word}`);

function Valid({ bulletin }: { bulletin: Bulletin }) {
  return (
    <>
      <dl className="forecast-facts">
        <div><dt>Zone</dt><dd>{bulletin.regions.join(", ") || "non nommée"}</dd></div>
        <div><dt>Validité</dt><dd>Valable du {moment(bulletin.validFrom)} au {moment(bulletin.validTo)}, heure suisse</dd></div>
        {bulletin.nextUpdate !== null && <div><dt>Prochaine édition</dt><dd>annoncée le {moment(bulletin.nextUpdate)}</dd></div>}
      </dl>
      {bulletin.ratings.length === 0 && <p><strong>{fr.avalanche.noRating}</strong></p>}
      {bulletin.ratings.map((rating, i) => (
        <p key={i} className="danger-level"><strong>{degree(rating)}</strong>{period(rating.period) && <small>{period(rating.period)}</small>}</p>
      ))}
      <p className="notice notice-warn">{fr.avalanche.regional}</p>
      {bulletin.problems.length > 0 && (
        <ul className="avalanche-problems">
          {bulletin.problems.map((problem, i) => (
            <li key={i}>
              <strong>{problem.label}</strong>
              {period(problem.period) && <span>{period(problem.period)}</span>}
              <span>Altitudes : {problem.elevation ?? "non précisées"}</span>
              <span>Orientations : {problem.aspects.join(", ") || "non précisées"}</span>
              {problem.text && <p>{problem.text}</p>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function AvalancheSection({ avalanche, point }: { avalanche: Avalanche; point: Point }) {
  const { step, shown, ask } = avalanche;
  const now = useNow();
  const bulletin = shown && bulletinAt(shown.bulletins, point);
  const state = bulletin && bulletinState(bulletin, Math.max(now, shown.receivedAt));

  return (
    <section className="stack" aria-labelledby="avalanche-title">
      <h2 id="avalanche-title">{fr.avalanche.title}</h2>
      <p className="hint">{fr.avalanche.scope}</p>
      {step === "failed" && <p role="alert" className="notice notice-warn">{fr.avalanche.failed}</p>}
      {(!shown || state === "expire") && (
        <button type="button" className="button" disabled={step === "asking"} onClick={() => void ask()}>Voir le bulletin pour ce point</button>
      )}
      <p role="status" className="hint">{step === "asking" ? fr.avalanche.asking : ""}</p>
      {shown && shown.bulletins.length === 0 && <p role="status" className="notice notice-warn">{fr.avalanche.none}</p>}
      {shown && shown.bulletins.length > 0 && !bulletin && <p role="status" className="notice notice-warn">{fr.avalanche.outside}</p>}
      {state === "expire" && <p role="status" className="notice notice-warn">{fr.avalanche.expired} Sa validité a pris fin le {moment(bulletin!.validTo)}.</p>}
      {state === "a-venir" && <p role="status" className="notice notice-warn">{fr.avalanche.upcoming}</p>}
      {bulletin && state !== "expire" && <Valid bulletin={bulletin} />}
      <p><a href={OFFICIAL_BULLETIN} rel="noopener">Lire le bulletin officiel</a></p>
      <p className="hint">
        Source : <a href="https://www.slf.ch" rel="noopener">WSL Institut pour l’étude de la neige et des avalanches SLF</a>, licence <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener">CC BY 4.0</a>.
        Présenté par AlpiSafe : balisage retiré, sans la carte ni la tendance.
      </p>
    </section>
  );
}
