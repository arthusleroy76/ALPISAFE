/**
 * Ce que la prévision d'un point écrit, lu sans rien juger : phénomènes écrits par le modèle, extrêmes avec leur heure,
 * jour affiché selon la date de la sortie, écart entre deux heures et alertes. Aucun seuil de vent, de froid ou de neige.
 */
import { fr } from "@/shared/i18n/fr";
import {
  compass, formatAmount, formatWhole, groupByDay, isStale, roundPoint, upcoming, weatherLabel, type Day, type Forecast, type Hour, type Point,
} from "./forecast";
import { zonedTime, type PassageInput, type PassageRow } from "./passage";

const HOUR_S = 3600;

export type RequestStep = "idle" | "asking" | "busy" | "failed";
export type Passage = { input: PassageInput; rows: PassageRow[] };
export type ShownLike = { forecast: Forecast; askedAt: number; point: Point };

/** Le même point au sens de la demande envoyée : mêmes coordonnées arrondies. */
export const samePoint = (a: Point, b: Point) => {
  const [x, y] = [roundPoint(a), roundPoint(b)];
  return x.lat === y.lat && x.lng === y.lng;
};

const parts = (time: number, timeZone: string) => {
  const format = new Intl.DateTimeFormat("fr-FR", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });
  return Object.fromEntries(format.formatToParts(time * 1000).map((p) => [p.type, p.value])) as Record<"year" | "month" | "day" | "hour", string>;
};
/** « 8 h » : l'heure du point, sans zéro devant. */
export const shortHour = (time: number, timeZone: string) => `${Number(parts(time, timeZone).hour)} h`;
const dayOf = (time: number, timeZone: string) => {
  const p = parts(time, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
};

/** Une date « AAAA-MM-JJ » qui existe vraiment. */
export const isDate = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return !!match && new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))).toISOString().slice(0, 10) === value;
};
/** « 06/07 » depuis « 2030-07-06 ». */
export const shortDate = (key: string) => `${key.slice(8, 10)}/${key.slice(5, 7)}`;
/** « samedi 6 juillet » depuis « 2030-07-06 ». */
export const longDate = (key: string) => {
  const [year, month, day] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" })
    .format(new Date(Date.UTC(year, month - 1, day, 12))).replace(/ 1 (?=\D)/, " 1er ");
};

/* Phénomènes */

export type Phenomenon = { code: number; label: string; from: number; to: number };
/** Précipitation, brouillard ou orage : les codes météo à partir de 45 (les codes 0 à 3 décrivent le ciel). */
const isPhenomenon = (code: number | null): code is number => code !== null && code >= 45;

export function phenomena(hours: Hour[]): Phenomenon[] {
  const found: Phenomenon[] = [];
  for (const hour of [...hours].sort((a, b) => a.time - b.time)) {
    if (!isPhenomenon(hour.code)) continue;
    const last = found.at(-1);
    if (last && last.code === hour.code && hour.time - last.to === HOUR_S) last.to = hour.time;
    else found.push({ code: hour.code, label: weatherLabel(hour.code) ?? "", from: hour.time, to: hour.time });
  }
  return found;
}

/** « de 8 h à 14 h » ou « à 8 h ». */
export function rangeText(from: number, to: number, timeZone: string) {
  if (from === to) return fr.weather.range.at(shortHour(from, timeZone));
  const next = dayOf(to, timeZone) !== dayOf(from, timeZone);
  return fr.weather.range.between(shortHour(from, timeZone), shortHour(to, timeZone), next);
}
export const phenomenonText = (p: Phenomenon, timeZone: string) => `${p.label}, ${rangeText(p.from, p.to, timeZone)}`;

/* Heures de la sortie */

export type OutingWindow = { from: number; to: number };

/** Départ à arrivée estimés : seulement avec une date, une heure de départ valable, un seul jour et au moins un horaire. */
export function outingWindow(timeZone: string, passage: Passage | null): OutingWindow | null {
  if (!passage || passage.input.severalDays) return null;
  const { date, start } = passage.input;
  const from = zonedTime(date, start, 0, timeZone);
  const minutes = passage.rows.flatMap((row) => (row.minutes === null ? [] : [row.minutes]));
  if (from === null || !minutes.length) return null;
  const to = zonedTime(date, start, Math.max(0, ...minutes), timeZone);
  return to === null ? null : { from, to };
}

