import type { ParsedGpx, TrackPoint, Waypoint } from "@/shared/gpx/types";
import { densify, stepFor } from "@/features/carte/relief/dem";
import { haversineM } from "@/shared/trace/stats";
import { CHECKPOINT_NAME_MAX } from "./checkpoints";
import { buildGpx } from "./export-gpx";

/** Un point posé par la personne. Les points sont reliés en ligne droite : ce n'est pas un chemin. */
export type DraftPoint = { lat: number; lon: number; name: string };

export const DRAFT_MAX = 300;
export const DRAWN_NAME = "Tracé à la main";
/** Le même tracé avec les altitudes du modèle de relief : il n'est plus repris point par point. */
export const ELEVATED_NAME = "Tracé à la main, altitudes du relief";
/** Nom de fichier qui désigne un tracé fait ici, et qu'on peut donc reprendre. */
export const DRAWN_FILE = "trace-a-la-main.gpx";
/** En deçà, un second appui ne pose pas un nouveau point. */
const SAME_POINT_M = 2;

const round = (value: number) => Math.round(value * 1e6) / 1e6;

/** Rend la même liste quand il n'y a rien à ajouter. */
export function addDraftPoint(list: DraftPoint[], at: { lat: number; lon: number }): DraftPoint[] {
  if (!Number.isFinite(at.lat) || !Number.isFinite(at.lon) || Math.abs(at.lat) > 90 || list.length >= DRAFT_MAX) return list;
  // La carte peut avoir fait un tour du monde : la longitude revient entre −180 et 180.
  const lon = Math.abs(at.lon) > 180 ? ((((at.lon + 180) % 360) + 360) % 360) - 180 : at.lon;
  const point = { lat: round(at.lat), lon: round(lon), name: "" };
  const last = list.at(-1);
  return last && haversineM(last, point) < SAME_POINT_M ? list : [...list, point];
}

export const removeDraftPoint = (list: DraftPoint[], index: number) => list.filter((_, i) => i !== index);

export const nameDraftPoint = (list: DraftPoint[], index: number, name: string) =>
  list.map((point, i) => (i === index ? { ...point, name: name.slice(0, CHECKPOINT_NAME_MAX) } : point));

export const draftDistanceM = (list: DraftPoint[]) => list.reduce((sum, point, i) => (i ? sum + haversineM(list[i - 1], point) : 0), 0);

/** Le tracé en GPX : une route (donc dessinée en pointillés), sans altitude ; les points nommés en repères. */
export function draftToGpx(list: DraftPoint[], elevated?: Elevated): string {
  const points: TrackPoint[] = elevated?.points ?? list.map(({ lat, lon }) => ({ lat, lon, ele: null, time: null }));
  const waypoints: Waypoint[] = elevated?.waypoints ?? list.filter((p) => p.name.trim()).map(({ lat, lon, name }) => ({ lat, lon, ele: null, name: name.trim() }));
  const name = elevated ? ELEVATED_NAME : DRAWN_NAME;
  const gpx: ParsedGpx = { name, segments: [{ source: "route", name, points }], waypoints, warnings: [] };
  return buildGpx({ name, gpx, checkpoints: [] });
}

export type Elevated = { points: TrackPoint[]; waypoints: Waypoint[]; missing: number };

/**
 * Une altitude du relief à chaque point posé et tous les cent mètres entre eux, arrondie au mètre. Une altitude
 * introuvable reste absente et se compte : rien n'est complété.
 */
export function elevateDraft(list: DraftPoint[], sampleAt: (at: { lat: number; lon: number }) => number | null): Elevated {
  const read = (at: { lat: number; lon: number }) => {
    const value = sampleAt(at);
    return value === null || !Number.isFinite(value) ? null : Math.round(value);
  };
  const step = stepFor(draftDistanceM(list));
  const points: TrackPoint[] = densify(list, step).map(({ lat, lon }) => ({ lat, lon: round(lon), ele: read({ lat, lon }), time: null }));
  const waypoints = list.filter((p) => p.name.trim()).map(({ lat, lon, name }) => ({ lat, lon, ele: read({ lat, lon }), name: name.trim() }));
  return { points, waypoints, missing: points.filter((p) => p.ele === null).length };
}

/** Les points d'une route d'un seul tenant, avec leurs noms, pour la reprendre ; `null` sinon. */
export function draftFromGpx(gpx: ParsedGpx): DraftPoint[] | null {
  const [segment, ...others] = gpx.segments;
  if (!segment || others.length || segment.source !== "route" || segment.name !== DRAWN_NAME || segment.points.length > DRAFT_MAX) return null;
  return segment.points.map(({ lat, lon }) => ({ lat, lon, name: gpx.waypoints.find((w) => w.lat === lat && w.lon === lon)?.name ?? "" }));
}
