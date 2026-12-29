/**
 * Lever, coucher et fin du crépuscule civil, calculés sur l'appareil avec les équations solaires de la NOAA
 * (https://gml.noaa.gov/grad/solcalc/calcdetails.html). Horizon plat : le relief n'est pas pris en compte.
 */
import type { ProfileSample } from "@/shared/trace/profile";
import type { RoadbookRow } from "./checkpoints";
import { describeDate } from "./details";
import { passageRange, passageTime, roundToStep, type Schedule } from "./schedule";
import { buildStages } from "./stages";

const RAD = Math.PI / 180;
/** Distance au zénith du centre du Soleil : réfraction et demi-disque au lever, 6° sous l'horizon au crépuscule civil. */
const HORIZON = 90.833;
const CIVIL = 96;
/** Hors des emprises, au-delà de cet écart avec la longitude, les heures de l'appareil ne sont plus celles du lieu. */
const FAR_HOURS = 3;
/**
 * Emprises où le site couvre la montagne et où l'heure légale est celle de Paris : [sud, nord, ouest, est].
 * Alpes, Pyrénées, Corse, puis Massif central, Vosges et Jura.
 */
const PARIS_AREAS = [[43.4, 48.3, 4.8, 16.6], [41.9, 43.6, -2.2, 3.4], [41.3, 43.1, 8.4, 9.7], [43.4, 49.2, 1.8, 8.3]] as const;
const PARIS = "Europe/Paris";
const parisClock = new Intl.DateTimeFormat("en-GB", { timeZone: PARIS, hourCycle: "h23", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const DEVICE_HOURS = "Ces heures sont celles de ton appareil.";

const inParisArea = (lat: number, lon: number) => PARIS_AREAS.some(([south, north, west, east]) => lat >= south && lat <= north && lon >= west && lon <= east);

export type SunTimes = { rise: Date | null; set: Date | null; dusk: Date | null };

/** Déclinaison (radians) et équation du temps (minutes) à l'instant donné. */
function solar(time: number) {
  const t = (time / 86_400_000 + 2_440_587.5 - 2_451_545) / 36_525;
  const l0 = (280.46646 + t * (36_000.76983 + t * 0.0003032)) % 360;
  const m = (357.52911 + t * (35_999.05029 - 0.0001537 * t)) * RAD;
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const c = Math.sin(m) * (1.914602 - t * (0.004817 + 0.000014 * t)) + Math.sin(2 * m) * (0.019993 - 0.000101 * t) + Math.sin(3 * m) * 0.000289;
  const omega = (125.04 - 1934.136 * t) * RAD;
  const lambda = (l0 + c - 0.00569 - 0.00478 * Math.sin(omega)) * RAD;
  const epsilon = (23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(omega)) * RAD;
  const y = Math.tan(epsilon / 2) ** 2;
  const l = l0 * RAD;
  const equation = (4 / RAD) * (y * Math.sin(2 * l) - 2 * e * Math.sin(m) + 4 * e * y * Math.sin(m) * Math.cos(2 * l) - 0.5 * y * y * Math.sin(4 * l) - 1.25 * e * e * Math.sin(2 * m));
  return { declination: Math.asin(Math.sin(epsilon) * Math.sin(lambda)), equation };
}

/** `side` : -1 le matin, 1 le soir. `null` : le Soleil ne passe pas par cette hauteur ce jour-là. */
function eventAt(midnight: number, lat: number, lon: number, zenith: number, side: -1 | 1): Date | null {
  let time = midnight + (720 - 4 * lon) * 60_000;
  // Deux passes : la seconde reprend la déclinaison à l'heure trouvée.
  for (let pass = 0; pass < 2; pass += 1) {
    const { declination, equation } = solar(time);
    const cos = Math.cos(zenith * RAD) / (Math.cos(lat * RAD) * Math.cos(declination)) - Math.tan(lat * RAD) * Math.tan(declination);
    if (Math.abs(cos) > 1) return null;
    time = midnight + (720 - 4 * lon - equation + (side * 4 * Math.acos(cos)) / RAD) * 60_000;
  }
  return new Date(time);
}

export function sunTimes(day: string, lat: number, lon: number): SunTimes {
  const midnight = Date.parse(`${day}T00:00:00Z`);
  return { rise: eventAt(midnight, lat, lon, HORIZON, -1), set: eventAt(midnight, lat, lon, HORIZON, 1), dusk: eventAt(midnight, lat, lon, CIVIL, 1) };
}

/** Une journée : son point d'arrivée, son départ noté et ses deux durées, pauses comprises. */
export type Day = { point: { name: string; lat: number; lon: number }; start: string; low: number | null; high: number | null };
export type Daylight = { lines: string[]; warnings: string[]; note: string; missing: string | null };

const longDay = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const capital = (text: string) => text.replace(/^./, (first) => first.toLocaleUpperCase("fr-FR"));
const two = (value: number) => String(value).padStart(2, "0");
/** Minutes depuis minuit, à l'heure de Paris ou à celle de l'appareil. */
function minuteOf(at: Date, paris: boolean): number {
  if (!paris) return at.getHours() * 60 + at.getMinutes() + at.getSeconds() / 60;
  const [hours, minutes, seconds] = parisClock.format(at).split(":").map(Number);
  return hours * 60 + minutes + seconds / 60;
}
const clockOf = (minutes: number) => `${Math.floor(minutes / 60) % 24} h ${two(minutes % 60)}`;

export const DAYLIGHT_NOTE = "Heures calculées pour un horizon plat : en montagne, le soleil peut disparaître bien plus tôt et apparaître bien plus tard.";
const NO_DATE = "Note une date pour voir le lever et le coucher du soleil.";
const ELSEWHERE = "Lever et coucher non calculés : l’heure de ton appareil n’est pas celle de ce lieu.";

type Outing = { samples: ProfileSample[]; rows: RoadbookRow[]; days: number; nights: string[]; starts: string[]; start: string; schedule: Schedule | null };

/** Les journées à éclairer. Tant que les nuits ne découpent pas la trace, aucune arrivée n'est comparée. */
export function outingDays({ samples, rows, days, nights, starts, start, schedule }: Outing): Day[] {
  const last = rows.at(-1);
  if (!last) return [];
  const point = (index: number, name: string) => ({ name, lat: samples[index].lat, lon: samples[index].lon });
  if (days === 1) return [{ point: point(last.index, last.name), start, low: schedule?.lowTotalMinutes ?? null, high: schedule?.totalMinutes ?? null }];
  const stages = buildStages(rows, nights);
  if (stages.length !== days) return Array.from({ length: days }, () => ({ point: point(last.index, last.name), start: "", low: null, high: null }));
  return stages.map((stage, i) => ({ point: point(stage.endIndex, stage.to), start: starts[i] ?? "", low: stage.minutesLow, high: stage.minutes }));
}

/** Ne dit rien quand l'arrivée estimée tombe avant le coucher : ce ne serait pas une information, mais un accord. */
function warningOf({ start, low, high }: Day, { set, dusk }: SunTimes, paris: boolean): string | null {
  const departure = passageTime(start, 0);
  if (!departure || low === null || high === null || !set || !dusk) return null;
  const begin = Number(start.slice(0, 2)) * 60 + Number(start.slice(3));
  const arrival = roundToStep(begin + high);
  const sunset = Math.round(minuteOf(set, paris));
  const civil = Math.round(minuteOf(dusk, paris));
  // Parti de nuit : comparer une arrivée du lendemain au soir de la veille ne dirait rien.
  if (begin > civil) return `Départ noté après la fin du crépuscule civil (${clockOf(civil)}).`;
  if (arrival > civil) return `La durée la plus longue arrive après la fin du crépuscule civil (${clockOf(civil)}).`;
  if (arrival <= sunset) return null;
  return `Arrivée estimée ${passageRange(start, low, high)!.text}. Le coucher du soleil est à ${clockOf(sunset)} : la durée la plus longue arrive ${arrival - sunset} min après.`;
}

export function daylight(date: string, days: Day[]): Daylight {
  const none = (missing: string): Daylight => ({ lines: [], warnings: [], note: "", missing });
  if (!describeDate(date, "")) return none(NO_DATE);
  const found: Daylight = { lines: [], warnings: [], note: DAYLIGHT_NOTE, missing: null };
  for (const [i, entry] of days.entries()) {
    const current = new Date(Date.parse(`${date}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10);
    const paris = inParisArea(entry.point.lat, entry.point.lon);
    if (!paris) {
      if (Math.abs(entry.point.lon / 15 + new Date(`${current}T12:00:00`).getTimezoneOffset() / 60) > FAR_HOURS) return none(ELSEWHERE);
      found.note = `${DAYLIGHT_NOTE} ${DEVICE_HOURS}`;
    }
    const times = sunTimes(current, entry.point.lat, entry.point.lon);
    if (!times.rise || !times.set || !times.dusk) continue;
    const at = (value: Date) => clockOf(Math.round(minuteOf(value, paris)));
    found.lines.push(`${capital(longDay.format(new Date(`${current}T00:00:00Z`)))}, au point ${entry.point.name} : lever ${at(times.rise)}, coucher ${at(times.set)}, fin du crépuscule civil ${at(times.dusk)}.`);
    const warning = warningOf(entry, times, paris);
    if (warning) found.warnings.push(days.length > 1 ? `Jour ${i + 1} : ${warning.replace(/^./, (first) => first.toLocaleLowerCase("fr-FR"))}` : warning);
  }
  return found;
}
