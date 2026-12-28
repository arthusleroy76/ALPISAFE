"use client";

import { useState } from "react";
import { Choices, entries, invalidProps } from "./Choices";
import type { ErrorOf } from "./errors";
import type { Change } from "./ScreenFindings";
import type { Timing } from "@/features/communaute/donnees/carnet";
import { MODES, type ObservationInput } from "@/features/communaute/logique/observation";
import { observationTexts as t } from "@/shared/i18n/fr-observations";

const pad = (value: number) => String(value).padStart(2, "0");
const localDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const clock = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** La valeur du champ, gardée telle que saisie : la réécrire arrondie pendant la frappe l'empêcherait. */
function fieldValue(timing: Timing | null, iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  return timing === "earlier" ? clock(date) : `${localDay(date)}T${clock(date)}`;
}

export function ScreenWhen({ input, timing, errorOf, onTiming, onChange }: { input: ObservationInput; timing: Timing | null; errorOf: ErrorOf; onTiming: (timing: Timing) => void; onChange: Change }) {
  const dated = timing === "earlier" || timing === "other";
  const timeError = errorOf("time") ?? errorOf("future");
  const [typed, setTyped] = useState(() => fieldValue(timing, input.observedAt));
  const pick = (next: Timing) => {
    onTiming(next);
    setTyped("");
    onChange({ observedAt: next === "now" ? new Date().toISOString() : null });
  };
  const type = (value: string) => {
    setTyped(value);
    const time = new Date(timing === "earlier" ? `${localDay(new Date())}T${value}` : value);
    onChange({ observedAt: value && !Number.isNaN(time.getTime()) ? time.toISOString() : null });
  };
  return (
    <>
      <Choices legend={t.when.legend} value={timing} options={entries(t.when.choices)} onChange={pick} error={dated ? undefined : timeError} />
      {dated && (
        <div className="field">
          <label>
            <span>{timing === "earlier" ? t.when.hour : t.when.date}</span>
            <input type={timing === "earlier" ? "time" : "datetime-local"} value={typed} onChange={(event) => type(event.target.value)} {...invalidProps(timeError)} />
          </label>
        </div>
      )}
      <Choices legend={t.how} value={input.mode} options={MODES.map((mode) => [mode, t.modes[mode]] as const)} onChange={(mode) => onChange({ mode })} error={errorOf("mode")} />
    </>
  );
}
