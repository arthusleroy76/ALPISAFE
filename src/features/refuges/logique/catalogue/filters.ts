/** Recherche et filtres de la carte. Un état se lit toujours par `readState` : une valeur ancienne est « inconnu ». */
import { distinctive } from "@/features/refuges/logique/opening";
import { readState, STATE_VALUES, type Reliability, type StateField } from "./claims";
import type { Point } from "./points";
import { factOf } from "./sheet";
import type { Category } from "./structure";

export type Filters = {
  query: string; categories: Category[]; country: string | null; massif: string | null;
  altitudeMin: number | null; altitudeMax: number | null; winterRoom: boolean;
  states: Partial<Record<"ouverture" | "gardiennage" | "espaceHiver", string>>; reliability: Reliability | null;
};

export const NO_FILTER: Filters = {
  query: "", categories: [], country: null, massif: null, altitudeMin: null, altitudeMax: null, winterRoom: false,
  states: {}, reliability: null,
};

const ALL_STATES = Object.keys(STATE_VALUES) as StateField[];
const FILTERABLE_STATES: StateField[] = ["ouverture", "gardiennage", "espaceHiver"];
const RELIABILITIES: Reliability[] = ["confirme", "declare", "a-actualiser", "signalement"];

const plain = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Chaque mot cherché doit se trouver dans un même nom ; « refuge », « de »… ne comptent que seuls. */
function matcher(query: string): (point: Point) => boolean {
  const words = (distinctive(query) || plain(query)).split(" ").filter(Boolean);
  if (!words.length) return () => true;
  return (point) => [point.name ?? "", ...point.aliases].some((name) => {
    const written = plain(name);
    return words.every((word) => written.includes(word));
  });
}

function matchesState(point: Point, { states, reliability }: Filters, today: string): boolean {
  const wanted = Object.entries(states) as [StateField, string][];
  const read = (field: StateField) => readState(point, field, today);
  if (!wanted.length) return !reliability || ALL_STATES.some((field) => read(field).reliability === reliability);
  return wanted.every(([field, value]) => {
    const state = read(field);
    return state.value === value && (!reliability || state.reliability === reliability);
  });
}

/** Un « oui » en cours, ou une capacité en cours tant qu'aucune source n'a écrit « non », même autrefois. */
function winterRoomReported({ winterRoom }: Point, today: string): boolean {
  const exists = factOf({ claims: winterRoom }, "espaceHiverExistant", today);
  if (exists.value === "oui") return true;
  const { status } = factOf({ claims: winterRoom }, "capaciteHiver", today);
  return (status === "actuel" || status === "contradictoire") && !exists.claims.some((claim) => claim.value === "non");
}

function withoutAltitude(points: Point[], filters: Filters, today: string): Point[] {
  const { categories, country, massif, winterRoom } = filters;
  const named = matcher(filters.query);
  return points.filter((point) =>
    (!categories.length || categories.includes(point.category)) &&
    (!country || point.countries.includes(country)) &&
    (!massif || point.massif === massif) &&
    (!winterRoom || winterRoomReported(point, today)) &&
    named(point) &&
    matchesState(point, filters, today));
}

export function applyFilters(points: Point[], filters: Filters, today: string): Point[] {
  const { altitudeMin: min, altitudeMax: max } = filters;
  const found = withoutAltitude(points, filters, today);
  if (min === null && max === null) return found;
  return found.filter(({ altitude }) => altitude !== null && (min === null || altitude >= min) && (max === null || altitude <= max));
}

/** Écartées par le filtre d'altitude faute d'altitude connue : à dire à côté de la liste. */
export function unknownAltitudes(points: Point[], filters: Filters, today: string): number {
  if (filters.altitudeMin === null && filters.altitudeMax === null) return 0;
  return withoutAltitude(points, filters, today).filter((point) => point.altitude === null).length;
}

export function availableFilters(points: Point[], today: string): {
  countries: string[]; massifs: string[]; states: StateField[]; reliabilities: Reliability[];
} {
  const countries = new Set<string>();
  const massifs = new Set<string>();
  const states = new Set<StateField>();
  const reliabilities = new Set<Reliability>();
  for (const point of points) {
    point.countries.forEach((country) => countries.add(country));
    if (point.massif) massifs.add(point.massif);
    if (!point.claims.length) continue;
    for (const field of ALL_STATES) {
      const { value, reliability } = readState(point, field, today);
      if (value !== "inconnu") states.add(field);
      reliabilities.add(reliability);
    }
  }
  const sorted = (values: Set<string>) => [...values].sort((a, b) => a.localeCompare(b, "fr"));
  return {
    countries: sorted(countries),
    massifs: sorted(massifs),
    states: FILTERABLE_STATES.filter((field) => states.has(field)),
    reliabilities: RELIABILITIES.filter((reliability) => reliabilities.has(reliability)),
  };
}
