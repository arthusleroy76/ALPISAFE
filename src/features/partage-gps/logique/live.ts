import type { ParsedGpx, TrackSegment } from "@/shared/gpx/types";
import { buildGpx } from "@/features/preparation-sorties/logique/sortie/export-gpx";
import { haversineM } from "@/shared/trace/stats";

/** Un point accepté du suivi en direct : jamais d'altitude ou de précision inventée. */
export type LivePoint = { lat: number; lon: number; ele: number | null; accuracyM: number | null; time: string };

/** Un morceau continu : une coupure (pause, signal perdu, page fermée) commence toujours un nouveau segment. */
export type LiveSegment = { points: LivePoint[] };

export type LiveStatus = "recording" | "paused" | "stopped";

export type LiveTrackState = { status: LiveStatus; startedAt: string; segments: LiveSegment[] };

/**
 * Seuils du filtrage, en un seul endroit pour les tester : au-delà de `maxAccuracyM`, un point est trop imprécis ;
 * en deçà de `minMoveM` du précédent point accepté, il est quasi identique ; au-delà de `maxGapMs` entre deux points
 * acceptés, la coupure commence un nouveau segment ; au-delà de `staleAfterMs` sans point accepté, le dernier est dit ancien.
 */
export const LIVE_TRACK_LIMITS = { maxAccuracyM: 50, minMoveM: 3, maxGapMs: 120_000, staleAfterMs: 120_000 } as const;

export const LIVE_TRACK_NAME = "Trace enregistrée en direct";
export const LIVE_TRACK_FILE = "trace-en-direct.gpx";

export function startLiveTrack(nowIso: string): LiveTrackState {
  return { status: "recording", startedAt: nowIso, segments: [{ points: [] }] };
}

function lastPoint(state: LiveTrackState): LivePoint | null {
  for (let i = state.segments.length - 1; i >= 0; i -= 1) {
    const point = state.segments[i].points.at(-1);
    if (point) return point;
  }
  return null;
}

export type RejectReason = "accuracy" | "too-close";

/** Pourquoi un point n'entrerait pas dans la trace, ou `null` s'il serait accepté. */
export function evaluatePoint(state: LiveTrackState, candidate: Omit<LivePoint, "time">): RejectReason | null {
  if (candidate.accuracyM !== null && candidate.accuracyM > LIVE_TRACK_LIMITS.maxAccuracyM) return "accuracy";
  const last = lastPoint(state);
  if (last && haversineM(last, candidate) < LIVE_TRACK_LIMITS.minMoveM) return "too-close";
  return null;
}

/**
 * Ajoute un point accepté. Hors enregistrement actif, ou si le point est écarté, l'état revient inchangé :
 * seule la personne, par « Reprendre », rouvre un segment.
 */
export function addLivePoint(state: LiveTrackState, candidate: LivePoint): LiveTrackState {
  if (state.status !== "recording" || evaluatePoint(state, candidate)) return state;
  const last = lastPoint(state);
  const gapMs = last ? Date.parse(candidate.time) - Date.parse(last.time) : 0;
  const segments = [...state.segments];
  if (last && gapMs > LIVE_TRACK_LIMITS.maxGapMs) segments.push({ points: [candidate] });
  else {
    const current = segments.at(-1) ?? { points: [] };
    segments[segments.length - 1] = { points: [...current.points, candidate] };
  }
  return { ...state, segments };
}

/** Pause explicite : la reprise ne raccorde jamais à ce qui précède. */
export function pauseLiveTrack(state: LiveTrackState): LiveTrackState {
  return state.status === "recording" ? { ...state, status: "paused" } : state;
}

/** Reprise (après une pause ou un rechargement) : un segment neuf, jamais raccordé au précédent. */
export function resumeLiveTrack(state: LiveTrackState): LiveTrackState {
  if (state.status === "stopped") return state;
  const last = state.segments.at(-1);
  const segments = last && last.points.length > 0 ? [...state.segments, { points: [] }] : state.segments;
  return { ...state, status: "recording", segments };
}

export function stopLiveTrack(state: LiveTrackState): LiveTrackState {
  return state.status === "stopped" ? state : { ...state, status: "stopped" };
}

export const hasLivePoints = (state: LiveTrackState) => state.segments.some((segment) => segment.points.length > 0);

