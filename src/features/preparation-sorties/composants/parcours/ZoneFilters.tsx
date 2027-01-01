"use client";

import { Bounds } from "@/features/itineraires/composants/RoutesFilters";
import type { RouteSummary } from "@/features/itineraires/logique/c2c";
import { filterOptions, NO_FILTERS, type Criterion, type Filtered, type RouteFilters } from "@/features/itineraires/logique/filters";
import { GRADE_ORDER, SCALES, type ScaleEntry } from "@/features/itineraires/logique/scale-order";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";
import { frFiltres as t } from "@/shared/i18n/fr-filtres";
import { frTraces } from "@/shared/i18n/fr-traces";

const f = frRoutesRecherche.filters;
const TOGGLE = "zone-filters-toggle";
const GROUPS: Array<[ScaleEntry["group"], string]> = [["difficulty", t.difficulty], ["other", t.other]];

export function ZoneFilters({ routes, filters, result, open, onToggle, onChange }: {
  routes: RouteSummary[]; filters: RouteFilters; result: Filtered<RouteSummary>; open: boolean; onToggle: () => void; onChange: (next: RouteFilters) => void;
}) {
  const options = filterOptions(routes, GRADE_ORDER);
  if (!(options.activities.length || options.scales.length || options.diffUp || options.elevationMax || options.lengthKm)) return null;
  const set = (change: Partial<RouteFilters>) => onChange({ ...filters, ...change });
  const values = options.scales.find((item) => item.scale === filters.scale)?.values ?? [];
  const boundSelect = (label: string, key: "gradeFrom" | "gradeTo") => (
    <div className="field">
      <label>
        <span>{label}</span>
        <select value={filters[key]} onChange={(event) => set({ [key]: event.target.value })}>
          <option value="">{f.noBound}</option>
          {values.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
    </div>
  );
  const missingLabel = (criterion: Criterion, count: number) =>
    criterion === "grade" ? t.showUnrated(count) : criterion === "length" ? frTraces.showNoLength(count) : f.showMissing(f.lacks[criterion], count);
  const reset = () => {
    onChange(NO_FILTERS);
    document.getElementById(TOGGLE)?.focus();
  };
  return (
    <div className="route-filters">
      <h3 className="synthesis-heading">
        <button type="button" id={TOGGLE} className="synthesis-toggle" aria-expanded={open} aria-controls="zone-filters-body" onClick={onToggle}>
          <span>{f.legend}</span>
          <span className="synthesis-summary">{t.summary(result.shown.length, routes.length, result.active.length)}</span>
        </button>
      </h3>
      <div id="zone-filters-body" role="group" aria-labelledby={TOGGLE} className="stack synthesis-body" hidden={!open}>
        <p className="hint">{f.note}</p>
        <div className="fields">
          {options.activities.length > 0 && (
            <div className="field zone-wide">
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
            <div className="field zone-wide">
              <label>
                <span>{t.scale}</span>
                <select value={filters.scale} onChange={(event) => set({ scale: event.target.value, gradeFrom: "", gradeTo: "" })}>
                  <option value="">{t.allScales}</option>
                  {GROUPS.map(([group, label]) => {
                    const scales = options.scales.filter(({ scale }) => SCALES[scale].group === group);
                    return scales.length > 0 && (
                      <optgroup key={group} label={label}>
                        {scales.map(({ scale }) => <option key={scale} value={scale}>{SCALES[scale].name}</option>)}
                      </optgroup>
                    );
                  })}
                </select>
              </label>
            </div>
          )}
          {filters.scale && (
            <>
              <p className="hint zone-wide">{SCALES[filters.scale]?.meaning}</p>
              {boundSelect(f.gradeFrom, "gradeFrom")}
              {boundSelect(f.gradeTo, "gradeTo")}
              <p className="hint zone-wide">{t.caveat}</p>
            </>
          )}
          <Bounds minLabel={f.diffUpMin} maxLabel={f.diffUpMax} value={filters.diffUp} seen={options.diffUp} onChange={(diffUp) => set({ diffUp })} />
          <Bounds minLabel={frTraces.lengthMin} maxLabel={frTraces.lengthMax} value={filters.lengthKm} seen={options.lengthKm} step={0.1} onChange={(lengthKm) => set({ lengthKm })} />
          {options.lengthKm && <p className="hint zone-wide">{frTraces.mixedLengths}</p>}
          <Bounds minLabel={f.elevationMin} maxLabel={f.elevationMax} value={filters.elevationMax} seen={options.elevationMax} onChange={(elevationMax) => set({ elevationMax })} />
        </div>
        {result.active.map((criterion) => {
          const count = result.missing[criterion] ?? 0;
          // Une case cochée reste affichée à zéro : sinon elle ne pourrait plus se décocher.
          if (!count && !filters.showMissing[criterion]) return null;
          return (
            <div key={criterion}>
              <label className="check-line">
                <input
                  type="checkbox" checked={!!filters.showMissing[criterion]}
                  onChange={(event) => set({ showMissing: { ...filters.showMissing, [criterion]: event.target.checked } })}
                />
                <span>{missingLabel(criterion, count)}</span>
              </label>
              {criterion === "grade" && <p className="hint">{t.unknownGrade}</p>}
            </div>
          );
        })}
        {result.active.length > 0 && (
          <div className="hut-actions">
            <button type="button" className="button button-quiet" data-tone="moyen" onClick={reset}>{f.reset}</button>
          </div>
        )}
      </div>
    </div>
  );
}
