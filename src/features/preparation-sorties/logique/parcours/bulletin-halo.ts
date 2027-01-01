/** Les portions citées par le bulletin, redessinées sur la carte à partir des mètres gardés avec la sortie. Calculs purs. */
import type { LngLat } from "@/features/domaines-skiables/logique/areas";
import type { BulletinPart, TrackSpan, TrackTerrain } from "@/features/preparation-sorties/logique/parcours/terrain";
import { measureTrack, sampleTrack, type LatLon, type TrackPoint } from "@/features/preparation-sorties/logique/sortie/track-terrain";

/** Nom de la source française dans une comparaison gardée. */
export const FRENCH_BULLETIN_SOURCE = "Météo-France";

/** La comparaison au bulletin qui vaut encore pour cette trace et ce jour, sinon `null`. */
export function freshComparison(relief: TrackTerrain | undefined, key: string, day: string): BulletinPart | null {
  const part = relief?.track === key ? relief.bulletin : null;
  return part?.status === "ok" && part.day === day ? part : null;
}

export const hasOtherLimits = ({ used, treeline, altitudeMissing, silent, outside, portions, portionsTotal }: BulletinPart) =>
  used.some(({ source }) => source === FRENCH_BULLETIN_SOURCE) || treeline || altitudeMissing || silent.length > 0 || outside.length > 0 || portionsTotal > portions.length;

/** Par moitiés : l'index du premier point dont la distance passe `past`, les points étant rangés par distance. */
function firstIndex(segment: TrackPoint[], past: (atM: number) => boolean): number {
  let [low, high] = [0, segment.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (past(segment[middle].atM)) high = middle;
    else low = middle + 1;
  }
  return low;
}

/** Le point à `atM` mètres, entre les deux points de la trace qui l'encadrent. */
function pointAt(segment: TrackPoint[], atM: number): LngLat {
  const next = firstIndex(segment, (distance) => distance >= atM);
  const [a, b] = [segment[Math.max(0, next - 1)], segment[next]];
  const part = b.atM > a.atM ? (atM - a.atM) / (b.atM - a.atM) : 0;
  return [a.lon + (b.lon - a.lon) * part, a.lat + (b.lat - a.lat) * part];
}

/** Une ligne par segment touché : aucune ne relie deux segments. */
export function haloLines(segments: Array<{ points: LatLon[] }>, portions: TrackSpan[]): LngLat[][] {
  const { lines, stepM } = measureTrack(segments);
  const parts: TrackPoint[][] = lines.map(() => []);
  for (const point of sampleTrack(lines, stepM)) parts[point.segment].push(point);
  return portions.flatMap(({ fromM, toM }) => {
    const pieces = parts.flatMap((segment) => {
      const [from, to] = [Math.max(fromM, segment[0].atM), Math.min(toM, segment[segment.length - 1].atM)];
      // Une borne `NaN` d'une copie abîmée ne passe pas cette comparaison.
      return to - from > 0.5 ? [{ segment, from, to }] : [];
    });
    // Une portion gardée déborde d'un demi-pas sur le segment voisin : ce bout-là n'a pas été comparé.
    const own = pieces.filter(({ from, to }) => to - from > stepM / 2 + 1);
    return (own.length ? own : pieces).map(({ segment, from, to }) => [
      pointAt(segment, from),
      ...segment.slice(firstIndex(segment, (atM) => atM > from), firstIndex(segment, (atM) => atM >= to)).map(({ lon, lat }): LngLat => [lon, lat]),
      pointAt(segment, to),
    ]);
  });
}
