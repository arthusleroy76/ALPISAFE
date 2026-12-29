"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ObservationCard } from "./ObservationCard";
import { ScreenFindings } from "./ScreenFindings";
import { ScreenPhotos } from "./ScreenPhotos";
import { ScreenWhen } from "./ScreenWhen";
import { ScreenWhere } from "./ScreenWhere";
import { errorId } from "./errors";
import { clearDraft, keepObservation, saveDraft, SCREENS, type Draft } from "@/features/communaute/donnees/carnet";
import { roundAltitude, roundSpot, toObservation, validate, warnings, type Missing, type ObservationInput, type Spot } from "@/features/communaute/logique/observation";
import { observationTexts as t } from "@/shared/i18n/fr-observations";

/** Les manques que chaque écran sait corriger. */
const ASKED: Missing[][] = [["time", "future", "mode"], ["point", "altitude", "aspect"], ["findings"], []];

const newId = () => globalThis.crypto?.randomUUID?.() ?? `observation-${Date.now()}-${Math.round(Math.random() * 1e9)}`;

export function ObservationForm({ initial, arrived, resumed, onDraft, onSaved, onClose }: {
  initial: Draft;
  /** Point apporté par le lien d'entrée. */
  arrived: Spot | null;
  /** Brouillon déjà commencé : il est réécrit dès le montage, et un refus est de nouveau dit. */
  resumed: boolean;
  /** La saisie en cours, en avance sur ce qui est écrit. */
  onDraft: (draft: Draft) => void;
  onSaved: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [missing, setMissing] = useState<Missing[]>([]);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [refusals, setRefusals] = useState(0);
  const [unsaved, setUnsaved] = useState(false);
  const [shrinking, setShrinking] = useState(false);
  const touched = useRef(resumed);
  /** Gardée ou abandonnée : plus rien ne doit réécrire le brouillon. */
  const finished = useRef(false);
  const fields = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { input, screen, reliefM } = draft;

  const update = (change: (draft: Draft) => Draft) => {
    touched.current = true;
    setDraft(change);
  };
  const changeInput = (patch: Partial<ObservationInput>) => {
    setMissing([]);
    update((current) => ({ ...current, input: { ...current.input, ...patch } }));
  };

  const placePoint = (spot: Spot) => {
    const point = roundSpot(spot);
    setMissing([]);
    update((current) => ({ ...current, reliefM: null, input: { ...current.input, point, altitudeM: null, massif: null } }));
    const ifStillThere = (change: (current: Draft) => Draft) =>
      setDraft((current) => (current.input.point?.lat === point.lat && current.input.point.lng === point.lng ? change(current) : current));
    // Chargé au premier point : la page du carnet n'embarque ni les massifs ni la lecture du relief.
    void import("./point-context").then(({ massifName, reliefAt }) => {
      void massifName(point).then((massif) => ifStillThere((current) => ({ ...current, input: { ...current.input, massif } })));
      void reliefAt(point).then((metres) => {
        if (metres === null) return;
        ifStillThere((current) => ({ ...current, reliefM: metres, input: { ...current.input, altitudeM: current.input.altitudeM ?? roundAltitude(metres) } }));
      }, () => {});
    }, () => {});
  };

  const received = useRef(false);
  useEffect(() => {
    if (!arrived || received.current) return;
    received.current = true;
    placePoint(arrived);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrived]);

  useEffect(() => {
    if (!touched.current || finished.current) return;
    onDraft(draft);
    void saveDraft(draft).then(
      () => setUnsaved(false),
      (error) => {
        console.warn("Brouillon non gardé", error);
        setUnsaved(true);
      },
    );
  }, [draft, onDraft]);

  // Chaque refus, même identique au précédent, ramène au premier champ à corriger.
  useEffect(() => {
    if (refusals) fields.current?.querySelector<HTMLElement>("[aria-invalid=true], [data-invalid]")?.focus();
  }, [refusals]);

  useEffect(() => {
    heading.current?.focus();
  }, [screen]);

  const go = (next: number) => {
    setMissing([]);
    setNow(Date.now());
    update((current) => ({ ...current, screen: next }));
  };
  const refuse = (found: Missing[]) => {
    setMissing(found);
    setRefusals((count) => count + 1);
  };
  const next = (event: FormEvent) => {
    event.preventDefault();
    const found = validate(input, Date.now()).filter((item) => ASKED[screen].includes(item));
    if (found.length) refuse(found);
    else go(screen + 1);
  };
  const save = async () => {
    const found = validate(input, Date.now());
    if (found.length) return refuse(found);
    setSaving(true);
    setFailed(false);
    try {
      await keepObservation(toObservation(input, newId(), draft.photos));
      finished.current = true;
      await clearDraft();
      onSaved();
    } catch (error) {
      console.warn("Observation non gardée", error);
      setFailed(true);
      setSaving(false);
    }
  };
  const discard = async () => {
    if (!window.confirm(t.discardAsk)) return;
    finished.current = true;
    await clearDraft().catch(() => {});
    onClose();
  };
  const close = () => {
    if (shrinking && !window.confirm(t.draft.closeShrinking)) return;
    if (unsaved && !window.confirm(t.draft.closeAsk)) return;
    onClose();
  };
  const errorOf = (item: Missing) => (missing.includes(item) ? errorId(item) : undefined);

  const complete = validate(input, now).length === 0;
  return (
    <section className="obs-form" aria-label={t.form}>
      <p className="obs-alert">{t.alert} <a href="tel:112">112</a>.</p>
      <p className="hint">{t.step(screen + 1)}</p>
      <h2 ref={heading} tabIndex={-1}>{t.screens[screen]}</h2>
      <form ref={fields} className="stack" noValidate onSubmit={next}>
        {screen === 0 && <ScreenWhen input={input} timing={draft.timing} errorOf={errorOf} onTiming={(timing) => update((current) => ({ ...current, timing }))} onChange={changeInput} />}
        {screen === 1 && <ScreenWhere input={input} fromRelief={reliefM !== null} errorOf={errorOf} onPoint={placePoint} onChange={changeInput} />}
        {screen === 2 && <ScreenFindings input={input} error={errorOf("findings")} onChange={changeInput} />}
        {screen === 3 && <ScreenPhotos input={input} photos={draft.photos} busy={shrinking} onBusy={setShrinking} onPhotos={(change) => update((current) => ({ ...current, photos: change(current.photos) }))} onChange={changeInput} />}
        {screen === 4 && (
          <>
            {complete && <ObservationCard observation={toObservation(input, "relecture", draft.photos)} now={now} preview />}
            {warnings(input, now, reliefM).map((warning) => <p key={warning} className="notice notice-warn">{t.warnings[warning]}</p>)}
            {!complete && <ul className="notice notice-warn">{validate(input, now).map((item) => <li key={item}>{t.missing[item]}</li>)}</ul>}
          </>
        )}
        {/* `key` : un refus identique au précédent est de nouveau annoncé. */}
        <div role="alert"><div key={refusals}>{missing.map((item) => <p key={item} id={errorId(item)} className="field-error">{t.missing[item]}</p>)}</div></div>
        {unsaved && <p role="alert" className="field-error">{t.draft.notKept}</p>}
        <p role="status" className="hint">{shrinking ? t.photos.busy : ""}</p>
        {failed && <p role="alert" className="field-error">{t.notKept}</p>}
        <div className="obs-steps">
          {screen > 0 && <button type="button" className="button" onClick={() => go(screen - 1)}>{t.back}</button>}
          {screen < SCREENS - 1
            ? <button key="next" type="submit" className="button button-primary" data-tone="normal" disabled={shrinking}>{t.next}</button>
            : <button key="save" type="button" className="button button-primary" data-tone="normal" disabled={saving || shrinking} onClick={() => void save()}>{t.save}</button>}
        </div>
        <div className="row">
          <button type="button" className="button button-quiet" onClick={close}>{t.close}</button>
          <button type="button" className="button button-quiet" data-tone="danger" onClick={() => void discard()}>{t.discard}</button>
        </div>
      </form>
    </section>
  );
}
