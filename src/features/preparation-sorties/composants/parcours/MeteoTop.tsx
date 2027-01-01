"use client";

/** Les altitudes de la trace à l'étape Météo : l'écart avec la prévision du lieu, la lecture, et ce qui est gardé. */
import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";
import type { LevelsAnswer } from "@/features/meteo-avalanches/meteo/donnees/weather";
import { fetchLevels } from "@/features/meteo-avalanches/meteo/donnees/weather";
import { PastDaysFold } from "@/features/meteo-avalanches/meteo/composants/PastDaysFold";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { formatWhole, isStale, roundPoint, type Day } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { traceLevels } from "@/features/meteo-avalanches/meteo/logique/levels";
import { PassagesBlock } from "@/features/preparation-sorties/composants/relecture/Passages";
import { TopValues } from "@/features/preparation-sorties/composants/relecture/TopValues";
import { highPassage } from "@/features/preparation-sorties/logique/parcours/high-passage";
import { placeKey, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { readTop, shownDays, topStale, trackKey, withTopRead, type TopRead } from "@/features/preparation-sorties/logique/parcours/weather-top";
import { buildPassages } from "@/features/preparation-sorties/logique/parcours/weather-passages";
import { summarizeTop, viewTop } from "@/features/preparation-sorties/logique/parcours/weather-top-values";
import { departure } from "@/features/preparation-sorties/logique/sortie/departs";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { parseGpx } from "@/shared/gpx/parse";
import { topTexts as t } from "@/shared/i18n/fr-point-haut";
import { useParcours } from "./PrepContext";

const AltitudeLevels = dynamic(
  () => import("@/features/meteo-avalanches/meteo/composants/AltitudeLevels").then((module) => module.AltitudeLevels).catch(() => Unloaded),
  { loading: () => <p role="status" className="hint">{t.asking}</p> },
);
const Unloaded = () => <p role="alert" className="notice notice-warn">{t.notLoaded}</p>;

type Read = Extract<LevelsAnswer, { status: "ok" }>;

function segmentsOf(text: string | undefined) {
  if (!text) return null;
  try {
    return parseGpx(text).segments;
  } catch {
    return null;
  }
}

/** La lecture aux altitudes de la trace, lancée avec la prévision du lieu. */
export function useTraceTop(outing: SavedOuting, place: PrepPlace) {
  const { update } = useParcours();
  const text = outing.main?.text;
  const segments = useMemo(() => segmentsOf(text), [text]);
  const plan = useMemo(() => (segments ? traceLevels(segments) : null), [segments]);
  const [step, setStep] = useState<"idle" | "asking" | "busy" | "failed">("idle");
  const [answer, setAnswer] = useState<{ read: Read; key: string } | null>(null);
  const latest = useRef(0);
  const key = `${placeKey(place)}|${text ? trackKey(text) : ""}`;

  const ask = async (day: string) => {
    if (plan?.status !== "ok" || !text) return;
    const request = (latest.current += 1);
    setStep("asking");
    // La veille compte pour la nuit d'une sortie du jour.
    const read = await fetchLevels(plan.levels, { pastDays: 1 });
    if (request !== latest.current) return;
    if (read.status !== "ok") {
      setAnswer(null);
      setStep(read.status);
      return;
    }
    setAnswer({ read, key });
    setStep("idle");
    update((current) => {
      if (current.id !== outing.id) return current;
      const wanted = current.details.date || day;
      const passage = highPassage(current);
      const trip = parseDays(current.details.days) ?? 1;
      const stored = summarizeTop(read.forecast, wanted, departure(current), passage, trip) ? wanted : day;
      // `day` de la copie : le jour de la sortie. Celui que les valeurs décrivent est dans `values`.
      const values = summarizeTop(read.forecast, stored, departure(current), passage, trip);
      if (!values) return current;
      const found = buildPassages(current, read.forecast);
      return withTopRead(current, { askedAt: read.askedAt, place: placeKey(place), track: trackKey(text), day: stored, values, ...(found.status === "ok" && { passages: found.passages }) });
    });
  };

  const sent = plan?.status === "ok"
    ? t.sent([...new Set(plan.levels.map((level) => roundPoint(level)).map(({ lat, lng }) => `${lat}, ${lng}`))].join(" ; "))
    : null;
  return { segments, plan, step, ask, sent, live: answer && answer.key === key ? answer.read : null };
}

export type TraceTop = ReturnType<typeof useTraceTop>;

/** L'écart entre l'altitude où vaut la prévision du lieu et le point haut : dit avant et après la lecture. */
function Gap({ plan, model }: { plan: NonNullable<TraceTop["plan"]>; model: number | null }) {
  if (plan.status !== "ok") {
    return <p className="notice notice-warn">{plan.status === "flat" ? t.flat : t.noElevation}{model !== null && ` ${t.modelOnly(formatWhole(model))}`}</p>;
  }
  const high = plan.levels[plan.levels.length - 1].elevation;
  if (model === null) return <p className="notice notice-warn">{t.gapUnknown(formatWhole(high))}</p>;
  const difference = Math.round(high) - Math.round(model);
  return <p className="notice notice-warn"><strong>{t.gap(formatWhole(model), formatWhole(high), formatWhole(Math.abs(difference)), difference >= 0)}</strong></p>;
}

export function MeteoTop({ outing, place, trace, model, day, liveDay, timezone }: {
  outing: SavedOuting; place: PrepPlace; trace: TraceTop;
  /** L'altitude à laquelle vaut la prévision du lieu, si elle est connue. */
  model: number | null;
  day: string;
  /** Le jour de la prévision du lieu encore en mémoire, pour la vue heure par heure. */
  liveDay: Day | null;
  timezone: string | null;
}) {
  const { now } = useParcours();
  const [hourly, setHourly] = useState(false);
  const { segments, plan, step, ask, live } = trace;
  const passages = useMemo(() => (live && outing.main ? buildPassages(outing, live.forecast) : null), [live, outing]);
  if (!plan) return null;
  const stored = readTop(outing.prep?.top);
  const stale = topStale(outing);
  const start = departure(outing);
  // « Non couvert » se déduit du jour montré : il ne reste pas après un changement de jour.
  const passage = highPassage(outing);
  const view = viewTop({ live: live?.forecast ?? null, day, start, passage, trip: parseDays(outing.details.days) ?? 1, stored: !stale && stored ? stored : null });
  const shown: TopRead | null = view.values && live && outing.main
    ? { askedAt: live.askedAt, place: placeKey(place), track: trackKey(outing.main.text), day, values: view.values }
    : view.stored;

  return (
    <>
      <section className="prep-reading" aria-labelledby="prep-top-title">
        <h2 id="prep-top-title">{t.title}</h2>
        <Gap plan={plan} model={model} />
        {plan.status === "ok" && (
          <>
            <p role="status" className="hint">{step === "asking" ? t.asking : ""}</p>
            {(step === "busy" || step === "failed") && <p role="alert" className="notice notice-warn">{t[step]}</p>}
            {view.uncovered && <p role="alert" className="notice notice-warn">{t.notCovered(shownDays(day, passage).map(longDate).join(", "))}</p>}
            {stale && !shown && <p className="notice notice-warn">{t.stale}</p>}
            {!stale && !shown && step !== "asking" && <p>{t.notRead}</p>}
            {shown && shown.day !== day && <p className="hint">{t.kept(longDate(shown.day))}</p>}
            {shown && isStale(shown.askedAt, now) && <p className="notice notice-warn">{t.old}</p>}
            {shown && <TopValues top={shown} passage={passage} start={start} days={parseDays(outing.details.days)} passages={<PassagesBlock outing={outing} askedAt={shown.askedAt} live={view.values ? passages : null} links />} />}
            {/* La première lecture part avec « Lire la prévision » ; ce bouton ne sert qu'ensuite. */}
            {(stored || step === "busy" || step === "failed") && (
              <>
                <div className="row"><button type="button" className="button" disabled={step === "asking"} onClick={() => void ask(day)}>{t.again}</button></div>
                <p className="hint">{trace.sent}</p>
              </>
            )}
          </>
        )}
      </section>
      {/* Hors du fond teinté : le tableau des étages y perdrait son contraste. */}
      {live && liveDay && timezone && (
        <details className="prep-hourly" onToggle={(event) => event.currentTarget.open && setHourly(true)}>
          <summary>{t.hourly}</summary>
          {hourly && <AltitudeLevels key={live.askedAt} preloaded={live} segments={segments} point={{ lat: place.lat, lng: place.lng }} groundElevation={null} day={liveDay} timezone={timezone} now={now} />}
        </details>
      )}
      {/* Hors de la prévision du lieu : se lit sans elle. La clé retire le résultat d'une autre trace ou d'autres altitudes. */}
      {plan.status === "ok" && <PastDaysFold key={plan.levels.map((level) => `${level.lat},${level.lng},${level.elevation}`).join(";")} levels={plan.levels} className="prep-hourly" heading="h3" />}
    </>
  );
}
