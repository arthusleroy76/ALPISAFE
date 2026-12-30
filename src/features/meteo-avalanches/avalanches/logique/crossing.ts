/**
 * Les portions d'une trace dont l'orientation ET l'altitude sont celles citées par le bulletin en vigueur.
 * Un croisement de deux descriptions, jamais un classement : aucun degré, aucun score, aucun verdict.
 * La pente vient d'un modèle de terrain, elle ne voit ni les petites ruptures ni la neige ; le bulletin décrit une région.
 */
import { ASPECT_MIN_SLOPE, sectorOf, type Aspect } from "@/features/carte/relief/aspect";
import { haversineM } from "@/shared/trace/stats";
import { bulletinAt, bulletinState, inElevationRange, type Bulletin, type Problem } from "./common";

type LatLon = { lat: number; lon: number };
const SAMPLE_OFFSET_M = 15;

/** Lettres des bulletins en français (O pour ouest) ramenées aux secteurs du relief. */
const SECTORS: Record<string, Aspect> = { N: "N", NE: "NE", E: "E", SE: "SE", S: "S", SO: "SW", O: "W", NO: "NW" };
export const aspectCited = (aspect: Aspect, cited: string[]) => cited.some((letter) => SECTORS[letter] === aspect);

export type TerrainPoint = { elevation: number; slope: number; aspect: Aspect | null };

/** Altitude, pente et orientation du modèle sous un point (différences centrées à 15 m) ; orientation `null` sous 25° ; `null` si le relief manque. */
export function terrainAt(sampleAt: (at: LatLon) => number | null, { lat, lon }: LatLon): TerrainPoint | null {
  const dLat = SAMPLE_OFFSET_M / 111_320;
  const dLon = SAMPLE_OFFSET_M / (111_320 * Math.cos((lat * Math.PI) / 180));
  const [centre, east, west, north, south] = [sampleAt({ lat, lon }), sampleAt({ lat, lon: lon + dLon }), sampleAt({ lat, lon: lon - dLon }), sampleAt({ lat: lat + dLat, lon }), sampleAt({ lat: lat - dLat, lon })];
  if (centre === null || east === null || west === null || north === null || south === null) return null;
  const gradEast = (east - west) / (2 * SAMPLE_OFFSET_M);
  const gradNorth = (north - south) / (2 * SAMPLE_OFFSET_M);
  const slope = (Math.atan(Math.hypot(gradEast, gradNorth)) * 180) / Math.PI;
  // Le versant regarde vers où il descend.
  const aspect = slope < ASPECT_MIN_SLOPE ? null : sectorOf((Math.atan2(-gradEast, -gradNorth) * 180) / Math.PI);
  return { elevation: centre, slope, aspect };
}

export type Portion = { points: Array<[number, number]>; fromM: number; toM: number; problems: string[] };
export type UsedBulletin = { id: string; source: string; publishedAt: number | null; writtenAt: number | null; regions: string[] };
export type Crossing =
  | { status: "no-bulletin" | "unreadable" }
  | { status: "no-aspect"; used: UsedBulletin[] }
  | { status: "ok"; portions: Portion[]; used: UsedBulletin[]; altitudeMissing: boolean; treelineHit: boolean };

/** `declared` : source sans contour (bulletin français par massif) ; le massif a été choisi par la personne, il vaut pour les points qu'aucune autre source ne couvre. */
/** `skip` : les points que cette source ne doit pas servir (un massif français reste français). */
export type BulletinSource = { name: string; bulletins: Bulletin[]; declared?: boolean; skip?: (point: LatLon) => boolean };

/** Le bulletin en cours de cette source pour ce point, ou `null`. */
export function bulletinFor({ bulletins, declared, skip }: BulletinSource, point: LatLon, now: number): Bulletin | null {
  if (skip?.(point)) return null;
  const current = bulletins.filter((bulletin) => bulletinState(bulletin, now) === "valable");
  return declared ? (current[0] ?? null) : bulletinAt(current, { lat: point.lat, lng: point.lon });
}

/** Les sources dont aucun bulletin en cours ne couvre un point de la trace. */
export const sourcesWithoutBulletin = (segments: LatLon[][], sources: BulletinSource[], now: number) =>
  sources.filter((source) => !segments.some((segment) => segment.some((point) => bulletinFor(source, point, now)))).map((source) => source.name);

type Cited = { problem: Problem; bulletin: UsedBulletin };

/**
 * `segments` : points déjà espacés. Un point est retenu quand une des orientations et une des altitudes citées
 * par le bulletin de sa zone le désignent. Sans altitude publiée, seule l'orientation compte (`altitudeMissing`).
 */
export function crossTrack(segments: LatLon[][], sampleAt: (at: LatLon) => number | null, sources: BulletinSource[], now: number): Crossing {
  const used = new Map<string, UsedBulletin>();
  const citedAt = (point: LatLon): Cited[] => {
    for (const source of sources) {
      const bulletin = bulletinFor(source, point, now);
      if (!bulletin) continue;
      const { name } = source;
      const info = used.get(`${name}/${bulletin.id}`) ?? { id: bulletin.id, source: name, publishedAt: bulletin.publishedAt, writtenAt: bulletin.writtenAt ?? null, regions: bulletin.regions };
      used.set(`${name}/${bulletin.id}`, info);
      return bulletin.problems.filter((problem) => problem.aspects.length > 0).map((problem) => ({ problem, bulletin: info }));
    }
    return [];
  };

  let readable = 0;
  let altitudeMissing = false;
  let treelineHit = false;
  let anyAspect = false;
  const portions: Portion[] = [];
  let travelled = 0;
  for (const segment of segments) {
    let run: Portion | null = null;
    segment.forEach((point, i) => {
      if (i > 0) travelled += haversineM(segment[i - 1], point);
      const cited = citedAt(point);
      if (cited.length) anyAspect = true;
      const terrain = terrainAt(sampleAt, point);
      if (terrain) readable += 1;
      const matches: string[] = [];
      if (terrain?.aspect) {
        for (const { problem } of cited) {
          if (!aspectCited(terrain.aspect, problem.aspects)) continue;
          if (!problem.elevationRange) {
            altitudeMissing = true;
            matches.push(problem.label);
            continue;
          }
          const inside = inElevationRange(terrain.elevation, problem.elevationRange);
          if (inside === null) treelineHit = true;
          else if (inside) matches.push(problem.label);
        }
      }
      if (matches.length) {
        run ??= { points: [], fromM: travelled, toM: travelled, problems: [] };
        run.points.push([point.lon, point.lat]);
        run.toM = travelled;
        for (const label of matches) if (!run.problems.includes(label)) run.problems.push(label);
      } else if (run) {
        portions.push(run);
        run = null;
      }
    });
    if (run) portions.push(run);
  }

  if (used.size === 0) return { status: "no-bulletin" };
  if (!anyAspect) return { status: "no-aspect", used: [...used.values()] };
  if (readable === 0) return { status: "unreadable" };
  return { status: "ok", portions, used: [...used.values()], altitudeMissing, treelineHit };
}
