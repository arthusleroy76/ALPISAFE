"use client";

import type { RoutePrep as Prep } from "@/features/itineraires/logique/c2c";
import { formatElevation } from "@/shared/trace/format";
import { frPoints } from "@/shared/i18n/fr-points";

const t = frPoints.prep;
const metres = (value: number | null) => (value === null ? frPoints.missing : formatElevation(value));

/** Ce que la fiche camptocamp apporte pour préparer : chiffres d'abord, textes longs repliés. */
export default function RoutePrep({ prep }: { prep: Prep }) {
  const facts: Array<[keyof typeof t.labels, string]> = [
    ["durations", prep.durations.length ? t.days(prep.durations) : frPoints.missing],
    ["elevationMin", metres(prep.elevationMin)],
    ["heightDiffDown", metres(prep.heightDiffDown)],
    ["heightDiffDifficulties", metres(prep.heightDiffDifficulties)],
    ["routeTypes", prep.routeTypes.map((type) => t.routeTypes[type]).join(", ") || frPoints.missing],
    ["glacierGear", (prep.glacierGear && t.glacierGear[prep.glacierGear]) || frPoints.missing],
    ["liftAccess", t.lift(prep.liftAccess)],
  ];
  return (
    <section aria-labelledby="route-prep" className="stack">
      <h4 id="route-prep">{t.title}</h4>
      {prep.textLang !== "fr" && <p className="hint">{t.lang(prep.textLang)}</p>}
      {prep.summary && <p className="hut-text" lang={prep.textLang}>{prep.summary}</p>}
      <dl className="forecast-facts">
        {facts.map(([key, value]) => <div key={key}><dt>{t.labels[key]}</dt><dd>{value}</dd></div>)}
      </dl>
      {prep.texts.map((block) => (
        <details key={block.key} className="more">
          <summary className="button button-quiet button-petit">{t.texts[block.key]}</summary>
          <p className="hut-text" lang={prep.textLang}>{block.text}</p>
        </details>
      ))}
      <p className="hint">{t.note}</p>
    </section>
  );
}
