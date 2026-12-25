import { describe, expect, it } from "vitest";
import {
  addLivePoint, evaluatePoint, hasLivePoints, isLastPointStale, lastPointAgeMs, LIVE_TRACK_LIMITS,
  liveTrackGpx, liveTrackSegments, liveTrackStats, pauseLiveTrack, readLiveTrackState, resumeLiveTrack,
  startLiveTrack, stopLiveTrack, type LiveTrackState,
} from "@/features/partage-gps/logique/live";

const T0 = "2026-12-15T08:00:00.000Z";
const point = (lat: number, lon: number, time: string, accuracyM: number | null = 10) => ({ lat, lon, ele: null, accuracyM, time });
const at = (ms: number) => new Date(Date.parse(T0) + ms).toISOString();

describe("filtrage des points", () => {
  it("écarte un point trop imprécis", () => {
    const state = startLiveTrack(T0);
    expect(evaluatePoint(state, { lat: 45, lon: 6, ele: null, accuracyM: LIVE_TRACK_LIMITS.maxAccuracyM + 1 })).toBe("accuracy");
    expect(evaluatePoint(state, { lat: 45, lon: 6, ele: null, accuracyM: LIVE_TRACK_LIMITS.maxAccuracyM })).toBeNull();
  });

  it("écarte un point quasi identique au dernier accepté", () => {
    const state = addLivePoint(startLiveTrack(T0), point(45, 6, T0));
    expect(evaluatePoint(state, { lat: 45, lon: 6.00001, ele: null, accuracyM: 10 })).toBe("too-close");
    expect(addLivePoint(state, point(45, 6.00001, at(1000))).segments.at(-1)!.points).toHaveLength(1);
  });

  it("accepte un point assez précis et assez éloigné du précédent", () => {
    const state = addLivePoint(startLiveTrack(T0), point(45, 6, T0));
    const next = addLivePoint(state, point(45.001, 6, at(5000)));
    expect(next.segments.at(-1)!.points).toHaveLength(2);
  });
});

describe("segments et coupures", () => {
  it("n'ajoute rien hors enregistrement actif", () => {
    const paused = pauseLiveTrack(startLiveTrack(T0));
    expect(addLivePoint(paused, point(45, 6, T0))).toBe(paused);
  });

  it("une coupure de signal au-delà du seuil commence un nouveau segment, sans raccord", () => {
    let state = addLivePoint(startLiveTrack(T0), point(45, 6, T0));
    state = addLivePoint(state, point(45.1, 6, at(LIVE_TRACK_LIMITS.maxGapMs + 1000)));
    expect(state.segments).toHaveLength(2);
    expect(state.segments[0].points).toHaveLength(1);
    expect(state.segments[1].points).toHaveLength(1);
  });

  it("une pause puis une reprise ouvrent un nouveau segment, même sans coupure de signal", () => {
    let state = addLivePoint(startLiveTrack(T0), point(45, 6, T0));
    state = pauseLiveTrack(state);
    state = resumeLiveTrack(state);
    state = addLivePoint(state, point(45.001, 6, at(2000)));
    expect(state.segments).toHaveLength(2);
  });

  it("reprendre deux fois sans point entre les deux ne crée pas de segment vide superflu", () => {
    const state = resumeLiveTrack(resumeLiveTrack(startLiveTrack(T0)));
    expect(state.segments).toHaveLength(1);
  });

  it("stopper fige l'état ; reprendre après l'arrêt ne fait rien", () => {
    const stopped = stopLiveTrack(addLivePoint(startLiveTrack(T0), point(45, 6, T0)));
    expect(resumeLiveTrack(stopped)).toBe(stopped);
    expect(addLivePoint(stopped, point(46, 7, at(10_000)))).toBe(stopped);
  });
});

describe("distance et durée", () => {
  it("compte la distance sans les coupures, et fait avancer la durée du segment en cours avec l'horloge", () => {
    let state = addLivePoint(startLiveTrack(T0), point(45, 6, T0));
    state = addLivePoint(state, point(45.01, 6, at(60_000)));
    const live = liveTrackStats(state, Date.parse(T0) + 90_000);
    expect(live.distanceM).toBeGreaterThan(1000);
    expect(live.durationMs).toBe(90_000);
  });

  it("fige la durée à la pause : l'horloge qui tourne ensuite ne compte plus", () => {
    let state = addLivePoint(startLiveTrack(T0), point(45, 6, T0));
    state = addLivePoint(state, point(45.01, 6, at(60_000)));
    state = pauseLiveTrack(state);
    const frozen = liveTrackStats(state, Date.parse(T0) + 90_000).durationMs;
    expect(frozen).toBe(liveTrackStats(state, Date.parse(T0) + 500_000).durationMs);
  });
});

describe("âge du dernier point", () => {
  it("dit un point ancien après le seuil, pas avant", () => {
    const state = addLivePoint(startLiveTrack(T0), point(45, 6, T0));
    const now = Date.parse(T0) + LIVE_TRACK_LIMITS.staleAfterMs;
    expect(isLastPointStale(state, now - 1)).toBe(false);
    expect(isLastPointStale(state, now + 1)).toBe(true);
    expect(lastPointAgeMs(state, now + 1)).toBe(LIVE_TRACK_LIMITS.staleAfterMs + 1);
  });

  it("sans aucun point, l'âge est inconnu", () => {
    expect(lastPointAgeMs(startLiveTrack(T0), Date.now())).toBeNull();
    expect(hasLivePoints(startLiveTrack(T0))).toBe(false);
  });
});

describe("export GPX", () => {
  it("écrit un segment GPX distinct par coupure, sans point inventé", () => {
    let state = addLivePoint(startLiveTrack(T0), point(45, 6, T0));
    state = addLivePoint(state, point(45.001, 6, at(5000)));
    state = addLivePoint(state, point(45.1, 6, at(LIVE_TRACK_LIMITS.maxGapMs + 10_000)));
    const segments = liveTrackSegments(state);
    expect(segments).toHaveLength(2);
    expect(segments[0].points).toHaveLength(2);
    expect(segments[1].points).toHaveLength(1);
    const gpx = liveTrackGpx(state);
    expect(gpx).toContain("<?xml");
    expect((gpx.match(/<trkseg>/g) ?? []).length).toBe(2);
    expect((gpx.match(/<trkpt /g) ?? []).length).toBe(3);
  });
});

describe("relecture depuis le stockage", () => {
  const saved: LiveTrackState = { status: "paused", startedAt: T0, segments: [{ points: [point(45, 6, T0)] }] };

  it("se relit à l'identique après un aller-retour JSON", () => {
    expect(readLiveTrackState(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });

  it("refuse ce qui n'a pas la forme attendue", () => {
    expect(readLiveTrackState(null)).toBeNull();
    expect(readLiveTrackState({})).toBeNull();
    expect(readLiveTrackState({ status: "en-cours", startedAt: T0, segments: [] })).toBeNull();
    expect(readLiveTrackState({ status: "paused", startedAt: "pas une date", segments: [] })).toBeNull();
  });

  it("écarte les points abîmés plutôt que de rendre une trace fausse", () => {
    const abimee = { status: "paused", startedAt: T0, segments: [{ points: [point(45, 6, T0), { lat: 999, lon: 6, time: T0 }] }] };
    expect(readLiveTrackState(abimee)?.segments[0].points).toHaveLength(1);
  });

  it("une trace sans aucun point valable redevient introuvable", () => {
    expect(readLiveTrackState({ status: "paused", startedAt: T0, segments: [{ points: [] }] })).toBeNull();
  });
});
