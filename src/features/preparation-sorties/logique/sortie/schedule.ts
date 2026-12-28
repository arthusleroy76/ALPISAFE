import type { TrackSegment } from "@/shared/gpx/types";
import { buildProfile, type ProfileSample } from "@/shared/trace/profile";
import { climbAlong, type Climb } from "@/shared/trace/stats";
import type { ActivityId } from "./rating";

/** Vitesses de marche : à plat (km/h), en montée et en descente (mètres de dénivelé par heure). */
export type Pace = { flatKmH: number; ascentMH: number; descentMH: number };

/** Valeurs de la norme DIN 33466, reprise par le Club alpin allemand pour la randonnée. */
export const DEFAULT_PACE: Pace = { flatKmH: 4, ascentMH: 300, descentMH: 500 };
export const PACE_LIMITS: Record<keyof Pace, [number, number]> = { flatKmH: [1, 8], ascentMH: [50, 1500], descentMH: [50, 2500] };
export const PAUSE_LIMITS: [number, number] = [0, 720];

/** Règle d'hiver du Club alpin allemand : « 300-400 Höhenmeter im Aufstieg und 4-5 Kilometer » par heure. */
const WINTER_FAST: Pace = { flatKmH: 5, ascentMH: 400, descentMH: 500 };
const WINTER_SLOW: Pace = { flatKmH: 4, ascentMH: 300, descentMH: 500 };
/** swisstopo : 15 min par km, par 100 m de montée et par 200 m de descente, additionnées. */
const SWISSTOPO: Pace = { flatKmH: 4, ascentMH: 400, descentMH: 800 };

const STEP_MIN = 5;

/**
 * Temps de marche en minutes d'une montée ou d'une descente : le plus grand du temps à plat et du temps
 * vertical, plus la moitié du plus petit. Pour une trace qui monte et descend, passer par `buildSchedule` :
 * appliquée aux totaux, la règle raccourcit l'horaire.
 */
export function walkingMinutes(distanceM: number, ascentM: number, descentM: number, pace: Pace): number {
  const flat = (distanceM / 1000 / pace.flatKmH) * 60;
  const vertical = (ascentM / pace.ascentMH + descentM / pace.descentMH) * 60;
  return Math.max(flat, vertical) + Math.min(flat, vertical) / 2;
}

/** `marche` : la règle de marche seule. `tes-vitesses` : des vitesses changées, qui passent avant toute règle. */
export type Rule = "marche" | "randonnee" | "ski" | "tes-vitesses";
export type Range = { low: number; high: number };

export type Schedule = {
  rule: Rule;
  /** Durée la plus longue des deux quand la règle en donne deux : c'est elle que lit l'heure limite. */
  walkMinutes: number;
  lowWalkMinutes: number;
  /** Marche des montées et marche des descentes, sans les pauses. */
  up: Range;
  down: Range;
  pauseMinutes: number;
  totalMinutes: number;
  lowTotalMinutes: number;
  /** Minutes écoulées depuis le départ au point d'indice donné, pauses réparties au prorata de la marche. */
  minutesAt: (index: number) => number;
  lowMinutesAt: (index: number) => number;
  /** Les mêmes minutes pour chaque règle à part : la durée d'une étape se soustrait d'une règle à elle-même. */
  ruleMinutesAt: (index: number) => number[];
};

export function ruleOf(activity: ActivityId | "", pace: Pace): Rule {
  if (pace.flatKmH !== DEFAULT_PACE.flatKmH || pace.ascentMH !== DEFAULT_PACE.ascentMH || pace.descentMH !== DEFAULT_PACE.descentMH) return "tes-vitesses";
  return activity === "ski" || activity === "randonnee" ? activity : "marche";
}

const summed = (distanceM: number, climbM: number, climbMH: number) => (distanceM / 1000 / SWISSTOPO.flatKmH + climbM / climbMH) * 60;

/** Temps de la montée et de la descente déjà parcourues, pour chaque règle retenue (une ou deux). */
function byRule(rule: Rule, pace: Pace, upM: number, downM: number, { ascentM, descentM }: Climb): Array<{ up: number; down: number }> {
  if (rule === "ski") {
    // La descente vaut le tiers du temps qu'il faudrait pour la remonter : sur un aller-retour, le tiers de la montée.
    return [WINTER_FAST, WINTER_SLOW].map((winter) => ({ up: walkingMinutes(upM, ascentM, 0, winter), down: walkingMinutes(downM, descentM, 0, winter) / 3 }));
  }
  const walked = { up: walkingMinutes(upM, ascentM, 0, pace), down: walkingMinutes(downM, 0, descentM, pace) };
  if (rule !== "randonnee") return [walked];
  return [walked, { up: summed(upM, ascentM, SWISSTOPO.ascentMH), down: summed(downM, descentM, SWISSTOPO.descentMH) }];
}

type Slope = "up" | "down" | "flat";

/**
 * Distance parcourue en montée et en descente à chaque point. Un replat compte avec la pente qui suit,
 * ou avec la dernière en fin de trace.
 */
function distanceByDirection(samples: ProfileSample[], climbs: Climb[]): Array<{ upM: number; downM: number }> {
  const slopes = climbs.map((climb, i): Slope => {
    if (i > 0 && climb.descentM > climbs[i - 1].descentM) return "down";
    return i > 0 && climb.ascentM > climbs[i - 1].ascentM ? "up" : "flat";
  });
  let coming: Slope = slopes.filter((slope) => slope !== "flat").at(-1) ?? "flat";
  for (let i = slopes.length - 1; i > 0; i -= 1) {
    if (slopes[i] === "flat") slopes[i] = coming;
    else coming = slopes[i];
  }
  let upM = 0;
  let downM = 0;
  return samples.map((sample, i) => {
    const stepM = i === 0 ? 0 : sample.d - samples[i - 1].d;
    if (slopes[i] === "down") downM += stepM;
    else upM += stepM;
    return { upM, downM };
  });
}

