import Link from "next/link";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useNow } from "@/shared/hooks/useNow";
import { KeptHutCredit, KeptHutList } from "@/features/preparation-sorties/composants/atelier/HutsSection";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { TITLE_MAX } from "@/features/preparation-sorties/logique/sortie/saved";
import { basisOf, CHECKABLE, PREP_STEPS, prepHref, type PrepStepId } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview, type Review, type ReviewLine } from "@/features/preparation-sorties/logique/parcours/review";
import { checkedText, dateTitle, prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { fr } from "@/shared/i18n/fr";
import { ForecastCopy } from "./ForecastCopy";
import { ReviewBulletins } from "./ReviewBulletins";

const t = fr.prepare.review;
const labelOf = (step: ReviewLine["step"]) => PREP_STEPS.find((item) => item.id === step)!.label;

/** Ce que la page en ligne permet en plus. Absent : la feuille se lit seulement, sans réseau. */
export type ReviewEdit = {
  id: string | null;
  rename: (title: string) => void;
  check: (step: PrepStepId, done: boolean) => void;
};

function Lines({ lines, edit }: { lines: ReviewLine[]; edit?: ReviewEdit }) {
  return (
    <ul className="prep-lines">
      {lines.map((line) => (
        <li key={`${line.step}-${line.id}`}>
          <div>
            <p className="prep-line-title">{line.title}</p>
            <p className="prep-line-text">{line.text}</p>
            {line.detail && <p className="hint">{line.detail}</p>}
          </div>
          {edit && line.action && (
            <Link href={`${prepHref(line.step, edit.id)}${line.id === "date" ? "#date" : ""}`} aria-label={`${line.action} : ${line.title} (${labelOf(line.step)})`}>{line.action}</Link>
          )}
        </li>
      ))}
    </ul>
  );
}

function Checks({ outing, edit }: { outing: SavedOuting; edit: ReviewEdit }) {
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
              <input type="checkbox" checked={at !== null} onChange={(event) => edit.check(step, event.target.checked)} />
              <span>{t.checkLabel(labelOf(step))}</span>
            </label>
            <p className="hint">{at === null ? t.notChecked : checkedText(at)}</p>
          </li>
        );
      })}
    </ul>
  );
}

const printedDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" });

/** L'heure de la feuille : relue chaque minute, et au moment d'imprimer, pour qu'un bulletin expiré ne parte pas sur papier. */
function useSheetTime() {
  const now = useNow();
  const [printed, setPrinted] = useState(0);
  useEffect(() => {
    const stamp = () => flushSync(() => setPrinted(Date.now()));
    addEventListener("beforeprint", stamp);
    return () => removeEventListener("beforeprint", stamp);
  }, []);
  return Math.max(now, printed);
}

/** La feuille « Relire », la même en ligne et sans réseau. Aucune dépendance au parcours. */
export function ReviewSheet({ outing, review, edit }: { outing: SavedOuting; review: Review; edit?: ReviewEdit }) {
  const done = outing.status === "faite";
  // Sans cases (lecture seule, sortie faite), leur date reste dans « Renseigné ».
  const checks = !!edit && !done;
  const filled = checks ? review.filled.filter((line) => !line.id.startsWith("coche-")) : review.filled;
  const when = basisOf(outing).when || (done && outing.done?.on) || "";
  const at = useSheetTime();
  return (
    <>
      <div className="prep-sheet-title">
        {edit ? <div className="field">
          <label>
            <span className="sr-only">{t.name}</span>
            <input type="text" maxLength={TITLE_MAX} value={outing.title} onChange={(event) => edit.rename(event.target.value)} />
          </label>
        </div> : <p className="prep-sheet-name">{outing.title}</p>}
        <p>{[outing.prep?.place?.name, dateTitle(when) || fr.prepare.date.modes.none].filter(Boolean).join(" · ")}</p>
        <p className="prep-printed">{t.printedOn(printedDate.format(at).replace(":", "\u00a0h\u00a0").replace(/^1 /, "1er "))}</p>
      </div>
      <div className="prep-print">
        <button type="button" className="button" onClick={() => window.print()}>{t.print}</button>
        <p className="hint">{t.printNotes}</p>
      </div>

      {!done && (
        <section className="prep-part" aria-labelledby="prep-to-check">
          <h2 id="prep-to-check">{t.toCheck}<span className="prep-count">{review.toCheck.length}</span></h2>
          {review.toCheck.length ? <Lines lines={review.toCheck} edit={edit} /> : <p>{t.nothingToCheck}</p>}
        </section>
      )}
      <section className="prep-part" aria-labelledby="prep-unknown">
        <h2 id="prep-unknown">{t.notAssessed}</h2>
        <Lines lines={review.notAssessed} edit={edit} />
      </section>
      <ReviewBulletins bulletins={review.bulletins} date={outing.details.date} now={at} done={done} />
      <section className="prep-part" aria-labelledby="prep-notes">
        <h2 id="prep-notes">{t.notesTitle}</h2>
        {review.notes.length ? <Lines lines={review.notes} edit={edit} /> : <p>{t.noNotes}</p>}
      </section>
      {outing.huts.length > 0 && (
        <section className="prep-part" aria-labelledby="prep-kept-huts">
          <h2 id="prep-kept-huts">{fr.refuges.keptTitle}</h2>
          <div>
            <KeptHutList huts={outing.huts} classes={{ list: "prep-list prep-keptlist", link: "prep-fiche" }} />
            <KeptHutCredit />
            {edit && <p className="prep-links prep-huts-edit"><Link href={prepHref("organisation", edit.id)}>{t.editHuts}</Link></p>}
          </div>
        </section>
      )}
      <section className="prep-part" aria-labelledby="prep-filled">
        <h2 id="prep-filled">{t.filled}</h2>
        <div>
          {checks && <Checks outing={outing} edit={edit} />}
          {filled.length ? <Lines lines={filled} edit={edit} /> : <p>{t.nothingFilled}</p>}
        </div>
      </section>
      {review.forecast && <ForecastCopy forecast={review.forecast} />}
    </>
  );
}

/** `null` : rien à relire, la sortie n'a ni lieu ni trace. */
export const reviewOf = (outing: SavedOuting, now: Date): Review | null =>
  outing.prep?.place || outing.main ? buildReview(outing, now) : null;
