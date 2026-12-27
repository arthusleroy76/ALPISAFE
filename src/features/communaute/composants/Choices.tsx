"use client";

import { useId, type ReactNode } from "react";

/** Un choix par toucher : des boutons radio natifs, clavier compris. */
/** Marques d'un champ refusé : le formulaire y porte le focus, le message le décrit. */
export const invalidProps = (error: string | undefined) => ({ "aria-invalid": error ? true : undefined, "aria-describedby": error });

export function Choices<T extends string>({ legend, value, options, onChange, help, inline, error, children }: {
  legend: string;
  value: T | null;
  options: ReadonlyArray<readonly [T, string]>;
  onChange: (value: T) => void;
  help?: string;
  inline?: boolean;
  /** Identifiant du message qui refuse ce choix. */
  error?: string;
  children?: ReactNode;
}) {
  const name = useId();
  return (
    <fieldset className="obs-group" aria-describedby={error}>
      <legend>{legend}</legend>
      {help && <p className="hint">{help}</p>}
      <div className={inline ? "obs-choices obs-inline" : "obs-choices"}>
        {options.map(([option, label]) => (
          <label key={option}>
            <input type="radio" name={name} checked={value === option} onChange={() => onChange(option)} {...invalidProps(error)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {children}
    </fieldset>
  );
}

export function Checks<T extends string>({ legend, values, options, onChange, none, after }: {
  legend: string;
  values: readonly T[];
  options: ReadonlyArray<readonly [T, string]>;
  onChange: (values: T[]) => void;
  /** Libellé de la case qui vide le choix. */
  none?: string;
  after?: Partial<Record<T, ReactNode>>;
}) {
  return (
    <fieldset className="obs-group">
      <legend>{legend}</legend>
      <div className="obs-choices">
        {options.map(([option, label]) => (
          <div key={option}>
            <label>
              <input type="checkbox" checked={values.includes(option)} onChange={(event) => onChange(event.target.checked ? [...values, option] : values.filter((value) => value !== option))} />
              <span>{label}</span>
            </label>
            {after?.[option]}
          </div>
        ))}
        {none && (
          <label>
            <input type="checkbox" checked={values.length === 0} onChange={() => onChange([])} />
            <span>{none}</span>
          </label>
        )}
      </div>
    </fieldset>
  );
}

export const entries = <T extends string>(labels: Record<T, string>) => Object.entries(labels) as Array<[T, string]>;
