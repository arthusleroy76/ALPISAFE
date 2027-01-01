"use client";

import type { RouteSummary } from "@/features/itineraires/logique/c2c";
import { filterOptions, NO_FILTERS, type Criterion, type Filtered, type Range, type RouteFilters } from "@/features/itineraires/logique/filters";
import { GRADE_ORDER } from "@/features/itineraires/logique/scale-order";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";
import { frTraces } from "@/shared/i18n/fr-traces";

const f = frRoutesRecherche.filters;

const toNumber = (text: string): number | null => {
  const value = text.trim() === "" ? null : Number(text);
  return value !== null && Number.isFinite(value) && value >= 0 ? value : null;
};

export function Bounds({ minLabel, maxLabel, value, seen, onChange, step = 50 }: {
  minLabel: string; maxLabel: string; value: Range; seen: { min: number; max: number } | null; onChange: (range: Range) => void; step?: number;
}) {
  if (!seen) return null;
  return (
    <>
      <div className="field">
        <label>
          <span>{minLabel}</span>
          <input type="number" inputMode="decimal" min={0} step={step} placeholder={String(seen.min)} value={value.min ?? ""} onChange={(event) => onChange({ ...value, min: toNumber(event.target.value) })} />
        </label>
      </div>
      <div className="field">
        <label>
          <span>{maxLabel}</span>
          <input type="number" inputMode="decimal" min={0} step={step} placeholder={String(seen.max)} value={value.max ?? ""} onChange={(event) => onChange({ ...value, max: toNumber(event.target.value) })} />
        </label>
      </div>
    </>
  );
}

/** Filtres sur la liste déjà chargée : les choix viennent des résultats, et rien n'est supposé quand la source se tait. */
export function RoutesFilters({ routes, filters, result, open, onToggle, onChange }: {
  routes: RouteSummary[]; filters: RouteFilters; result: Filtered<RouteSummary>; open: boolean; onToggle: () => void; onChange: (next: RouteFilters) => void;
}) {
  const options = filterOptions(routes, GRADE_ORDER);
  const set = (change: Partial<RouteFilters>) => onChange({ ...filters, ...change });
  const values = options.scales.find((item) => item.scale === filters.scale)?.values ?? [];
  const lacks = (criterion: Criterion) => (criterion === "grade" ? f.lacks.grade(filters.scale) : f.lacks[criterion as Exclude<Criterion, "grade" | "length">]);
  const hasAny = options.activities.length > 0 || options.scales.length > 0 || options.diffUp || options.elevationMax || options.lengthKm;
  if (!hasAny) return null;
  return (
    <div className="route-filters">
      <h3 className="synthesis-heading">
        <button type="button" id="route-filters-toggle" className="synthesis-toggle" aria-expanded={open} aria-controls="route-filters-body" onClick={onToggle}>
          <span>{f.legend}</span>
          <span className="synthesis-summary">{f.summary(result.shown.length, routes.length, result.active.length)}</span>
        </button>
      </h3>
      <div id="route-filters-body" role="group" aria-labelledby="route-filters-toggle" className="stack synthesis-body" hidden={!open}>
      <p className="hint">{f.note}</p>
      <div className="fields">
        {options.activities.length > 0 && (
          <div className="field">
            <label>
              <span>{f.activity}</span>
              <select value={filters.activity} onChange={(event) => set({ activity: event.target.value })}>
                <option value="">{f.all}</option>
                {options.activities.map((id) => <option key={id} value={id}>{frRoutesRecherche.activities[id] ?? id.replaceAll("_", " ")}</option>)}
              </select>
            </label>
          </div>
        )}
        {options.scales.length > 0 && (
          <div className="field">
            <label>
              <span>{f.scale}</span>
              <select value={filters.scale} onChange={(event) => set({ scale: event.target.value, gradeFrom: "", gradeTo: "" })}>
                <option value="">{f.noScale}</option>
                {options.scales.map(({ scale }) => <option key={scale} value={scale}>{scale}</option>)}
              </select>
            </label>
          </div>
        )}
        {filters.scale && (
          <>
            <div className="field">
              <label>
                <span>{f.gradeFrom}</span>
                <select value={filters.gradeFrom} onChange={(event) => set({ gradeFrom: event.target.value })}>
                  <option value="">{f.noBound}</option>
                  {values.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            </div>
            <div className="field">
              <label>
                <span>{f.gradeTo}</span>
                <select value={filters.gradeTo} onChange={(event) => set({ gradeTo: event.target.value })}>
                  <option value="">{f.noBound}</option>
                  {values.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            </div>
          </>
        )}
        <Bounds minLabel={f.diffUpMin} maxLabel={f.diffUpMax} value={filters.diffUp} seen={options.diffUp} onChange={(diffUp) => set({ diffUp })} />
        <Bounds minLabel={frTraces.lengthMin} maxLabel={frTraces.lengthMax} value={filters.lengthKm} seen={options.lengthKm} step={0.1} onChange={(lengthKm) => set({ lengthKm })} />
        {options.lengthKm && <p className="hint">{frTraces.mixedLengths}</p>}
        <Bounds minLabel={f.elevationMin} maxLabel={f.elevationMax} value={filters.elevationMax} seen={options.elevationMax} onChange={(elevationMax) => set({ elevationMax })} />
      </div>
      {result.active.map((criterion) => {
        const count = result.missing[criterion];
        // Une case cochée reste affichée même quand son compte tombe à zéro : sinon elle ne pourrait plus se décocher.
        if (!count && !filters.showMissing[criterion]) return null;
        return (
          <label key={criterion} className="check-line">
            <input
              type="checkbox" checked={!!filters.showMissing[criterion]}
              onChange={(event) => set({ showMissing: { ...filters.showMissing, [criterion]: event.target.checked } })}
            />
            <span>{criterion === "length" ? frTraces.showNoLength(count ?? 0) : f.showMissing(lacks(criterion), count ?? 0)}</span>
          </label>
        );
      })}
      {result.active.length > 0 && (
        <div className="hut-actions">
          <button type="button" className="button" data-tone="moyen" onClick={() => onChange(NO_FILTERS)}>{f.reset}</button>
        </div>
      )}
      </div>
    </div>
  );
}
