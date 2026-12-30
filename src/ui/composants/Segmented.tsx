"use client";

import { useId, type ReactNode } from "react";
import { Fusion } from "@/ui/composants/Fusion";

type Option<T extends string> = { value: T; label: ReactNode; disabled?: boolean; title?: string };

/** Choix exclusif visible en permanence ; les boutons radio natifs donnent le clavier gratuitement. */
export function Segmented<T extends string>({ legend, value, options, onChange }: {
  legend: string;
  value: T;
  options: Array<Option<T>>;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="segmented">
      <legend className="sr-only">{legend}</legend>
      <Fusion />
      {options.map((option) => (
        <label key={option.value} title={option.title}>
          <input type="radio" name={name} value={option.value} checked={value === option.value} disabled={option.disabled} onChange={() => onChange(option.value)} />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
