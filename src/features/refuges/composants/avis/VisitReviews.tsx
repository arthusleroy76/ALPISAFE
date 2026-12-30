"use client";

import { lazy, Suspense, useId, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import {
  ACCESS_MAX, average, COMMENT_MAX, draftErrors, EMPTY_DRAFT, FIRST_DAY, ofHut, parseReviews, RATINGS, removeReview, reviewsFull, REVIEWS_KEY, saveReview, SEEN_STATES,
  type Review, type ReviewDraft, type SeenState,
} from "@/features/refuges/logique/avis";
import { providers } from "@/shared/providers";
import { Segmented } from "@/ui/composants/Segmented";
import { useTexts } from "../catalogue/texts";
import { useKept } from "./useKept";

// Interrupteur éteint, le paquet des avis partagés n'est pas demandé.
const SharedReviews = providers.reviews.enabled ? lazy(() => import("./SharedReviews")) : null;

/** La note en étoiles : le chiffre, écrit à côté, la dit aussi. */
const Stars = ({ rating }: { rating: number }) => <span className="visit-stars" aria-hidden="true">{"★".repeat(rating)}{"☆".repeat(RATINGS.length - rating)}</span>;

/** Note, date, état constaté et textes d'une visite : écrit au passé, avec sa date. */
export function VisitFacts({ visit, today }: { visit: ReviewDraft; today: string }) {
  const { visitTexts: t } = useTexts();
  return (
    <>
      {visit.rating !== null && <p><Stars rating={visit.rating} /> <strong>{t.rating(visit.rating)}</strong></p>}
      <p className="hint">{t.visit(visit.visitedOn, today)}</p>
      {visit.state && <p>{t.seen(visit.state, visit.visitedOn)}</p>}
      {visit.access && <p>{t.accessSeen(visit.access)}</p>}
      {visit.comment && <p className="visit-comment">{visit.comment}</p>}
    </>
  );
}

function VisitForm({ initial, today, onSave, onCancel }: { initial: ReviewDraft; today: string; onSave: (draft: ReviewDraft) => void; onCancel: () => void }) {
  const { visitTexts: t } = useTexts();
  const [draft, setDraft] = useState(initial);
  const [checked, setChecked] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const id = useId();
  const errors = checked ? draftErrors(draft, today) : [];
  const dateError = errors.find((error) => error !== "rating");
  const set = (patch: Partial<ReviewDraft>) => setDraft({ ...draft, ...patch });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = draftErrors(draft, today);
    if (!found.length) return onSave({ ...draft, access: draft.access.trim(), comment: draft.comment.trim() });
    flushSync(() => setChecked(true));
    form.current?.querySelector<HTMLInputElement>(found.includes("rating") ? "input[type=radio]" : "input[type=date]")?.focus();
  };
  return (
    <form ref={form} className="visit-form" onSubmit={submit} noValidate>
      <p className="visit-label" aria-hidden="true">{t.ratingLabel}</p>
      <Segmented legend={t.ratingLabel} value={draft.rating === null ? "" : String(draft.rating)} options={RATINGS.map((n) => ({ value: String(n), label: <>{n}<span aria-hidden="true"> ★</span></> }))} onChange={(value) => set({ rating: Number(value) })} />
      {errors.includes("rating") && <p className="field-error" role="alert">{t.errors.rating}</p>}
      <div className="field">
        <label>{t.dateLabel}<input type="date" required min={FIRST_DAY} max={today} value={draft.visitedOn} aria-invalid={dateError ? true : undefined} aria-describedby={dateError ? `${id}-date` : undefined} onChange={(event) => set({ visitedOn: event.target.value })} /></label>
        {dateError && <p id={`${id}-date`} className="field-error" role="alert">{t.errors[dateError]}</p>}
      </div>
      <div className="field">
        <label>{t.stateLabel}
          <select value={draft.state ?? ""} onChange={(event) => set({ state: (event.target.value || null) as SeenState | null })}>
            <option value="">{t.states.none}</option>
            {SEEN_STATES.map((state) => <option key={state} value={state}>{t.states[state]}</option>)}
          </select>
        </label>
      </div>
      <div className="field"><label>{t.accessLabel}<input type="text" maxLength={ACCESS_MAX} value={draft.access} onChange={(event) => set({ access: event.target.value })} /></label></div>
      <div className="field"><label>{t.commentLabel}<textarea rows={3} maxLength={COMMENT_MAX} value={draft.comment} onChange={(event) => set({ comment: event.target.value })} /></label></div>
      <div className="visit-actions">
        <button type="submit" className="button button-petit" data-tone="valide">{t.save}</button>
        <button type="button" className="button button-quiet button-petit" onClick={onCancel}>{t.cancel}</button>
      </div>
    </form>
  );
}

/**
 * Les retours de visite, à part des blocs de sources. Rien d'ici ne change un état du refuge, sur la fiche, la carte
 * ou les filtres.
 */
