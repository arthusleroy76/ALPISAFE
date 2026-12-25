import type { TrackSegment } from "@/shared/gpx/types";
import { buildProfile } from "@/shared/trace/profile";
import { climbAlong } from "@/shared/trace/stats";

/** Vitesses de marche : à plat (km/h), en montée et en descente (mètres de dénivelé par heure). */
export type Pace = { flatKmH: number; ascentMH: number; descentMH: number };

/** Valeurs de la norme DIN 33466, reprise par les clubs alpins pour la randonnée. */
export const DEFAULT_PACE: Pace = { flatKmH: 4, ascentMH: 300, descentMH: 500 };
export const PACE_LIMITS: Record<keyof Pace, [number, number]> = { flatKmH: [1, 8], ascentMH: [50, 1500], descentMH: [50, 2500] };
export const PAUSE_LIMITS: [number, number] = [0, 720];

const STEP_MIN = 5;

/**
 * Temps de marche en minutes : on calcule le temps à plat et le temps vertical (montée et descente
 * additionnées), puis on prend le plus grand des deux et la moitié du plus petit.
 */
export function walkingMinutes(distanceM: number, ascentM: number, descentM: number, pace: Pace): number {
  const flat = (distanceM / 1000 / pace.flatKmH) * 60;
  const vertical = (ascentM / pace.ascentMH + descentM / pace.descentMH) * 60;
  return Math.max(flat, vertical) + Math.min(flat, vertical) / 2;
}

export type Schedule = {
  walkMinutes: number;
  pauseMinutes: number;
  totalMinutes: number;
  /** Minutes écoulées depuis le départ au point d'indice donné, pauses réparties au prorata de la marche. */
  minutesAt: (index: number) => number;
};

/** Horaire estimé le long de la trace, ou `null` quand le fichier n'a pas d'altitude. */
export function buildSchedule(segments: TrackSegment[], pace: Pace, pauseMinutes: number): Schedule | null {
  if (!segments.some((segment) => segment.points.some((point) => point.ele !== null))) return null;
  const samples = buildProfile(segments);
  const climbs = climbAlong(segments);
  const walkAt = (i: number) => walkingMinutes(samples[i].d, climbs[i].ascentM, climbs[i].descentM, pace);
  const walkMinutes = samples.length ? walkAt(samples.length - 1) : 0;
  const stretch = walkMinutes > 0 ? 1 + pauseMinutes / walkMinutes : 1;
  return {
    walkMinutes,
    pauseMinutes,
    totalMinutes: walkMinutes + pauseMinutes,
    minutesAt: (index) => walkAt(index) * stretch,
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

export function estimate(segments: TrackSegment[], timing: Timing): Estimate {
  const flatKmH = parseAmount(timing.pace.flatKmH, PACE_LIMITS.flatKmH);
  const ascentMH = parseAmount(timing.pace.ascentMH, PACE_LIMITS.ascentMH);
  const descentMH = parseAmount(timing.pace.descentMH, PACE_LIMITS.descentMH);
  const pause = timing.pause.trim() === "" ? 0 : parseAmount(timing.pause, PAUSE_LIMITS);
  if (flatKmH === null || ascentMH === null || descentMH === null || pause === null) return { status: "invalid" };
  const schedule = buildSchedule(segments, { flatKmH, ascentMH, descentMH }, pause);
  return schedule ? { status: "ok", schedule } : { status: "no-elevation" };
}
