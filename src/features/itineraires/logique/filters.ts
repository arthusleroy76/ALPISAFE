/**
 * Filtres sur les itinéraires déjà chargés. Ils ne disent que ce que la source écrit :
 * un itinéraire sans la valeur filtrée n'est jamais supposé, il est compté à part et c'est la personne qui choisit de le montrer.
 * Aucune note, aucun « adapté à ton niveau », aucun classement.
 */
import type { RouteSummary } from "./c2c";

export type Range = { min: number | null; max: number | null };
export type Criterion = "activity" | "grade" | "diffUp" | "elevationMax" | "length";

export type RouteFilters = {
  /** Activité de la source (« skitouring »), `""` : aucune. */
  activity: string;
  /** Nom d'une échelle de cotation, `""` : aucune. Les bornes se lisent dans cette échelle seulement. */
  scale: string;
  gradeFrom: string;
  gradeTo: string;
  diffUp: Range;
  elevationMax: Range;
  lengthKm: Range;
  /** Critères pour lesquels les itinéraires sans la valeur restent affichés. */
  showMissing: Partial<Record<Criterion, boolean>>;
};

export const NO_RANGE: Range = { min: null, max: null };
export const NO_FILTERS: RouteFilters = { activity: "", scale: "", gradeFrom: "", gradeTo: "", diffUp: NO_RANGE, elevationMax: NO_RANGE, lengthKm: NO_RANGE, showMissing: {} };
const CRITERIA: Criterion[] = ["activity", "grade", "diffUp", "elevationMax", "length"];

const LETTERS = ["F", "PD", "AD", "D", "TD", "ED", "EX", "ABO"];
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
/** Ordre du wiki OpenStreetMap pour `piste:difficulty`, du plus facile au plus difficile. */
const PISTE = ["novice", "easy", "intermediate", "advanced", "expert", "freeride", "extreme"];
const PISTE_SCALE = "piste:difficulty (OpenStreetMap)";
/** Une valeur hors de la liste n'a pas de rang : elle ne passe aucune borne et compte comme non cotée. */
const ranked = (scale: string, value: string) => scale !== PISTE_SCALE || PISTE.includes(value);
const collator = new Intl.Collator("fr", { numeric: true });

/** « PD+ » → base « PD », signe 1 ; « T3- » → base « T3 », signe −1. */
function splitGrade(grade: string): { base: string; sign: number } {
  const text = grade.trim().replace(/[−–—]/g, "-");
  const last = text.slice(-1);
  if (last !== "+" && last !== "-") return { base: text, sign: 0 };
  return { base: text.slice(0, -1), sign: last === "+" ? 1 : -1 };
}

/** Ordre d'une même échelle : lettres (F à ABO), chiffres romains, sinon numérique et alphabétique. Le signe − précède, + suit. */
export function compareGrades(scale: string, a: string, b: string): number {
  if (scale === PISTE_SCALE) return PISTE.indexOf(a) - PISTE.indexOf(b);
  const left = splitGrade(a);
  const right = splitGrade(b);
  for (const table of [LETTERS, ROMAN]) {
    const i = table.indexOf(left.base.toUpperCase());
    const j = table.indexOf(right.base.toUpperCase());
    if (i >= 0 && j >= 0) return i - j || left.sign - right.sign;
  }
  return collator.compare(left.base, right.base) || left.sign - right.sign;
}

/** Comment lire les degrés : leur ordre, et les valeurs qui ont une place. */
export type GradeOrder = { compare: (scale: string, a: string, b: string) => number; ranked: (scale: string, value: string) => boolean };
const DEFAULT_ORDER: GradeOrder = { compare: compareGrades, ranked };

export type FilterOptions = {
  activities: string[];
  scales: Array<{ scale: string; values: string[] }>;
  diffUp: { min: number; max: number } | null;
  elevationMax: { min: number; max: number } | null;
  lengthKm: { min: number; max: number } | null;
};

