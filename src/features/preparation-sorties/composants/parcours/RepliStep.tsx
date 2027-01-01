"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { flushSync } from "react-dom";
import { withContent, withOutcome } from "@/features/preparation-sorties/logique/parcours/draft";
import { isDay, NOTE_MAX } from "@/features/preparation-sorties/logique/parcours/prep";
import type { Outcome as Decision } from "@/features/preparation-sorties/logique/sortie/status";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { frPrepareEtapes } from "@/shared/i18n/fr-prepare-etapes";
import { frNuits } from "@/shared/i18n/fr-etapes-jour";
import { frHoraire } from "@/shared/i18n/fr-horaire";
import { Gate, NeedPlace } from "./Gate";
import { MiniMap } from "./MiniMap";
import { useParcours, useStepVisit } from "./PrepContext";
import { focusShown, Reasons } from "./Reasons";
import "./repli.css";

const t = frPrepareEtapes.repli;

// L'horaire et ses calculs ne pèsent pas sur la première page du parcours.
const HoraireBlock = dynamic(
  () => import("./HoraireBlock").catch(() => Unloaded),
  { loading: () => <p role="status" className="hint">{frHoraire.loading}</p> },
);
const Unloaded = () => <p role="alert" className="notice notice-warn">{frHoraire.notLoaded}</p>;

/** Reporter et annuler, à la même hauteur que le reste. Aucune autre sortie n'est proposée ensuite. */
function Outcome({ closed }: { closed: boolean }) {
  const { update, now } = useParcours();
  const [asking, setAsking] = useState(false);
  const [date, setDate] = useState("");
  const close = () => {
    setAsking(false);
    setDate("");
  };
  /** Le bandeau, quand il y en a un, précède le bouton dans la page. */
  const leave = (change?: Decision) => {
    flushSync(() => {
      if (change) update((outing) => withOutcome(outing, change, date));
      close();
    });
    focusShown(".prep-status, [data-focus=postpone]");
  };
  if (closed) return null;
  return (
    <div className="prep-outcome">
      {asking ? (
        <div className="prep-postpone">
          <div className="field prep-short"><label>{t.newDate}<input autoFocus type="date" min={localDay(new Date(now))} value={date} onChange={(event) => setDate(event.target.value)} /></label></div>
          <button type="button" className="button" data-tone="moyen" disabled={!isDay(date) || date < localDay(new Date(now))} onClick={() => leave("new-date")}>{t.postponeTo}</button>
          <button type="button" className="button" data-tone="moyen" onClick={() => leave("no-date")}>{t.noDate}</button>
          <button type="button" className="button button-quiet button-petit" data-tone="danger" onClick={() => leave()}>{t.drop}</button>
        </div>
      ) : (
        <>
          <button type="button" className="button" data-tone="moyen" data-focus="postpone" onClick={() => setAsking(true)}>{t.postpone}</button>
          <button type="button" className="button" data-tone="danger" onClick={() => leave("cancel")}>{t.cancel}</button>
        </>
      )}
    </div>
  );
}

function Body() {
  useStepVisit("repli");
  const { outing, update, now } = useParcours();
  if (!outing?.prep?.place) return <NeedPlace />;
  const { triggers } = outing.prep;
  const { note, limit } = outing.planB;
  const several = (parseDays(outing.details.days) ?? 1) > 1;
  const open = buildReview(outing, new Date(now), false).toCheck.filter((line) => line.step !== "repli");
  return (
    <>
      <Reasons step="repli" />
      <div className="prep-spread">
        <section className="prep-leaf" aria-labelledby="prep-if">
          <h2 id="prep-if">{t.if}</h2>
          <textarea aria-label={t.ifField} placeholder={t.ifField} rows={5} maxLength={NOTE_MAX} value={triggers} onChange={(event) => update((current) => withContent(current, "repli", { prep: { triggers: event.target.value } }))} />
          {open.length > 0 && (
            <div className="prep-open">
              <h3>{t.open}</h3>
              <ul>{open.map((line) => <li key={`${line.step}-${line.id}`}>{line.text}</li>)}</ul>
            </div>
          )}
        </section>
        <div className="prep-limit">
          <label>
            {t.limit}
            <input id="prep-limit-time" type="time" aria-describedby={several ? "prep-limit-days" : undefined} value={limit} onChange={(event) => update((current) => withContent(current, "repli", { planB: { limit: event.target.value } }))} />
          </label>
          {several && <p id="prep-limit-days" className="hint">{frNuits.limitNotCompared}</p>}
        </div>
        <section className="prep-leaf" aria-labelledby="prep-then">
          <h2 id="prep-then">{t.then}</h2>
          <textarea aria-label={t.thenField} placeholder={t.thenField} rows={5} maxLength={NOTE_MAX} value={note} onChange={(event) => update((current) => withContent(current, "repli", { planB: { note: event.target.value } }))} />
        </section>
      </div>
      {!triggers.trim() && !note.trim() && <p className="prep-nothing">{t.empty}</p>}
      <Outcome closed={outing.status === "annulee" || outing.status === "faite"} />
      <HoraireBlock />
      <MiniMap step="repli" />
    </>
  );
}

export default function RepliStep() {
  return <Gate><Body /></Gate>;
}
