"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { checkStep, markLater } from "@/features/preparation-sorties/logique/parcours/draft";
import { PREP_STEPS, prepHref, type PrepStepId } from "@/features/preparation-sorties/logique/parcours/prep";
import { canValidate, nextToDo, prepStates, type PrepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { recording } from "@/features/preparation-sorties/logique/sortie/record";
import { fr } from "@/shared/i18n/fr";
import { useParcours } from "./PrepContext";
import { SavedLine } from "./SavedLine";
import { Drop } from "./Drop";
import { Sign, TrailLine, trailPoint } from "./Trail";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { useMedia, WIDE_BAR } from "@/shared/hooks/useMedia";

const t = fr.prepare;
const NEVER = { state: "jamais", word: "", detail: "", reasons: [] as string[] } as const;
const BLANK = Object.fromEntries(PREP_STEPS.map(({ id }) => [id, NEVER])) as unknown as PrepStates;

const stepOf = (pathname: string): PrepStepId => PREP_STEPS.find(({ id }) => pathname.endsWith(`/${id}`))?.id ?? "lieu";

/** La recherche de la page Lieu, là où la personne est attendue quand aucun lieu n'est choisi. */
const focusSearch = () => [...document.querySelectorAll<HTMLInputElement>('.prep input[type="search"]')].find((input) => input.offsetParent)?.focus();

/** « Enregistrer ma préparation » : tout est écrit, puis la sortie est marquée comme enregistrée par la personne. */
function useRecord() {
  const { outing, update, flush } = useParcours();
  const [phase, setPhase] = useState<{ id: string; is: "writing" | "failed" } | null>(null);
  const record = async () => {
    if (!outing) return;
    const before = outing.recordedAt;
    setPhase({ id: outing.id, is: "writing" });
    update((now) => ({ ...now, recordedAt: new Date().toISOString() }));
    if (await flush()) return setPhase(null);
    // Rien n'est annoncé comme gardé : la marque est retirée.
    update((now) => ({ ...now, recordedAt: before }));
    setPhase({ id: outing.id, is: "failed" });
  };
  return { phase: phase?.id === outing?.id ? phase?.is : undefined, record };
}

function Actions({ step, states }: { step: PrepStepId; states: PrepStates }) {
  const router = useRouter();
  const { outing, id, status, failed, update, flush, weather } = useParcours();
  const wide = useMedia(WIDE_BAR);
  const [asked, setAsked] = useState<PrepStepId | null>(null);
  const { phase, record } = useRecord();
  const mine = useRef<HTMLAnchorElement>(null);
  const pressed = useRef(false);
  const index = PREP_STEPS.findIndex((item) => item.id === step);
  const previous = PREP_STEPS[index - 1];
  const next = PREP_STEPS[index + 1];
  const done = step === "relire" && outing?.status === "faite";
  const toRecord = outing && step === "relire" && !done ? recording(outing) : null;
  // Pendant l'écriture, ou quand la dernière a échoué, rien ne dit « enregistrée ».
  const recorded = toRecord === "a-jour" && phase !== "writing" && !failed;
  // Le bouton activé disparaît : le clavier passe au lien qui le remplace, sauf s'il est déjà ailleurs.
  useEffect(() => {
    if (!recorded || !pressed.current) return;
    pressed.current = false;
    if (document.activeElement === document.body) mine.current?.focus();
  }, [recorded]);
  if (status === "loading" || status === "missing" || status === "error") return null;

  const go = async (to: PrepStepId) => {
    await flush();
    router.push(prepHref(to, id));
  };
  const validating = !!outing && !!next && canValidate(outing, step);
  const proceed = () => {
    if (step === "lieu" && !outing) {
      setAsked(step);
      focusSearch();
      return;
    }
    if (validating) update((now) => checkStep(now, step, Date.now()));
    void go(next.id);
  };
  const later = () => {
    update((now) => markLater(now, step));
    void go(next.id);
  };
  const resume = outing && step === "relire" && !done ? nextToDo(states) : null;
  // Une seule action principale par page : sur Lieu et Météo, elle attend que la page ait fait son travail.
  const quiet = (step === "lieu" && !outing) || (step === "meteo" && !outing?.prep?.weather.read && weather.step !== "asking");

  return (
    <div className="prep-actions">
      <div className="prep-buttons">
        {previous && <Link className="button button-quiet" data-yields={toRecord ? "" : undefined} href={prepHref(previous.id, id)}>{t.nav.back}</Link>}
        {next && <button type="button" className={quiet ? "button" : "button button-primary"} data-tone="valide" onClick={proceed}>{validating ? t.nav.validate : t.nav.next}</button>}
        {next && <button type="button" className="button button-quiet" data-tone="moyen" onClick={later}>{t.nav.later}</button>}
        {toRecord && !recorded && (
          <button type="button" className="button button-primary" data-tone="valide" aria-disabled={phase === "writing"} onClick={() => { if (phase === "writing") return; pressed.current = true; void record(); }}>
            {toRecord === "modifiee" || (toRecord === "a-jour" && failed) ? t.record.update : t.record.save}
          </button>
        )}
        {resume && <Link className="button button-quiet" data-tone="valide" href={prepHref(resume, id)}>{t.nav.resume(PREP_STEPS.find((item) => item.id === resume)!.label)}</Link>}
        {(done || recorded) && <Link ref={mine} className="button button-primary" href="/fr/sorties" prefetch={false}>{t.review.mine}</Link>}
      </div>
      {toRecord && <p role="status" className={recorded ? "prep-saved" : "sr-only"}>{recorded ? t.record.done : ""}</p>}
      {toRecord && phase === "failed" && <p role="alert" className="field-error">{t.record.failed}</p>}
      {asked === step && !outing && <p role="alert" className="field-error">{t.needPlace}</p>}
      {!wide && !recorded && phase !== "failed" && <SavedLine />}
    </div>
  );
}

/** Le tracé du parcours : où l'on est, et l'état de chaque étape. Il ne dit rien de la sécurité de la sortie. */
export function PrepBar() {
  const step = stepOf(usePathname());
  const { outing, id } = useParcours();
  // Le navigateur peut reprendre cette barre après la lecture de l'adresse : le serveur, lui, n'écrit jamais les boutons.
  const hydrated = useHydrated();
  const states = outing ? prepStates(outing) : BLANK;
  const index = PREP_STEPS.findIndex((item) => item.id === step);
  const sheet = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  // La feuille n'est écrite qu'ouverte : ses textes ne doublent pas ceux de la page.
  const [open, setOpen] = useState(false);
  const show = () => {
    setOpen(true);
    sheet.current?.showModal();
  };
  const close = () => sheet.current?.close();

  return (
    <>
      <nav className="prep-bar" aria-label={t.nav.label}>
        <ol className="prep-trail">
          <li className="prep-trail-art" aria-hidden="true">
            <TrailLine />
            <Drop index={index} />
          </li>
          {PREP_STEPS.map((item, i) => {
            const { state, word } = states[item.id];
            return (
              <li key={item.id}>
                <Link href={prepHref(item.id, id)} aria-current={item.id === step ? "step" : undefined} data-state={state}>
                  <span className="prep-point" style={{ top: trailPoint(i).top }}><Sign state={state} /></span>
                  <span className="prep-label">{item.label}</span>
                  {word ? <span className="prep-word">{word}</span> : item.id !== "relire" && <span className="sr-only">, {t.nav.never}</span>}
                </Link>
              </li>
            );
          })}
        </ol>
        <div className="prep-compact">
          <p>{t.nav.position(index + 1, PREP_STEPS.length, PREP_STEPS[index].label)}</p>
          <button ref={opener} type="button" className="button button-quiet button-petit" aria-haspopup="dialog" onClick={show}>{t.nav.all}</button>
          <div className="prep-mini" aria-hidden="true">
            <TrailLine />
            <Drop index={index} />
            {PREP_STEPS.map((item, i) => <span key={item.id} className="prep-point" data-current={item.id === step || undefined} style={trailPoint(i)}><Sign state={states[item.id].state} /></span>)}
          </div>
        </div>
        <dialog ref={sheet} className="prep-sheet" aria-labelledby="prep-sheet-title" onClose={() => { setOpen(false); opener.current?.focus(); }}>
          {open && <><div className="prep-sheet-head">
            <h2 id="prep-sheet-title">{t.nav.all}</h2>
            <button type="button" className="button button-quiet" onClick={close}>{t.nav.close}</button>
          </div>
          <ol>
            {PREP_STEPS.map((item) => {
              const { state, word, detail } = states[item.id];
              return (
                <li key={item.id}>
                  <Link href={prepHref(item.id, id)} aria-current={item.id === step ? "step" : undefined} data-state={state} onClick={close}>
                    <Sign state={state} />
                    <span>
                      <strong>{item.label}</strong> <span className="prep-word">{[item.id === step ? t.nav.here : "", word || (item.id !== step && item.id !== "relire" ? t.nav.never : "")].filter(Boolean).join(" · ")}</span>
                      {detail && <span className="prep-detail">{detail}</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol></>}
        </dialog>
      </nav>
      {hydrated && <Actions step={step} states={states} />}
    </>
  );
}
