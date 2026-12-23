"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SavedOuting } from "@/domain/outing/saved";
import { TITLE_MAX } from "@/domain/outing/saved";
import { checkStep, uncheckStep } from "@/domain/prepare/draft";
import { basisOf, CHECKABLE, PREP_STEPS, prepHref } from "@/domain/prepare/prep";
import { buildReview, type ReviewLine } from "@/domain/prepare/review";
import { checkedText, dateTitle, prepStates } from "@/domain/prepare/states";
import { fr } from "@/i18n/fr";
import { ForecastCopy } from "./ForecastCopy";
import { Gate } from "./Gate";
import { useParcours, useStepVisit } from "./PrepContext";

const t = fr.prepare.review;
const labelOf = (step: ReviewLine["step"]) => PREP_STEPS.find((item) => item.id === step)!.label;

function Lines({ lines, id }: { lines: ReviewLine[]; id: string | null }) {
  return (
    <ul className="prep-lines">
      {lines.map((line) => (
        <li key={`${line.step}-${line.id}`}>
          <div>
            <p className="prep-line-title">{line.title}</p>
            <p>{line.text}</p>
          </div>
          {line.action && (
            <Link href={`${prepHref(line.step, id)}${line.id === "date" ? "#date" : ""}`} aria-label={`${line.action} : ${line.title} (${labelOf(line.step)})`}>{line.action}</Link>
          )}
        </li>
      ))}
    </ul>
  );
}

function Checks({ outing }: { outing: SavedOuting }) {
  const { update } = useParcours();
  const states = prepStates(outing);
  const rows = CHECKABLE.filter((step) => states[step].state === "renseignee" || states[step].state === "verifiee");
  if (!rows.length) return null;
  return (
    <ul className="prep-checks">
      {rows.map((step) => {
        const at = states[step].state === "verifiee" ? outing.prep!.checked[step]! : null;
        return (
          <li key={step}>
            <label>
              <input type="checkbox" checked={at !== null} onChange={(event) => update((now) => (event.target.checked ? checkStep(now, step, Date.now()) : uncheckStep(now, step)))} />
              <span>{t.checkLabel(labelOf(step))}</span>
            </label>
            <p className="hint">{at === null ? t.notChecked : checkedText(at)}</p>
          </li>
        );
      })}
    </ul>
  );
}

function Remove() {
  const { remove } = useParcours();
  const router = useRouter();
  const [step, setStep] = useState<"idle" | "confirm" | "failed">("idle");
  const confirm = async () => {
    if (await remove()) router.push(prepHref("lieu"));
    else setStep("failed");
  };
  return (
    <div className="prep-remove">
      {step === "idle" ? (
        <button type="button" className="button button-quiet" onClick={() => setStep("confirm")}>{t.remove}</button>
      ) : (
        <>
          <p role="alert">{step === "failed" ? t.removeFailed : t.confirm}</p>
          <div className="row">
            <button type="button" className="button" onClick={() => void confirm()}>{t.confirmYes}</button>
            <button type="button" className="button button-primary" onClick={() => setStep("idle")}>{t.confirmNo}</button>
          </div>
        </>
      )}
    </div>
  );
}

function Body() {
  useStepVisit("relire");
  const { outing, id, update, now } = useParcours();
  const review = outing && buildReview(outing, new Date(now));
  if (!outing || !review || (!outing.prep?.place && !outing.main)) {
    return (
      <div className="stack">
        <p>{t.empty}</p>
        <p><Link className="button" href={prepHref("lieu", id)}>{fr.prepare.choosePlace}</Link></p>
      </div>
    );
  }
  const filled = review.filled.filter((line) => !line.id.startsWith("coche-"));
  return (
    <>
      <div className="prep-sheet-title">
        <div className="field">
          <label>
            <span className="sr-only">{t.name}</span>
            <input type="text" maxLength={TITLE_MAX} value={outing.title} onChange={(event) => update((current) => ({ ...current, title: event.target.value }))} />
          </label>
        </div>
        <p>{[outing.prep?.place?.name, dateTitle(basisOf(outing).when) || fr.prepare.date.modes.none].filter(Boolean).join(" · ")}</p>
      </div>

      <section className="prep-part" aria-labelledby="prep-to-check">
        <h2 id="prep-to-check">{t.toCheck}<span className="prep-count">{review.toCheck.length}</span></h2>
        {review.toCheck.length ? <Lines lines={review.toCheck} id={id} /> : <p>{t.nothingToCheck}</p>}
      </section>
      <section className="prep-part" aria-labelledby="prep-unknown">
        <h2 id="prep-unknown">{t.notAssessed}</h2>
        <Lines lines={review.notAssessed} id={id} />
      </section>
      <section className="prep-part" aria-labelledby="prep-filled">
        <h2 id="prep-filled">{t.filled}</h2>
        <div>
          <Checks outing={outing} />
          {filled.length ? <Lines lines={filled} id={id} /> : <p>{t.nothingFilled}</p>}
        </div>
      </section>
      {review.forecast && <ForecastCopy forecast={review.forecast} />}
      <Remove />
    </>
  );
}

export default function RelireStep() {
  return <Gate><Body /></Gate>;
}
