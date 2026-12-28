"use client";

/** Départs suisses d'un arrêt. Chargé à l'appui sur « Départs du jour » ; rien ne part avant « Demander les départs ». */
import { useState } from "react";
import { createDepartures, type Departures as Answer } from "@/features/parkings/donnees/departures";
import { departureDay, swissToday, type Passage } from "@/features/parkings/logique/departures";
import type { Stop } from "@/features/parkings/logique/stops";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { frDepartures as t } from "@/shared/i18n/fr-departs";
import "./departures.css";

/** Une seule instance : les réponses restent en mémoire quand le bloc est refermé. */
const find = createDepartures();

const longDay = (day: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(Date.parse(day));

function Row({ passage, showStation }: { passage: Passage; showStation: boolean }) {
  const details = [
    passage.line,
    passage.arrival ? t.arrival : t.to(passage.to),
    showStation && passage.station,
    passage.delayMin !== null && t.delay(passage.delayMin),
  ].filter(Boolean);
  return (
    <li>
      <strong>{t.time(passage.time, passage.nextNight)}</strong> · {details.join(" · ")}
      {passage.cancelled && <> · <strong>{t.cancelled}</strong></>}
    </li>
  );
}

function Result({ answer }: { answer: Extract<Answer, { status: "ok" }> }) {
  return (
    <>
      <p className="hint">{t.stations(answer.stations)}</p>
      {answer.passages.length === 0 ? <p role="status">{t.empty}</p> : (
        <>
          <p role="status">{t.heading(longDay(answer.day))}</p>
          {answer.cut && <p className="notice">{t.cut}</p>}
          <ul className="departure-list" aria-label={t.list}>
            {answer.passages.map((passage) => (
              <Row key={`${passage.at}-${passage.line}-${passage.to}-${passage.arrival}`} passage={passage} showStation={answer.stations.length > 1} />
            ))}
          </ul>
        </>
      )}
      <p className="hint">{t.planned}</p>
      <p className="hint">{t.booking}</p>
      <p className="hint">{t.source(formatMoment(answer.askedAt / 1000, Intl.DateTimeFormat().resolvedOptions().timeZone))}</p>
    </>
  );
}

export default function Departures({ stop, outingDate }: { stop: Stop; outingDate: string }) {
  const [today] = useState(() => swissToday(Date.now()));
  const [day, setDay] = useState(() => departureDay(outingDate, today));
  const [shown, setShown] = useState<Answer | { status: "idle" | "asking" }>({ status: "idle" });
  const ask = async () => {
    setShown({ status: "asking" });
    setShown(await find(stop, day, today));
  };
  return (
    <div className="stack">
      <p className="hint">{t.sent}</p>
      <div className="row">
        <label className="departure-day">{t.day} <input type="date" min={today} value={day} onChange={(event) => { setDay(event.target.value); setShown({ status: "idle" }); }} /></label>
        <button type="button" className="button" disabled={shown.status === "asking"} onClick={() => void ask()}>
          {shown.status === "failed" ? t.retry : t.ask}
        </button>
      </div>
      {shown.status === "asking" && <p role="status" className="hint">{t.asking}</p>}
      {shown.status === "failed" && (
        <>
          <p role="alert" className="notice">{t.failed}</p>
          <p className="stop-links"><a href={`https://search.ch/fahrplan/${encodeURIComponent(stop.name ?? "")}`} target="_blank" rel="noopener noreferrer">{t.elsewhere}</a></p>
        </>
      )}
      {shown.status === "unmatched" && <p role="status" className="notice">{t.unmatched}</p>}
      {shown.status === "too-far" && <p role="status" className="notice">{t.tooFar}</p>}
      {shown.status === "ok" && <Result answer={shown} />}
    </div>
  );
}
