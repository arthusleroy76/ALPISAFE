/**
 * La copie gardée des valeurs du modèle aux altitudes de la trace : types, lecture défensive et péremption.
 * Sans calcul : ce module suit chaque sortie relue ; les calculs sont dans `weather-top-values.ts`.
 * Conception : docs/superpowers/specs/2026-12-28-meteo-point-haut-design.md.
 */
import { FORECAST_DAYS, isTimezone, number, record } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { pointKey } from "./bulletin";
import type { Passages } from "./passages-stored";
import { highPassage, severalDays, type TopPassage } from "./high-passage";
import { trackKey } from "./terrain";

/** Codes météo WMO d'orage, avec ou sans grêle. */
export const STORM_CODES: readonly number[] = [95, 96, 97, 99];
export const DEFAULT_START = "06:00";
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

export type Reading = { value: number | null; time: number | null };
export type LevelSummary = {
  role: "low" | "mid" | "high";
  elevation: number;
  expected: number;
  /** Heures du jour sans la valeur, comptées une à une : un extrême sur des heures manquantes n'est pas complet. */
  missing: number;
  gustMissing: number;
  /** Sans température ou sans vent. */
  feelsMissing: number;
  freezingMissing: number;
  codeMissing: number;
  capeMissing: number;
  temperatureMin: number | null;
  temperatureMax: number | null;
  /** L'indice de refroidissement éolien le plus bas, parmi les heures dans le domaine de la formule. */
  feels: Reading;
  gust: Reading;
  freezingMin: number | null;
  freezingMax: number | null;
};
export type Night = {
  from: number;
  to: number;
  /** La fin de la fenêtre, à l'heure du lieu. */
  until: string;
  /** La fenêtre s'arrête à la borne tardive du passage, avant 6 h. */
  cut?: boolean;
  expected: number;
  missing: number;
  freezingMissing: number;
  cloudMissing: number;
  temperatureMin: number | null;
  temperatureMax: number | null;
  freezingMin: number | null;
  freezingMax: number | null;
  cloud: number | null;
};
/** Les valeurs d'un jour. */
export type DayPart = {
  day: string;
  /** Du point bas au point haut de la trace. */
  levels: LevelSummary[];
  /** Sur le jour, tous les points réunis. `known` : heures où le modèle donne un code à au moins un point. */
  storm: { hours: { time: number; code: number }[]; known: number; expected: number };
  cape: Reading;
};
/** Au point haut, du départ au retour estimés. */
export type During = { from: number; to: number; feels: Reading; missing: number; expected: number };
export type TopValues = DayPart & {
  timezone: string;
  /** L'heure de départ prise en compte, vide sans elle. */
  start: string;
  /** D'où viennent les jours montrés. Absent d'une copie gardée avant cette règle. */
  basis?: "passage" | "depart" | "sejour";
  /** Au point haut. */
  night: Night;
  during?: During;
  /** Le ou les jours suivants, quand le passage estimé est à cheval sur minuit. */
  more?: DayPart[];
};

export const dayParts = (values: TopValues): DayPart[] => [values, ...(values.more ?? [])];
export const shiftDay = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
/** Les jours à montrer : ceux du passage estimé au point haut, sinon celui du départ, ou chaque jour d'un séjour. */
export const shownDays = (outingDay: string, passage: Pick<TopPassage, "days"> | null, trip = 1): string[] =>
  (passage ? [...new Set(passage.days)] : Array.from({ length: trip }, (_, i) => i)).map((offset) => shiftDay(outingDay, offset));
/** `passages` : la météo aux heures de passage, relue à part par `readPassages`. */
export type TopRead = { askedAt: number; place: string; track: string; day: string; values: TopValues; passages?: Passages };

/** Empreinte de la trace : celle de `terrain.ts` (longueur et hachage), pour n'en garder qu'une. */
export { trackKey };

/* Lecture défensive : une valeur abîmée devient « non fournie », jamais zéro. */
const reading = (value: unknown): Reading => ({ value: number(record(value)?.value), time: number(record(value)?.time) });
const list = (value: unknown, max: number): unknown[] => (Array.isArray(value) ? value.slice(0, max) : []);
const count = (value: unknown) => number(value) ?? 0;

const MISSES = ["expected", "missing", "gustMissing", "feelsMissing", "freezingMissing", "codeMissing", "capeMissing"] as const;

/** Un compte de trous absent se lirait « complet » : l'étage est alors écarté. */
function readLevel(value: unknown): LevelSummary[] {
  const data = record(value);
  const role = (["low", "mid", "high"] as const).find((item) => item === data?.role);
  const elevation = number(data?.elevation);
  if (!data || !role || elevation === null || !MISSES.every((key) => number(data[key]) !== null)) return [];
  return [{
    ...(Object.fromEntries(MISSES.map((key) => [key, data[key]])) as Pick<LevelSummary, (typeof MISSES)[number]>),
    role, elevation,
    temperatureMin: number(data.temperatureMin),
    temperatureMax: number(data.temperatureMax),
    feels: reading(data.feels),
    gust: reading(data.gust),
    freezingMin: number(data.freezingMin),
    freezingMax: number(data.freezingMax),
  }];
}