/**
 * Distance (coupures non comptées) et durée. Le segment en cours avance avec l'horloge pendant l'enregistrement,
 * même sans nouveau point accepté ; il se fige à la pause ou à l'arrêt, comme les segments précédents.
 */
export function liveTrackStats(state: LiveTrackState, nowMs: number): { distanceM: number; durationMs: number } {
  let distanceM = 0;
  let durationMs = 0;
  state.segments.forEach((segment, i) => {
    const { points } = segment;
    for (let k = 1; k < points.length; k += 1) distanceM += haversineM(points[k - 1], points[k]);
    if (points.length === 0) return;
    const start = Date.parse(points[0].time);
    const isCurrent = i === state.segments.length - 1 && state.status === "recording";
    const end = isCurrent ? nowMs : Date.parse(points.at(-1)!.time);
    durationMs += Math.max(0, end - start);
  });
  return { distanceM, durationMs };
}

export function lastPointTimeMs(state: LiveTrackState): number | null {
  const last = lastPoint(state);
  return last ? Date.parse(last.time) : null;
}

/** Âge du dernier point accepté, ou `null` sans aucun point. */
export function lastPointAgeMs(state: LiveTrackState, nowMs: number): number | null {
  const last = lastPoint(state);
  return last ? nowMs - Date.parse(last.time) : null;
}

export const isLastPointStale = (state: LiveTrackState, nowMs: number): boolean => {
  const age = lastPointAgeMs(state, nowMs);
  return age !== null && age > LIVE_TRACK_LIMITS.staleAfterMs;
};

/** Les segments comme ceux d'un fichier importé : chaque coupure reste une trace à part, jamais reliée. */
export function liveTrackSegments(state: LiveTrackState): TrackSegment[] {
  return state.segments
    .filter((segment) => segment.points.length > 0)
    .map((segment) => ({
      source: "track" as const,
      name: null,
      points: segment.points.map(({ lat, lon, ele, time }) => ({ lat, lon, ele, time })),
    }));
}

/** Le GPX de la trace enregistrée, au même format que les fichiers importés : rien d'inventé entre les coupures. */
export function liveTrackGpx(state: LiveTrackState): string {
  const gpx: ParsedGpx = { name: LIVE_TRACK_NAME, segments: liveTrackSegments(state), waypoints: [], warnings: [] };
  return buildGpx({ name: LIVE_TRACK_NAME, gpx, checkpoints: [] });
}

const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isIsoTime = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));

function readLivePoint(value: unknown): LivePoint | null {
  if (!value || typeof value !== "object") return null;
  const { lat, lon, ele, accuracyM, time } = value as Record<string, unknown>;
  if (!isFiniteNumber(lat) || !isFiniteNumber(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || !isIsoTime(time)) return null;
  return { lat, lon, ele: isFiniteNumber(ele) ? ele : null, accuracyM: isFiniteNumber(accuracyM) ? accuracyM : null, time };
}

function readLiveSegment(value: unknown): LiveSegment | null {
  if (!value || typeof value !== "object" || !Array.isArray((value as Record<string, unknown>).points)) return null;
  const points = ((value as Record<string, unknown>).points as unknown[]).map(readLivePoint).filter((p): p is LivePoint => p !== null);
  return { points };
}

/** Démarrée mais sans aucun point encore : rien à relire, et rien d'abîmé non plus. */
export function isEmptyLiveTrack(value: unknown): boolean {
  const segments = (value as { segments?: unknown } | null)?.segments;
  return Array.isArray(segments) && segments.every((segment) => (segment as LiveSegment | null)?.points?.length === 0);
}

/** Relit une trace gardée sur l'appareil : ce qui est abîmé est écarté, une trace illisible redevient `null`. */
export function readLiveTrackState(value: unknown): LiveTrackState | null {
  if (!value || typeof value !== "object") return null;
  const { status, startedAt, segments } = value as Record<string, unknown>;
  if ((status !== "recording" && status !== "paused" && status !== "stopped") || !isIsoTime(startedAt) || !Array.isArray(segments)) return null;
  const read = segments.map(readLiveSegment).filter((s): s is LiveSegment => s !== null && s.points.length > 0);
  if (read.length === 0) return null;
  return { status, startedAt, segments: read };
}
