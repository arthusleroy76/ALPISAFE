"use client";

import { useState } from "react";
import type { Reliability } from "@/features/refuges/logique/catalogue/claims";
import { STATE_VALUES } from "@/features/refuges/logique/catalogue/claims";
import { NO_FILTER, type availableFilters, type Filters } from "@/features/refuges/logique/catalogue/filters";
import { Fold } from "@/ui/composants/Fold";
import { ShapeIcon } from "./ShapeIcon";
import { useTexts } from "./texts";

const CATEGORIES = ["refuge", "cabane", "abri", "bivouac"] as const;

const metres = (value: string) => (/^\d{1,4}$/.test(value.trim()) ? Number(value) : null);

/** Nombre de filtres posés, recherche mise à part. */
const count = (filters: Filters) =>
  filters.categories.length + Object.keys(filters.states).length +
  [filters.country, filters.massif, filters.altitudeMin, filters.altitudeMax, filters.reliability, filters.winterRoom || null].filter((value) => value !== null).length;

function Select({ label, value, any, options, onChange }: {
  label: string; value: string | null; any: string; options: [string, string][]; onChange: (value: string | null) => void;
}) {
  return (
    <p className="field">
      <label>
        {label}
        <select value={value ?? ""} onChange={(event) => onChange(event.target.value || null)}>
          <option value="">{any}</option>
          {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select>
      </label>
    </p>
  );
}

function Altitude({ label, value, onChange }: { label: string; value: number | null; onChange: (value: number | null) => void }) {
  // Le texte tapé reste, même tant qu'il n'est pas un nombre.
  const [typed, setTyped] = useState(value === null ? "" : String(value));
  return (
    <p className="field">
      <label>
        {label}
        <input inputMode="numeric" autoComplete="off" value={value === null && metres(typed) !== null ? "" : typed} onChange={(event) => { setTyped(event.target.value); onChange(metres(event.target.value)); }} />
      </label>
    </p>
  );
}

export function FiltersForm({ filters, available, onChange }: {
  filters: Filters;
  available: ReturnType<typeof availableFilters>;
  onChange: (filters: Filters) => void;
}) {
  const { catalogueTexts: t, refugeLabels } = useTexts();
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const unknown = t.unknownStates(available.states);

  return (
    <Fold title={t.filters} hint={t.filtersActive(count(filters))} open={open} onToggle={() => setOpen(!open)}>
      <fieldset className="checks catalogue-types">
        <legend>{t.categories}</legend>
        {CATEGORIES.map((category) => (
          <label key={category}>
            <input
              type="checkbox" checked={filters.categories.includes(category)}
              onChange={(event) => set({ categories: event.target.checked ? [...filters.categories, category] : filters.categories.filter((c) => c !== category) })}
            />
            <ShapeIcon category={category} />
            {refugeLabels.categories[category]}
          </label>
        ))}
      </fieldset>
      <div className="catalogue-pair">
        <Select label={t.country} any={t.allCountries} value={filters.country} options={available.countries.map((code) => [code, t.countryName(code)])} onChange={(country) => set({ country })} />
        <Select label={t.massif} any={t.allMassifs} value={filters.massif} options={available.massifs.map((massif) => [massif, massif])} onChange={(massif) => set({ massif })} />
        <Altitude label={t.altitudeMin} value={filters.altitudeMin} onChange={(altitudeMin) => set({ altitudeMin })} />
        <Altitude label={t.altitudeMax} value={filters.altitudeMax} onChange={(altitudeMax) => set({ altitudeMax })} />
      </div>
      <div className="checks">
        <label>
          <input type="checkbox" checked={filters.winterRoom} onChange={(event) => set({ winterRoom: event.target.checked })} />
          {t.winterRoom}
        </label>
      </div>
      <p className="hint">{t.winterRoomHint}</p>
      {available.states.map((field) => (
        <Select
          key={field} label={refugeLabels.states[field]} any={t.anyValue} value={filters.states[field as keyof Filters["states"]] ?? null}
          options={STATE_VALUES[field].map((value) => [value, refugeLabels.values[field][value]])}
          onChange={(value) => {
            const states = { ...filters.states, [field]: value ?? undefined };
            if (!value) delete states[field as keyof Filters["states"]];
            set({ states });
          }}
        />
      ))}
      {available.reliabilities.length > 0 && (
        <Select
          label={t.reliability} any={t.anyValue} value={filters.reliability}
          options={available.reliabilities.map((value) => [value, refugeLabels.reliability[value]])}
          onChange={(reliability) => set({ reliability: reliability as Reliability | null })}
        />
      )}
      {unknown && <p className="hint">{unknown}</p>}
      {count(filters) > 0 && <button type="button" className="button button-quiet" data-tone="moyen" onClick={() => onChange({ ...NO_FILTER, query: filters.query })}>{t.reset}</button>}
    </Fold>
  );
}
