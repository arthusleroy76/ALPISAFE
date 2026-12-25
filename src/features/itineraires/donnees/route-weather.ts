import { highestPoint, type HighPoint } from "@/features/itineraires/logique/route-compare";
import type { Level, LevelForecast } from "@/features/meteo-avalanches/meteo/logique/levels";
import { elevateLines } from "@/features/carte/relief/terrain-sampler";
import { fetchLevels, type LevelsAnswer } from "@/features/meteo-avalanches/meteo/donnees/weather";
import { providers } from "@/shared/providers";

export type PointWeather =
  | { status: "ok"; point: HighPoint; forecast: LevelForecast }
  | { status: "busy" | "failed"; point: HighPoint }
  | { status: "no-trace" | "no-relief" };

export type RouteWeather = { timezone: string; times: number[]; askedAt: number; points: Record<string, PointWeather> };

type Line = Array<{ lat: number; lon: number }>;
type Deps = {
  elevate?: (lines: Line[]) => ReturnType<typeof elevateLines>;
  forecast?: (levels: Level[]) => Promise<LevelsAnswer>;
};

/**
 * Point haut de chaque itinéraire d'après le relief, puis une seule demande de prévision pour tous ces points.
 * Rien ne part sans le geste de la personne ; un itinéraire qui échoue n'empêche pas les autres.
 */
export async function askHighPointWeather(
  /** `incomplete` : tracé coupé à la zone ou troué, le point haut peut être sur la partie absente. */
  routes: Array<{ key: string; segments: Line[]; incomplete?: boolean }>,
  { elevate = (lines) => elevateLines(lines, providers.terrain), forecast = fetchLevels }: Deps = {},
): Promise<RouteWeather> {
  const points: Record<string, PointWeather> = {};
  const located: Array<{ key: string; point: HighPoint }> = [];
  await Promise.all(
    routes.map(async ({ key, segments, incomplete }) => {
      if (!segments.some((segment) => segment.length)) return void (points[key] = { status: "no-trace" });
      const relief = await elevate(segments);
      const point = "elevations" in relief ? highestPoint(segments, relief.elevations) : null;
      if (point) located.push({ key, point: { ...point, partial: point.partial || !!incomplete } });
      else points[key] = { status: "no-relief" };
    }),
  );
  // Même ordre que les itinéraires : la réponse revient dans l'ordre demandé.
  located.sort((a, b) => routes.findIndex((r) => r.key === a.key) - routes.findIndex((r) => r.key === b.key));
  if (located.length === 0) return { timezone: "Europe/Paris", times: [], askedAt: Date.now(), points };
  const answer = await forecast(located.map(({ point }) => ({ role: "high" as const, lat: point.lat, lng: point.lng, elevation: point.elevation })));
  located.forEach(({ key, point }, index) => {
    points[key] = answer.status === "ok" ? { status: "ok", point, forecast: answer.forecast.levels[index] } : { status: answer.status, point };
  });
  return answer.status === "ok"
    ? { timezone: answer.forecast.timezone, times: answer.forecast.times, askedAt: answer.askedAt, points }
    : { timezone: "Europe/Paris", times: [], askedAt: Date.now(), points };
}
