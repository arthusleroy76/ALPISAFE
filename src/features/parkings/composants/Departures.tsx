"use client";

/** Départs suisses d'un arrêt. Chargé à l'appui sur « Départs du jour » ; rien ne part avant « Demander les départs ». */
import { useRef, useState } from "react";
import { createDepartures, type Departures as Answer } from "@/features/parkings/donnees/departures";
import { departureDay, isDay, serviceToday, type Passage } from "@/features/parkings/logique/departures";
import type { Stop } from "@/features/parkings/logique/stops";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { useNow } from "@/shared/hooks/useNow";
import { frDepartures as t } from "@/shared/i18n/fr-departs";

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
      {answer.cut.map(({ station, time, nextNight }) => <p key={station} className="notice">{t.cut(station, time, nextNight)}</p>)}
      {answer.passages.length === 0 ? <p role="status">{t.empty}</p> : (
        <ul className="departure-list" aria-label={t.list}>
          {answer.passages.map((passage) => (
            <Row key={`${passage.at}-${passage.line}-${passage.to}-${passage.arrival}`} passage={passage} showStation={answer.stations.length > 1} />
          ))}
        </ul>
      )}
      <p className="hint">{t.planned}</p>
      <p className="hint">{t.booking}</p>
      <p className="hint">{t.source(formatMoment(answer.askedAt / 1000, "Europe/Zurich"))}</p>
    </>
  );
}

/** Sans nom, le lien mène à l'accueil des horaires et le dit. */
function Elsewhere({ name }: { name: string | null | undefined }) {
  return (
    <p className="stop-links">
      <a href={`https://search.ch/fahrplan/${encodeURIComponent(name ?? "")}`} target="_blank" rel="noopener noreferrer">{name ? t.elsewhere : t.elsewhereHome}</a>
    </p>
  );
}

export default function Departures({ stop, outingDate }: { stop: Stop; outingDate: string }) {
  const today = serviceToday(useNow());
  /** `null` tant que la personne n'a pas changé le jour : il suit alors la date de la sortie. */
  const [chosen, setChosen] = useState<string | null>(null);
  const day = chosen ?? departureDay(outingDate, today);
  const valid = isDay(day) && day >= today;
  /** Une réponse ne s'affiche que pour l'arrêt et le jour qu'elle a demandés. */
  const wanted = `${stop.type}-${stop.id}|${day}`;
  const [kept, setKept] = useState<{ for: string; answer: Answer | null } | null>(null);
  const latest = useRef(0);
  const current = kept?.for === wanted ? kept : null;
  const asking = current !== null && current.answer === null;
  const answer = current?.answer;
  const ask = async () => {
    if (asking || !valid) return;
    const request = (latest.current += 1);
    setKept({ for: wanted, answer: null });
    const found = await find(stop, day, serviceToday(Date.now()));
    if (request === latest.current) setKept({ for: wanted, answer: found });
  };
  return (
    <div className="stack">
      <p className="hint">{t.sent}</p>
      <div className="field">
        <label>{t.day}<input type="date" min={today} value={day} aria-invalid={!valid} onChange={(event) => setChosen(event.target.value)} /></label>
      </div>
      {!valid && <p role="alert" className="field-error">{t.badDay(longDay(today))}</p>}
      <p className="hint">{t.window}</p>
      <div className="row">
        {/* `aria-disabled` et non `disabled` : le bouton garde le focus pendant la demande. */}
        <button type="button" className="button" data-tone={answer?.status === "failed" ? "moyen" : undefined} aria-disabled={asking || !valid} onClick={() => void ask()}>
          {answer?.status === "failed" ? t.retry : t.ask}
        </button>
      </div>
      {asking && <p role="status" className="hint">{t.asking}</p>}
      {answer && (
        <>
          <p role="status">{t.heading(longDay(day))}</p>
          {answer.status === "failed" && (
            <>
              <p role="alert" className="notice">{t.failed}</p>
              <Elsewhere name={answer.stations?.[0] ?? stop.name} />
            </>
          )}
          {answer.status === "unmatched" && <p role="status" className="notice">{t.unmatched}</p>}
          {answer.status === "too-far" && <p role="status" className="notice">{t.tooFar}</p>}
          {answer.status === "ok" && <Result answer={answer} />}
        </>
      )}
    </div>
  );
}