/** Les heures de prévision les plus proches du départ, de l'arrivée et de ce qui est entre les deux ; toutes sans fenêtre. */
export function outingHours(hours: Hour[], window: OutingWindow | null): Hour[] {
  if (!window) return hours;
  const first = Math.round(window.from / HOUR_S) * HOUR_S;
  const last = Math.round(window.to / HOUR_S) * HOUR_S;
  return hours.filter((hour) => hour.time >= first && hour.time <= last);
}

/** Heures de la sortie que la prévision ne donne pas : déjà passées, ou au-delà de sa portée. */
export function uncoveredHours(hours: Hour[], window: OutingWindow): number {
  const expected = Math.round(window.to / HOUR_S) - Math.round(window.from / HOUR_S) + 1;
  return Math.max(0, expected - outingHours(hours, window).length);
}

/* Extrêmes */

/** `missing` : heures sans donnée parmi celles lues. Rien n'est complété. */
export type Extreme = { value: number | null; time: number | null; missing: number };
export type Total = { value: number | null; missing: number };

function extreme(hours: Hour[], key: "temperature" | "gusts" | "freezing", direction: "min" | "max"): Extreme {
  let best: Extreme = { value: null, time: null, missing: 0 };
  for (const hour of hours) {
    const value = hour[key];
    if (value === null) best.missing += 1;
    else if (best.value === null || (direction === "min" ? value < best.value : value > best.value)) best = { ...best, value, time: hour.time };
  }
  return best;
}
function total(hours: Hour[], key: "precipitation" | "snowfall"): Total {
  let sum = 0;
  let missing = 0;
  for (const hour of hours) {
    if (hour[key] === null) missing += 1;
    else sum += hour[key];
  }
  return { value: missing === hours.length ? null : Math.round(sum * 1000) / 1000, missing };
}

export function extremes(hours: Hour[]) {
  return {
    count: hours.length,
    lowestTemperature: extreme(hours, "temperature", "min"),
    strongestGust: extreme(hours, "gusts", "max"),
    lowestFreezing: extreme(hours, "freezing", "min"),
    highestFreezing: extreme(hours, "freezing", "max"),
    precipitation: total(hours, "precipitation"),
    snowfall: total(hours, "snowfall"),
  };
}

/* Jour affiché */

export type PickedDay = { key: string; date: string } | null;
export type DayView =
  | { status: "empty" }
  | { status: "outside"; date: string }
  | { status: "shown"; day: Day; relation: "outing" | "other" | "no-date" };

/** La date de la sortie choisit le jour ; le choix de la personne ne vaut que pour la date avec laquelle il a été fait. */
export function viewDay(days: Day[], outingDate: string, picked: PickedDay): DayView {
  if (!days.length) return { status: "empty" };
  const known = isDate(outingDate);
  const date = known ? outingDate : "";
  const pick = picked && picked.date === date ? days.find((day) => day.key === picked.key) : undefined;
  if (!known) return { status: "shown", day: pick ?? days[0], relation: "no-date" };
  if (pick) return { status: "shown", day: pick, relation: pick.key === date ? "outing" : "other" };
  const day = days.find((d) => d.key === date);
  return day ? { status: "shown", day, relation: "outing" } : { status: "outside", date };
}

/* Écart entre deux heures */

export type DeltaId = "code" | "temperature" | "wind" | "gusts" | "precipitation" | "snowfall" | "freezing" | "cloud";
export type Delta = { id: DeltaId; text: string };

const NUMBERS: { id: Exclude<DeltaId, "code">; key: "temperature" | "wind" | "gusts" | "precipitation" | "snowfall" | "freezing" | "cloud"; decimals: 0 | 1 }[] = [
  { id: "temperature", key: "temperature", decimals: 0 },
  { id: "wind", key: "wind", decimals: 0 },
  { id: "gusts", key: "gusts", decimals: 0 },
  { id: "precipitation", key: "precipitation", decimals: 1 },
  { id: "snowfall", key: "snowfall", decimals: 1 },
  { id: "freezing", key: "freezing", decimals: 0 },
  { id: "cloud", key: "cloud", decimals: 0 },
];

/** Valeur écrite avec son unité, « n. f. » quand elle manque. */
export function writtenValue(id: DeltaId, hour: Hour): string {
  switch (id) {
    case "code": return weatherLabel(hour.code) ?? formatWhole(null);
    case "temperature": return hour.temperature === null ? formatWhole(null) : `${formatWhole(hour.temperature)} °C`;
    case "wind": return hour.wind === null ? formatWhole(null) : `${compass(hour.direction) ? `${compass(hour.direction)} ` : ""}${formatWhole(hour.wind)} km/h`;
    case "gusts": return hour.gusts === null ? formatWhole(null) : `${formatWhole(hour.gusts)} km/h`;
    case "precipitation": return formatAmount(hour.precipitation, "mm");
    case "snowfall": return formatAmount(hour.snowfall, "cm");
    case "freezing": return hour.freezing === null ? formatWhole(null) : `${formatWhole(hour.freezing)} m`;
    case "cloud": return hour.cloud === null ? formatWhole(null) : `${formatWhole(hour.cloud)} %`;
  }
}

