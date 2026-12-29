import type { TrackSegment } from "@/shared/gpx/types";
import { haversineM } from "./stats";

/** Un point du profil : distance cumulée (m, coupures exclues), altitude, position et segment. */
export type ProfileSample = { d: number; ele: number | null; lat: number; lon: number; seg: number };

export function buildProfile(segments: TrackSegment[]): ProfileSample[] {
  const samples: ProfileSample[] = [];
  let d = 0;
  segments.forEach((segment, seg) => {
    segment.points.forEach((point, i) => {
      if (i > 0) d += haversineM(segment.points[i - 1], point);
      samples.push({ d, ele: point.ele, lat: point.lat, lon: point.lon, seg });
    });
  });
  return samples;
}

/** Indice du point dont la distance cumulée est la plus proche de `d` (-1 si la trace est vide). */
export function indexAtDistance(samples: ProfileSample[], d: number): number {
  if (samples.length === 0) return -1;
  let low = 0;
  let high = samples.length - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (samples[mid].d < d) low = mid + 1;
    else high = mid;
  }
  if (low > 0 && d - samples[low - 1].d < samples[low].d - d) return low - 1;
  return low;
}

/**
 * Point choisi au clavier : celui de la distance demandée, mais au moins le suivant (`direction` à 1) ou le
 * précédent (-1). Sur une trace peu dense, la distance demandée retombe sinon sur le point courant.
 */
export function stepIndex(samples: ProfileSample[], current: number | null, d: number, direction: 1 | -1): number {
  const target = indexAtDistance(samples, d);
  if (current === null || (target - current) * direction > 0) return target;
  return Math.max(0, Math.min(samples.length - 1, current + direction));
}

export function nearestSample(samples: ProfileSample[], lon: number, lat: number): { index: number; distanceM: number } | null {
  // Comparaison en plan local (rapide), puis distance exacte pour le seul gagnant.
  const k = Math.cos((lat * Math.PI) / 180);
  let best = -1;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let i = 0; i < samples.length; i += 1) {
    const dx = (samples[i].lon - lon) * k;
    const dy = samples[i].lat - lat;
    const score = dx * dx + dy * dy;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best < 0 ? null : { index: best, distanceM: haversineM({ lat, lon }, samples[best]) };
}

/**
 * Indices à dessiner pour une trace longue : dans chaque tranche on garde le point le plus bas et le plus haut,
 * ainsi que les extrémités de chaque segment. Les sommets et les creux ne disparaissent pas.
 */
export function decimate(samples: ProfileSample[], maxPoints: number): number[] {
  if (samples.length <= maxPoints) return samples.map((_, i) => i);
  const bucketSize = Math.max(1, Math.ceil(samples.length / Math.max(1, Math.floor(maxPoints / 2))));
  const kept = new Set<number>();
  let start = 0;
  while (start < samples.length) {
    const { seg } = samples[start];
    let end = start;
    let low = start;
    let high = start;
    while (end < samples.length && end - start < bucketSize && samples[end].seg === seg) {
      const ele = samples[end].ele;
      if (ele !== null) {
        if (samples[low].ele === null || ele < (samples[low].ele as number)) low = end;
        if (samples[high].ele === null || ele > (samples[high].ele as number)) high = end;
      }
      end += 1;
    }
    kept.add(low);
    kept.add(high);
    if (start === 0 || samples[start - 1].seg !== seg) kept.add(start);
    if (end === samples.length || samples[end].seg !== seg) kept.add(end - 1);
    start = end;
  }
  return [...kept].sort((a, b) => a - b);
}