/** Horaire estimé le long de la trace, ou `null` quand le fichier n'a pas d'altitude. */
export function buildSchedule(segments: TrackSegment[], pace: Pace, pauseMinutes: number, activity: ActivityId | "" = ""): Schedule | null {
  if (!segments.some((segment) => segment.points.some((point) => point.ele !== null))) return null;
  const samples = buildProfile(segments);
  const climbs = climbAlong(segments);
  const distances = distanceByDirection(samples, climbs);
  const rule = ruleOf(activity, pace);
  const at = (i: number) => byRule(rule, pace, distances[i].upM, distances[i].downM, climbs[i]);
  const end = samples.length ? at(samples.length - 1) : [{ up: 0, down: 0 }];
  const range = (values: number[]): Range => ({ low: Math.min(...values), high: Math.max(...values) });
  const up = range(end.map((time) => time.up));
  const down = range(end.map((time) => time.down));
  const walk = { low: up.low + down.low, high: up.high + down.high };
  const stretch = (walked: number) => (walked > 0 ? 1 + pauseMinutes / walked : 1);
  const along = (bound: keyof Range) => (index: number) => {
    const here = at(index);
    return (range(here.map((time) => time.up))[bound] + range(here.map((time) => time.down))[bound]) * stretch(walk[bound]);
  };
  return {
    rule,
    walkMinutes: walk.high,
    lowWalkMinutes: walk.low,
    up,
    down,
    pauseMinutes,
    totalMinutes: walk.high + pauseMinutes,
    lowTotalMinutes: walk.low + pauseMinutes,
    minutesAt: along("high"),
    lowMinutesAt: along("low"),
    ruleMinutesAt: (index) => at(index).map((time, i) => (time.up + time.down) * stretch(end[i].up + end[i].down)),
  };
}

export const roundToStep = (minutes: number) => Math.round(minutes / STEP_MIN) * STEP_MIN;
const two = (value: number) => String(value).padStart(2, "0");

/** Durée arrondie à 5 minutes : un horaire estimé n'est pas précis à la minute. */
export function formatDuration(minutes: number): string {
  const rounded = roundToStep(minutes);
  if (rounded < STEP_MIN) return "moins de 5 min";
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${two(rest)}`;
}

/** Heure de passage pour un départ « HH:MM », arrondie à 5 minutes. */
export function passageTime(start: string, minutes: number): { clock: string; nextDays: number } | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(start);
  if (!match) return null;
  const at = roundToStep(Number(match[1]) * 60 + Number(match[2]) + minutes);
  return { clock: `${Math.floor(at / 60) % 24} h ${two(at % 60)}`, nextDays: Math.floor(at / 1440) };
}

/** « entre X et Y » ; « environ X » quand l'arrondi confond deux durées différentes. */
export function durationRange(low: number, high: number): string {
  const [a, b] = [formatDuration(low), formatDuration(high)];
  return a !== b ? `entre ${a} et ${b}` : low === high ? b : `environ ${b}`;
}

/** Heure de passage entre les deux durées ; `nextDays` est celui de la plus longue. */
export function passageRange(start: string, low: number, high: number): { text: string; nextDays: number } | null {
  const [a, b] = [passageTime(start, low), passageTime(start, high)];
  if (!a || !b) return null;
  const same = a.clock === b.clock && a.nextDays === b.nextDays;
  return { text: same ? `vers ${b.clock}` : `entre ${a.clock} et ${b.clock}`, nextDays: b.nextDays };
}

/** Nombre saisi (virgule acceptée) dans ses bornes, sinon `null` : on ne corrige rien en silence. */
export function parseAmount(raw: string, [min, max]: [number, number]): number | null {
  const value = raw.trim() === "" ? Number.NaN : Number(raw.trim().replace(",", "."));
  return Number.isFinite(value) && value >= min && value <= max ? value : null;
}

/** Ce que la personne a saisi, tel quel : rien n'est corrigé dans son dos. */
export type Timing = { start: string; pause: string; pace: Record<keyof Pace, string> };

export const DEFAULT_TIMING: Timing = {
  start: "",
  pause: "",
  pace: { flatKmH: String(DEFAULT_PACE.flatKmH), ascentMH: String(DEFAULT_PACE.ascentMH), descentMH: String(DEFAULT_PACE.descentMH) },
};

export type Estimate = { status: "ok"; schedule: Schedule } | { status: "invalid" } | { status: "no-elevation" };

export function estimate(segments: TrackSegment[], timing: Timing, activity: ActivityId | "" = ""): Estimate {
  const flatKmH = parseAmount(timing.pace.flatKmH, PACE_LIMITS.flatKmH);
  const ascentMH = parseAmount(timing.pace.ascentMH, PACE_LIMITS.ascentMH);
  const descentMH = parseAmount(timing.pace.descentMH, PACE_LIMITS.descentMH);
  const pause = timing.pause.trim() === "" ? 0 : parseAmount(timing.pause, PAUSE_LIMITS);
  if (flatKmH === null || ascentMH === null || descentMH === null || pause === null) return { status: "invalid" };
  const schedule = buildSchedule(segments, { flatKmH, ascentMH, descentMH }, pause, activity);
  return schedule ? { status: "ok", schedule } : { status: "no-elevation" };
}