const tenth = (value: number) => Math.round(value * 10) / 10;

/** Chaque valeur de l'heure choisie, avec l'écart de ce qui est affiché (valeurs arrondies) avec l'heure choisie avant. */
export function hourDeltas(current: Hour, before: Hour, timeZone: string): Delta[] {
  const was = shortHour(before.time, timeZone);
  const now = shortHour(current.time, timeZone);
  const texts = fr.weather.delta;
  const deltas: Delta[] = [];
  const code = { current: weatherLabel(current.code), before: weatherLabel(before.code) };
  deltas.push({
    id: "code",
    text: code.current === null || code.before === null
      ? texts.missingValue(texts.labels.code, writtenValue("code", current), now, code.current === null ? null : was)
      : code.current === code.before ? texts.same(texts.labels.code, code.current, was) : texts.changed(texts.labels.code, code.current, was, code.before),
  });
  for (const { id, key, decimals } of NUMBERS) {
    const a = current[key];
    const b = before[key];
    const written = writtenValue(id, current);
    if (a === null || b === null) {
      deltas.push({ id, text: texts.missingValue(texts.labels[id], written, now, a === null ? null : was) });
      continue;
    }
    const round = (value: number) => (decimals === 0 ? Math.round(value) : tenth(value));
    const diff = tenth(round(a) - round(b));
    if (diff === 0) deltas.push({ id, text: texts.same(texts.labels[id], written, was) });
    else {
      const size = Math.abs(diff).toLocaleString("fr-FR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
      deltas.push({ id, text: texts.gap(texts.labels[id], written, size, diff > 0, was) });
    }
  }
  return deltas;
}

/* Alertes */

export type Notice = { id: string; text: string };
export type NoticeInput = {
  step: RequestStep;
  shown: ShownLike | null;
  point: Point | null;
  now: number;
  /** « AAAA-MM-JJ » de la sortie, vide quand elle n'est pas notée. */
  outingDate: string;
  passage: Passage | null;
};

/**
 * Les alertes très courtes de la prévision : panne, quota, prévision ancienne, d'un autre point, date hors prévision,
 * phénomènes écrits pour les heures de la sortie. Aucune alerte tant que rien n'a été demandé.
 */
export function weatherNotices({ step, shown, point, now, outingDate, passage }: NoticeInput): Notice[] {
  const texts = fr.weather.notices;
  const notices: Notice[] = [];
  if (step === "busy") notices.push({ id: "busy", text: texts.busy });
  if (step === "failed") notices.push({ id: "failed", text: texts.failed });
  if (!shown) return notices;

  const current = !!point && samePoint(shown.point, point);
  if (point && !current) notices.push({ id: "other-point", text: texts.otherPoint });
  if (isStale(shown.askedAt, now)) notices.push({ id: "stale", text: texts.stale });

  const { timezone } = shown.forecast;
  const hours = upcoming(shown.forecast.hours, now);
  const days = groupByDay(hours, timezone);
  if (!days.length) notices.push({ id: "over", text: texts.over });
  else if (isDate(outingDate) && !days.some((day) => day.key === outingDate)) {
    notices.push({ id: "outside", text: texts.outside(shortDate(outingDate), shortDate(days[0].key), shortDate(days[days.length - 1].key)) });
  }

  const window = outingWindow(timezone, passage);
  if (current && window && days.some((day) => day.key === outingDate)) {
    const missing = uncoveredHours(hours, window);
    if (missing) notices.push({ id: "partial", text: texts.partial(missing) });
    // Tous ensemble : en citer un seul, le premier, pourrait cacher un phénomène plus fort plus tard.
    const found = phenomena(outingHours(hours, window));
    if (found.length) {
      const labels = [...new Set(found.map((phenomenon) => phenomenon.label.toLocaleLowerCase("fr-FR")))];
      notices.push({ id: "phenomenon", text: texts.phenomena(rangeText(found[0].from, found[found.length - 1].to, timezone), labels.join(", ")) });
    }
  }
  return notices;
}