/** En kilomètres, au dixième, comme à l'écran : la borne saisie et la valeur lue parlent de la même chose. */
const km = (route: RouteSummary) => (route.lengthM ? Math.round(route.lengthM / 100) / 10 : null);

const spread = (values: Array<number | null>): { min: number; max: number } | null => {
  const known = values.filter((v): v is number => v !== null);
  return known.length ? { min: Math.min(...known), max: Math.max(...known) } : null;
};

/** Ce que les résultats contiennent, et rien d'autre : les choix des filtres en viennent. */
export function filterOptions(routes: RouteSummary[], order: GradeOrder = DEFAULT_ORDER): FilterOptions {
  const scales = new Map<string, Set<string>>();
  for (const { grades } of routes) for (const g of grades) if (order.ranked(g.scale, g.value)) scales.set(g.scale, (scales.get(g.scale) ?? new Set()).add(g.value));
  return {
    activities: [...new Set(routes.flatMap((r) => r.activities))].sort(),
    scales: [...scales]
      .sort(([a], [b]) => collator.compare(a, b))
      .map(([scale, values]) => ({ scale, values: [...values].sort((a, b) => order.compare(scale, a, b)) })),
    diffUp: spread(routes.map((r) => r.heightDiffUp)),
    elevationMax: spread(routes.map((r) => r.elevationMax)),
    lengthKm: spread(routes.map(km)),
  };
}

type Check = "yes" | "no" | "missing";

const inRange = (value: number | null, range: Range): Check =>
  value === null ? "missing" : (range.min === null || value >= range.min) && (range.max === null || value <= range.max) ? "yes" : "no";

function check(route: RouteSummary, criterion: Criterion, f: RouteFilters, order: GradeOrder): Check {
  switch (criterion) {
    case "activity":
      return route.activities.length === 0 ? "missing" : route.activities.includes(f.activity) ? "yes" : "no";
    case "grade": {
      const own = route.grades.filter((g) => g.scale === f.scale && order.ranked(g.scale, g.value));
      if (own.length === 0) return "missing";
      const fits = own.some((g) => (!f.gradeFrom || order.compare(f.scale, g.value, f.gradeFrom) >= 0) && (!f.gradeTo || order.compare(f.scale, g.value, f.gradeTo) <= 0));
      return fits ? "yes" : "no";
    }
    case "diffUp":
      return inRange(route.heightDiffUp, f.diffUp);
    case "elevationMax":
      return inRange(route.elevationMax, f.elevationMax);
    case "length":
      return inRange(km(route), f.lengthKm);
  }
}

const bounded = (range: Range) => range.min !== null || range.max !== null;

const isActive = (criterion: Criterion, f: RouteFilters): boolean =>
  criterion === "activity" ? f.activity !== "" : criterion === "grade" ? f.scale !== ""
  : bounded(criterion === "diffUp" ? f.diffUp : criterion === "length" ? f.lengthKm : f.elevationMax);

export const activeCriteria = (f: RouteFilters): Criterion[] => CRITERIA.filter((c) => isActive(c, f));

export type Filtered<T extends RouteSummary> = {
  shown: T[];
  active: Criterion[];
  /** Par critère actif : itinéraires sans la valeur, parmi ceux que les autres filtres laissent passer (zéro : absent). */
  missing: Partial<Record<Criterion, number>>;
};

export function applyFilters<T extends RouteSummary>(routes: T[], f: RouteFilters, order: GradeOrder = DEFAULT_ORDER): Filtered<T> {
  const active = activeCriteria(f);
  const passes = (route: T, skip?: Criterion) =>
    active.every((c) => {
      if (c === skip) return true;
      const result = check(route, c, f, order);
      return result === "yes" || (result === "missing" && !!f.showMissing[c]);
    });
  const missing: Partial<Record<Criterion, number>> = {};
  for (const c of active) {
    const count = routes.filter((route) => check(route, c, f, order) === "missing" && passes(route, c)).length;
    if (count > 0) missing[c] = count;
  }
  return { shown: routes.filter((route) => passes(route)), active, missing };
}
