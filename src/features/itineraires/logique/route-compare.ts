/**
 * Comparaison de 2 à 4 itinéraires en ligne : sélection, valeurs tirées des sources et journée au point haut.
 * Aucun classement, aucune note : l'ordre est celui des choix, et une valeur absente reste absente.
 * Conception : `docs/superpowers/specs/2026-12-22-comparateur-design.md`.
 */
import type { RouteDetails, RouteSummary } from "@/features/itineraires/logique/c2c";
import { haversineM } from "@/shared/trace/stats";
import type { LevelHour } from "@/features/meteo-avalanches/meteo/logique/levels";
import { FORECAST_DAYS } from "@/features/meteo-avalanches/meteo/logique/forecast";

export const MIN_COMPARED = 2;
export const MAX_COMPARED = 4;

export const routeKey = (route: Pick<RouteSummary, "source" | "id">) => `${route.source}-${route.id}`;

/** Coche ou décoche ; au-delà de quatre, la liste revient telle quelle. */
export function toggleSelection(chosen: RouteSummary[], route: RouteSummary): RouteSummary[] {
  const key = routeKey(route);
  const without = chosen.filter((other) => routeKey(other) !== key);
  if (without.length < chosen.length) return without;
  return chosen.length >= MAX_COMPARED ? chosen : [...chosen, route];
}

/** `announced` : valeur écrite par la source, gardée à côté quand la longueur est calculée. */
export type Length = { meters: number; from: "source" | "trace"; partial: boolean; announced: number | null };

/**
 * La longueur du tracé reçu quand il est entier ; sinon celle que la source annonce ; sinon le tracé partiel.
 * Les segments ne sont jamais reliés entre eux.
 */
export function lengthOf(details: RouteDetails & { cut?: boolean; gaps?: boolean }): Length | null {
  const announced = typeof details.lengthM === "number" && details.lengthM > 0 ? details.lengthM : null;
  let meters = 0;
  for (const segment of details.segments) {
    for (let i = 1; i < segment.length; i += 1) meters += haversineM(segment[i - 1], segment[i]);
  }
  const partial = !!details.cut || !!details.gaps;
  if (meters > 0 && !partial) return { meters, from: "trace", partial, announced };
  if (announced) return { meters: announced, from: "source", partial: false, announced };
  return meters > 0 ? { meters, from: "trace", partial, announced } : null;
}

export type HighPoint = { lat: number; lng: number; elevation: number; partial: boolean };

/** `partial` : des altitudes manquent, le vrai point haut peut être ailleurs. */
export function highestPoint(lines: Array<Array<{ lat: number; lon: number }>>, elevations: Array<Array<number | null>>): HighPoint | null {
  let best: Omit<HighPoint, "partial"> | null = null;
  let partial = false;
  lines.forEach((line, s) =>
    line.forEach((point, i) => {
      const elevation = elevations[s]?.[i];
      if (typeof elevation !== "number") partial = true;
      else if (!best || elevation > best.elevation) best = { lat: point.lat, lng: point.lon, elevation };
    }),
  );
  return best ? { ...(best as Omit<HighPoint, "partial">), partial } : null;
}

export type Span = { min: number; max: number };
export type DaySummary = {
  /** Heures de la prévision qui tombent ce jour-là. */
  hours: number;
  temperature: Span | null; gustsMax: number | null; precipitation: number | null; snowfall: number | null; freezing: Span | null;
  /** Neige au sol du modèle à 12 h, en cm. */
  snowDepthNoon: number | null;
  /** Heures qui portent une valeur, valeur par valeur : un cumul sur six heures n'est pas celui de la journée. */
  counts: Record<"temperature" | "gusts" | "precipitation" | "snowfall" | "freezing", number>;
};

const dayFormat = (timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
const span = (values: number[]): Span | null => (values.length ? { min: Math.min(...values), max: Math.max(...values) } : null);
const total = (values: number[]) => (values.length ? Math.round(values.reduce((sum, v) => sum + v, 0) * 100) / 100 : null);

/** `null` : la prévision ne couvre pas ce jour. Les heures sont celles du fuseau du point. */
export function daySummary(times: number[], hours: LevelHour[], timeZone: string, date: string): DaySummary | null {
  const day = dayFormat(timeZone);
  const hourOf = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" });
  const at = times.flatMap((time, index) => (day.format(time * 1000) === date ? [index] : []));
  if (at.length === 0) return null;
  const read = (key: keyof LevelHour) => at.flatMap((i) => (typeof hours[i]?.[key] === "number" ? [hours[i][key] as number] : []));
  const noon = at.find((i) => Number(hourOf.format(times[i] * 1000)) === 12);
  const [temperature, gusts, precipitation, snowfall, freezing] = (["temperature", "gusts", "precipitation", "snowfall", "freezing"] as const).map(read);
  return {
    hours: at.length,
    temperature: span(temperature),
    gustsMax: span(gusts)?.max ?? null,
    precipitation: total(precipitation),
    snowfall: total(snowfall),
    freezing: span(freezing),
    counts: { temperature: temperature.length, gusts: gusts.length, precipitation: precipitation.length, snowfall: snowfall.length, freezing: freezing.length },
    snowDepthNoon: noon === undefined ? null : (hours[noon]?.snowDepth ?? null),
  };
}

/** Aujourd'hui et les jours couverts par la prévision, à l'heure de Paris : les Alpes partagent ce fuseau. */
export function forecastDates(now: number): string[] {
  const today = dayFormat("Europe/Paris").format(now);
  const start = Date.parse(`${today}T12:00:00Z`);
  return Array.from({ length: FORECAST_DAYS }, (_, i) => new Date(start + i * 86_400_000).toISOString().slice(0, 10));
}
