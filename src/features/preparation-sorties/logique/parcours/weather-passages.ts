/**
 * La prévision aux altitudes de la trace, relue aux heures de passage estimées. Aucune demande de plus :
 * la réponse est celle des étages. Sans interpolation ni correction ; l'étage le plus proche en altitude est lu.
 */
import type { LevelForecast, LevelHour, LevelsForecast } from "@/features/meteo-avalanches/meteo/logique/levels";
import { zonedTime } from "@/features/meteo-avalanches/meteo/logique/passage";
import { between, roadbook, type RoadbookRow } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { shiftDay, shownStarts } from "@/features/preparation-sorties/logique/sortie/departs";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { estimate, roundToStep } from "@/features/preparation-sorties/logique/sortie/schedule";
import { parseGpx } from "@/shared/gpx/parse";
import { buildProfile, type ProfileSample } from "@/shared/trace/profile";
import { haversineM } from "@/shared/trace/stats";
import { LINES_MAX, passagesKey, passagesNeed, type Need, type PassageLine, type Passages } from "./passages-stored";
import { STORM_CODES } from "./weather-top";

const HOUR = 3600;

/**
 * Instants de `from` à `to` ; cumuls, rafales et codes, donnés pour l'heure écoulée, de `from` + 1 h à `end`.
 * `origin` : une heure de la prévision. Ses heures sont celles du lieu, qui ne tombent pas toujours sur une heure UTC.
 */
export function passageHours(a: number, b: number, origin = 0) {
  const from = origin + Math.floor((a - origin) / HOUR) * HOUR;
  const to = origin + Math.ceil((b - origin) / HOUR) * HOUR;
  return { from, to, end: Math.max(to, from + HOUR) };
}

/** À égalité d'écart, l'étage le plus haut. */
export function nearestLevel(levels: LevelForecast[], altitude: number): LevelForecast {
  const off = (entry: LevelForecast) => Math.abs(entry.level.elevation - altitude);
  return levels.reduce((best, entry) => (off(entry) < off(best) || (off(entry) === off(best) && entry.level.elevation > best.level.elevation) ? entry : best));
}

const known = (hours: LevelHour[], key: keyof LevelHour) => hours.map((hour) => hour[key]).filter((value): value is number => typeof value === "number");
const most = (found: number[]) => (found.length ? Math.max(...found) : null);

type Stop = { row: RoadbookRow; base: PassageLine["base"]; low: number; high: number };

function lineOf({ row, base, low, high }: Stop, day: number, departureAt: number, samples: ProfileSample[], forecast: LevelsForecast): PassageLine {
  // Le départ noté tel quel ; les passages au pas de l'horaire, comme l'heure affichée partout ailleurs.
  const instant = (minutes: number) => (minutes === 0 ? departureAt : roundToStep(departureAt / 60 + minutes) * 60);
  const [a, b] = [instant(low), instant(high)];
  const { from, to, end } = passageHours(a, b, forecast.times[0]);
  const ids = row.checkpoints.map((point) => point.id);
  const name = base && ids.length ? [base, ...row.checkpoints.map((point) => point.name)].join(" · ") : base || row.name;
  const line = { day, base, ids, name, a, b, from, to, alt: row.ele };
  if (row.ele === null) return { ...line, level: null, away: null, values: null, holes: null, gap: "altitude" };
  const entry = nearestLevel(forecast.levels, row.ele);
  const { role, lat, lng, elevation } = entry.level;
  const read = {
    ...line,
    level: { role: role as "low" | "mid" | "high", elevation },
    away: Math.round(haversineM(samples[row.index], { lat, lon: lng })),
  };
  const first = forecast.times.indexOf(from);
  const count = (end - from) / HOUR + 1;
  // Une plage couverte en partie ne dit rien : ses extrêmes passeraient pour ceux du passage.
  if (first < 0 || forecast.times[first + count - 1] !== end) return { ...read, values: null, holes: null, gap: "hors" };
  const hours = entry.hours.slice(first, first + count);
  const instants = hours.slice(0, (to - from) / HOUR + 1);
  const sums = hours.slice(1);
  const temperatures = known(instants, "temperature");
  const codes = known(sums, "code");
  const storms = codes.filter((code) => STORM_CODES.includes(code));
  return {
    ...read,
    values: {
      tMin: temperatures.length ? Math.min(...temperatures) : null,
      tMax: most(temperatures),
      wind: most(known(instants, "wind")),
      gust: most(known(sums, "gusts")),
      rain: most(known(sums, "precipitation")),
      snow: most(known(sums, "snowfall")),
      storm: storms.some((code) => code === 96 || code === 99) ? 96 : storms.length ? 95 : codes.length ? 0 : null,
    },
    holes: {
      t: instants.length - temperatures.length,
      w: instants.length - known(instants, "wind").length,
      g: sums.length - known(sums, "gusts").length,
      p: sums.length - known(sums, "precipitation").length,
      s: sums.length - known(sums, "snowfall").length,
      c: sums.length - codes.length,
    },
  };
}

type Planned = Pick<SavedOuting, "main" | "details" | "timing" | "dayStarts" | "rating" | "checkpoints" | "nights">;

export function buildPassages(outing: Planned, forecast: LevelsForecast): { status: "ok"; passages: Passages } | { status: Need } {
  const need = passagesNeed(outing);
  if (need) return { status: need };
  let segments;
  try {
    segments = parseGpx(outing.main!.text).segments;
  } catch {
    return { status: "no-schedule" };
  }
  const result = estimate(segments, outing.timing, outing.rating.activity);
  if (result.status !== "ok") return { status: "no-schedule" };
  const rows = roadbook(segments, outing.checkpoints, result.schedule);
  const samples = buildProfile(segments);
  const days = parseDays(outing.details.days)!;
  const nights = days > 1 ? rows.slice(1, -1).filter((row) => outing.nights.includes(row.key)) : [];
  const bounds = [rows[0], ...nights, rows[rows.length - 1]];
  if (bounds.length - 1 !== days) return { status: "no-nights" };

  const starts = shownStarts(outing);
  const lines: PassageLine[] = [];
  const unstarted: number[] = [];
  for (let day = 1; day <= days; day += 1) {
    const departureAt = zonedTime(shiftDay(outing.details.date, day - 1), starts[day - 1] ?? "", 0, forecast.timezone);
    if (departureAt === null) {
      unstarted.push(day);
      continue;
    }
    const first = bounds[day - 1];
    const stage = rows.slice(rows.indexOf(first), rows.indexOf(bounds[day]) + 1);
    stage.forEach((row, i) => {
      // Une journée : les durées de la feuille de route. Plusieurs : règle par règle depuis le départ de l'étape.
      const { minutes, minutesLow } = i === 0 ? { minutes: 0, minutesLow: 0 } : days === 1 ? row : between(first.byRule, row.byRule);
      const base = i === 0 ? "Départ" : row.key === "arrivee" ? "Arrivée" : "";
      lines.push(lineOf({ row, base, low: minutesLow!, high: minutes! }, day, departureAt, samples, forecast));
    });
  }
  return {
    status: "ok",
    passages: {
      key: passagesKey(outing), timezone: forecast.timezone, date: outing.details.date, days, unstarted,
      lines: lines.length > LINES_MAX ? [...lines.slice(0, LINES_MAX - 1), lines[lines.length - 1]] : lines,
      more: Math.max(0, lines.length - LINES_MAX),
    },
  };
}