export function VisitReviews({ hut, ids, today }: { hut: string; ids: string[]; today: string }) {
  const { visitTexts: t, favoriteTexts } = useTexts();
  const [all, keep, failed] = useKept(REVIEWS_KEY, parseReviews);
  /** `"new"` : un avis en cours d'écriture ; sinon l'identifiant de celui qu'on modifie. */
  const [opened, setEditing] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  // Fixé à l'ouverture du formulaire : une écriture refusée puis relancée ne crée pas un second avis.
  const [newId, setNewId] = useState("");
  const [said, setSaid] = useState("");
  const status = useRef<HTMLParagraphElement>(null);
  const box = useRef<HTMLElement>(null);
  const mine = ofHut(all, ids);
  const mean = average(mine);
  // L'avis en cours de modification a pu être supprimé dans un autre onglet.
  const editing = opened === "new" || mine.some((review) => review.id === opened) ? opened : null;

  /** `done` : l'avis enregistré ou supprimé ; seul son formulaire se ferme. */
  const settle = (next: Review[], done: string, message: string) => {
    flushSync(() => {
      const written = keep(next);
      // Écriture refusée : le formulaire reste ouvert, avec ce qui a été tapé.
      if (written) setEditing((current) => (current === done ? null : current));
      setConfirming(null);
      setSaid(written ? message : "");
    });
    status.current?.focus();
  };
  const open = (id: string) => {
    flushSync(() => {
      if (id === "new") setNewId(Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
      setEditing(id);
      setConfirming(null);
      setSaid("");
    });
    box.current?.querySelector<HTMLInputElement>(".visit-form input[type=radio]:checked, .visit-form input[type=radio]")?.focus();
  };
  /** Le formulaire fermé ou la question écartée, le clavier revient au bouton d'où il venait. */
  const back = (selector: string, close: () => void) => {
    flushSync(close);
    box.current?.querySelector<HTMLButtonElement>(selector)?.focus();
  };
  const form = (review: Review | null) => (
    <VisitForm
      initial={review ?? EMPTY_DRAFT} today={today}
      onCancel={() => back(review ? `[data-edit="${review.id}"]` : "[data-add]", () => setEditing(null))}
      onSave={(draft) => {
        const id = review?.id ?? newId;
        if (reviewsFull(all) && !all.some((kept) => kept.id === id)) return setSaid(t.full);
        settle(saveReview(all, { ...draft, rating: draft.rating!, id, hut: review?.hut ?? hut }), review?.id ?? "new", t.saved);
      }}
    />
  );

  return (
    <section ref={box} className="sheet-visits">
      <h3>{t.title}</h3>
      <p>{t.limit}</p>
      <p className="hint">{t.local}</p>
      <p>{mean === null ? t.none : t.summary(mean, mine.length)}</p>
      <p ref={status} role="status" tabIndex={-1} className={said ? "hint" : "sr-only"}>{said}</p>
      {failed && <p role="alert" className="notice notice-warn">{favoriteTexts.notKept}</p>}
      {mine.length > 0 && (
        <ul>
          {mine.map((review) => (
            <li key={review.id}>
              {editing === review.id ? form(review) : (
                <>
                  <VisitFacts visit={review} today={today} />
                  {confirming === review.id ? (
                    <div role="group" aria-label={t.confirmRemove(review.visitedOn)} className="visit-actions">
                      <p>{t.confirmRemove(review.visitedOn)}</p>
                      <button type="button" className="button button-petit" data-tone="danger" onClick={() => settle(removeReview(all, review.id), review.id, t.removed)}>{t.confirm}</button>
                      <button type="button" className="button button-quiet button-petit" data-keep onClick={() => back(`[data-remove="${review.id}"]`, () => setConfirming(null))}>{t.cancel}</button>
                    </div>
                  ) : (
                    <div className="visit-actions">
                      {/* Un seul formulaire à la fois : en ouvrir un autre effacerait ce qui est tapé. */}
                      {editing === null && <button type="button" className="button button-quiet button-petit" data-edit={review.id} aria-label={t.editNamed(review.visitedOn)} onClick={() => open(review.id)}>{t.edit}</button>}
                      <button
                        type="button" className="button button-quiet button-petit" data-tone="danger" data-remove={review.id} aria-label={t.removeNamed(review.visitedOn)}
                        onClick={() => {
                          flushSync(() => setConfirming(review.id));
                          box.current?.querySelector<HTMLButtonElement>("[data-keep]")?.focus();
                        }}
                      >{t.remove}</button>
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing === "new" && form(null)}
      {editing === null && <button type="button" className="button button-petit" data-add onClick={() => open("new")}>{t.add}</button>}
      {SharedReviews && <Suspense><SharedReviews ids={ids} mine={mine} today={today} /></Suspense>}
    </section>
  );
}
