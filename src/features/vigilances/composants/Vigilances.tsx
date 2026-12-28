"use client";

/**
 * Vigilances officielles de Météo-France, à part du bulletin d'avalanche. Rien n'est gardé, ni imprimé : les
 * conditions de MeteoAlarm imposent dix minutes au plus entre la publication et l'affichage.
 */
import { useState } from "react";
import { askVigilances, type VigilanceResult } from "@/features/vigilances/donnees/vigilance";
import type { LatLng } from "@/features/vigilances/logique/departments";
import type { Warning } from "@/features/vigilances/logique/vigilance";
import { isAvalanche, lookedDays, SHOWN_FOR, warningsOn, type OutingDays } from "@/features/vigilances/logique/warnings";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { useNow } from "@/shared/hooks/useNow";
import { vigilanceTexts as t } from "@/shared/i18n/fr-vigilances";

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

const cards = (warnings: Warning[]) => <ul className="forecast-models">{warnings.map((warning) => <WarningCard key={warning.id} warning={warning} />)}</ul>;

function Result({ result, outing, now }: { result: VigilanceResult; outing: OutingDays | null; now: number }) {
  if (result.status === "outside") return <p role="status" className="notice">{t.outside}</p>;
  if (result.status === "failed") return <p role="alert" className="notice notice-warn">{t.failed}</p>;
  if (now - result.readAt > SHOWN_FOR) return <p role="status" className="notice notice-warn">{t.expired}</p>;
  const { today, read, beyond } = lookedDays(outing, result.readAt);
  if (!read.length) return <p role="status" className="notice">{t.tooFar(longDate(beyond!))}</p>;
  const area = result.departments.join(", ");
  const warnings = warningsOn(result.warnings, now, read);
  // Sortie demain : un avis d'aujourd'hui, fini avant elle, se voit quand même.
  const ongoing = read.includes(today) ? [] : warningsOn(result.warnings, now, [today]).filter((warning) => !warnings.includes(warning));
  const old = now - result.updatedAt > OLD_FEED;
  return (
    <>
      {old && <p role="status" className="notice notice-warn">{t.oldFeed(moment(result.updatedAt))}</p>}
      {warnings.length > 0 && cards(warnings)}
      {!warnings.length && !old && <p role="status" className="notice">{t.none(area, read.map(longDate), moment(result.readAt))}</p>}
      {beyond && <p role="status" className="notice">{t.partly(longDate(beyond))}</p>}
      {ongoing.length > 0 && <><p className="notice notice-warn">{t.ongoing}</p>{cards(ongoing)}</>}
      <p className="hint">{t.read(area, moment(result.readAt))}</p>
    </>
  );
}

/** `result` tenu par l'appelant : la synthèse le remonte en tête quand le niveau est orange ou rouge. */
export function Vigilances({ points, outing = null, result, onResult }: {
  points: LatLng[]; outing?: OutingDays | null; result: VigilanceResult | null; onResult: (result: VigilanceResult) => void;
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
      {result && <Result result={result} outing={outing} now={now} />}
      <p className="hint">{t.scope}</p>
      <p className="hint" lang="en">{t.disclaimer}</p>
      <p className="hint">{t.disclaimerFr}</p>
      <p className="hint">{t.source} <a href="https://www.meteoalarm.org" rel="noopener">www.meteoalarm.org</a></p>
    </div>
  );
}
