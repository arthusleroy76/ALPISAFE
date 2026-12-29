/**
 * Le fichier des limites n'a pas le Liechtenstein. Il se déduit sans tracé à la main : dans le contour réuni
 * Suisse et Liechtenstein (`swiss-outline.ts`, écarté de sa source de moins de 2 km) et pas en Suisse, marge de
 * 2 km comprise. Plus près de la Suisse (Vaduz), rien n'est affirmé.
 */
import { inSwissOutline } from "@/features/itineraires/logique/closures";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

export const withLiechtenstein = (points: Point[], perPoint: string[][]): string[][] =>
  points.map(({ lat, lng }, i) => {
    const zones = perPoint[i] ?? [];
    return !zones.includes("suisse") && inSwissOutline({ lat, lon: lng }) ? [...zones, "liechtenstein"] : zones;
  });