function readStorm(value: unknown): { time: number; code: number }[] {
  const data = record(value);
  const time = number(data?.time);
  const code = number(data?.code);
  return time !== null && code !== null && STORM_CODES.includes(code) ? [{ time, code }] : [];
}

const isDay = (value: unknown): value is string => typeof value === "string" && DAY.test(value);

function readPart(value: unknown): DayPart | undefined {
  const data = record(value);
  const storm = record(data?.storm);
  const levels = list(data?.levels, 3).flatMap(readLevel);
  // Sans étage haut, le milieu passerait pour le point haut.
  if (!data || !storm || !isDay(data.day) || levels.at(-1)?.role !== "high") return undefined;
  return {
    day: data.day,
    levels,
    storm: { hours: list(storm.hours, 25).flatMap(readStorm), known: count(storm.known), expected: count(storm.expected) },
    cape: reading(data.cape),
  };
}

function readDuring(value: unknown): During | undefined {
  const data = record(value);
  const [from, to, missing, expected] = [data?.from, data?.to, data?.missing, data?.expected].map(number);
  // Un compte de trous absent se lirait « complet ».
  return data && from !== null && to !== null && missing !== null && expected !== null ? { from, to, feels: reading(data.feels), missing, expected } : undefined;
}

export function readTop(value: unknown): TopRead | undefined {
  const data = record(value);
  const values = record(data?.values);
  const night = record(values?.night);
  const askedAt = number(data?.askedAt);
  const from = number(night?.from);
  const to = number(night?.to);
  const part = readPart(values);
  if (!data || askedAt === null || from === null || to === null || !night || !part || !isTimezone(values?.timezone)) return undefined;
  const { place, track, day } = data;
  if (typeof place !== "string" || typeof track !== "string" || !isDay(day)) return undefined;
  const more = list(values.more, FORECAST_DAYS).map(readPart);
  // Un jour perdu ferait passer la copie pour complète.
  if (!more.every((found) => found !== undefined)) return undefined;
  const during = readDuring(values.during);
  return {
    askedAt,
    place: place.slice(0, 40),
    track: track.slice(0, 20),
    day,
    values: {
      ...part,
      timezone: values.timezone,
      start: typeof values.start === "string" && CLOCK.test(values.start) ? values.start : "",
      ...(values.basis === "passage" || values.basis === "depart" || values.basis === "sejour" ? { basis: values.basis } : {}),
      ...(more.length ? { more } : {}),
      ...(during ? { during } : {}),
      night: {
        from, to,
        until: typeof night.until === "string" && CLOCK.test(night.until) ? night.until : DEFAULT_START,
        ...(night.cut === true ? { cut: true } : {}),
        expected: count(night.expected),
        missing: count(night.missing),
        freezingMissing: count(night.freezingMissing),
        cloudMissing: count(night.cloudMissing),
        temperatureMin: number(night.temperatureMin),
        temperatureMax: number(night.temperatureMax),
        freezingMin: number(night.freezingMin),
        freezingMax: number(night.freezingMax),
        cloud: number(night.cloud),
      },
    },
  };
}

type Current = Pick<SavedOuting, "main" | "details" | "prep" | "timing" | "rating">;
const sameOuting = ({ main, prep }: Current, top: TopRead) =>
  !!main && !!prep?.place && top.place === pointKey(prep.place) && top.track === trackKey(main.text);

/** Une copie lue pour un autre lieu, une autre trace ou un autre jour n'est plus rendue : le jour montré suit aussi l'horaire. */
export function topStale(outing: Current): boolean {
  const top = readTop(outing.prep?.top);
  if (!top) return false;
  const { date } = outing.details;
  const period = outing.prep?.period;
  const otherDay = date ? date !== top.day : !!period && (top.day < period.from || top.day > period.to);
  if (!sameOuting(outing, top) || otherDay) return true;
  const read = dayParts(top.values).map((part) => part.day);
  const several = severalDays(outing.details.days);
  if (several !== (top.values.basis === "sejour")) return true;
  if (!several) return shownDays(date || top.day, highPassage(outing)).join() !== read.join();
  // Des jours en plus sont dits non couverts ; un jour lu hors de la sortie périme la copie.
  const trip = shownDays(date || top.day, null, parseDays(outing.details.days)!);
  return read.some((day, i) => day !== trip[i]);
}

/** Le lieu ou la trace ont pu changer pendant la lecture : la réponse n'est alors plus la sienne. */
export function withTopRead(outing: SavedOuting, top: TopRead): SavedOuting {
  return outing.prep && sameOuting(outing, top) ? { ...outing, prep: { ...outing.prep, top } } : outing;
}
