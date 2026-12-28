"use client";

/**
 * Vigilances officielles de Météo-France, à part du bulletin d'avalanche. Rien n'est gardé, ni imprimé : les
 * conditions de MeteoAlarm imposent dix minutes au plus entre la publication et l'affichage.
 */
import { useState } from "react";
import { askVigilances, type VigilanceResult } from "@/features/vigilances/donnees/vigilance";
import type { LatLng } from "@/features/vigilances/logique/departments";
import type { Warning } from "@/features/vigilances/logique/vigilance";
import { isAvalanche, reaches, warningsFor } from "@/features/vigilances/logique/warnings";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { useNow } from "@/shared/hooks/useNow";
import { vigilanceTexts as t } from "@/shared/i18n/fr-vigilances";

/** Après dix minutes à l'écran, une vigilance n'est plus montrée sans être relue. */
const SHOWN_FOR = 10 * 60_000;
/** Deux parutions par jour, à 6 h et 16 h : au-delà, le flux est dit ancien. Choix d'AlpiSafe. */
const OLD_FEED = 18 * 3_600_000;
const moment = (time: number) => formatMoment(time / 1000, "Europe/Paris");

function WarningCard({ warning }: { warning: Warning }) {
  return (
    <li>
      <strong>{t.title(warning.level, warning.type)}</strong>
      <span>{warning.areas.join(", ")}</span>
      <span>{t.period(moment(warning.onset), moment(warning.expires))}</span>
      <span>{t.issued(moment(warning.sent), warning.sender)}</span>
      {warning.instruction && <span>{t.instruction} : {warning.instruction}</span>}
      {warning.description && <span>{t.definition} : {warning.description}</span>}
      {isAvalanche(warning) && t.avalanche.map((line) => <span key={line}>{line}</span>)}
    </li>
  );
}

function Result({ result, day, now }: { result: VigilanceResult; day: string; now: number }) {
  if (result.status === "outside") return <p role="status" className="notice">{t.outside}</p>;
  if (result.status === "failed") return <p role="alert" className="notice notice-warn">{t.failed}</p>;
  if (now - result.readAt > SHOWN_FOR) return <p role="status" className="notice notice-warn">{t.expired}</p>;
  if (day && !reaches(day, result.readAt)) return <p role="status" className="notice">{t.tooFar(longDate(day))}</p>;
  const warnings = warningsFor(result.warnings, now, day);
  return (
    <>
      {now - result.updatedAt > OLD_FEED && <p role="status" className="notice notice-warn">{t.oldFeed(moment(result.updatedAt))}</p>}
      {warnings.length ? (
        <ul className="forecast-models">{warnings.map((warning) => <WarningCard key={warning.id} warning={warning} />)}</ul>
      ) : (
        <p role="status" className="notice">{t.none(result.departments.join(", "), moment(result.readAt))}</p>
      )}
      <p className="hint">{t.read(result.departments.join(", "), moment(result.readAt))}</p>
    </>
  );
}

/** `result` tenu par l'appelant : la synthèse le remonte en tête quand le niveau est orange ou rouge. */
export function Vigilances({ points, day = "", result, onResult }: {
  points: LatLng[]; day?: string; result: VigilanceResult | null; onResult: (result: VigilanceResult) => void;
}) {
  const [asking, setAsking] = useState(false);
  const now = useNow();
  const ask = async () => {
    setAsking(true);
    onResult(await askVigilances(points));
    setAsking(false);
  };
  return (
    <div className="stack" data-testid="vigilances">
      <p className="hint">{t.sent}</p>
      <button type="button" className="button" disabled={asking} onClick={() => void ask()}>{t.button}</button>
      <p role="status" className="hint">{asking ? t.asking : ""}</p>
      {result && <Result result={result} day={day} now={now} />}
      <p className="hint">{t.scope}</p>
      <p className="hint" lang="en">{t.disclaimer}</p>
      <p className="hint">{t.disclaimerFr}</p>
      <p className="hint">{t.source} <a href="https://www.meteoalarm.org" rel="noopener">www.meteoalarm.org</a></p>
    </div>
  );
}
