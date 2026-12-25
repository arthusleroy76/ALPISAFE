"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  addLivePoint, hasLivePoints, isLastPointStale, lastPointAgeMs, lastPointTimeMs, liveTrackGpx, liveTrackSegments, liveTrackStats,
  pauseLiveTrack, resumeLiveTrack, startLiveTrack, stopLiveTrack, type LivePoint, type LiveTrackState,
} from "@/features/partage-gps/logique/live";
import { clearLiveTrack, putLiveTrack, useLiveTrackStorage } from "@/features/partage-gps/donnees/live-track-store";
import { useNow } from "@/shared/hooks/useNow";

/** État de la géolocalisation elle-même, distinct de l'enregistrement : la trace peut rester en pause sans aucune erreur. */
export type GeoStatus = "idle" | "requesting" | "watching" | "denied" | "unavailable" | "unsupported";

const NO_SEGMENTS: ReturnType<typeof liveTrackSegments> = [];

const geoErrorStatus = (error: GeolocationPositionError): GeoStatus => (error.code === error.PERMISSION_DENIED ? "denied" : "unavailable");

/**
 * Suivi GPS local : demande la position seulement après `start`, filtre et persiste chaque point accepté,
 * et survit à un rechargement (la reprise reste un geste explicite, jamais automatique).
 */
export function useLiveTrack() {
  const storage = useLiveTrackStorage();
  const [geoStatus, setGeoStatus] = useState<GeoStatus>("idle");
  const [position, setPosition] = useState<{ lat: number; lon: number; accuracyM: number | null } | null>(null);
  const watchId = useRef<number | null>(null);
  // La trace vue par le callback du GPS : une fermeture sur `storage.track` serait figée au moment de `start`.
  const trackRef = useRef<LiveTrackState | null>(storage.track);
  useEffect(() => {
    trackRef.current = storage.track;
  }, [storage.track]);

  // Pendant l'enregistrement, l'âge du dernier point se lit à quelques secondes près.
  const tick = useNow(storage.track?.status === "recording" ? 5_000 : 60_000);

  const clearWatch = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
  }, []);
  useEffect(() => clearWatch, [clearWatch]);

  const onPosition = useCallback((fix: GeolocationPosition) => {
    setGeoStatus("watching");
    const { latitude: lat, longitude: lon, altitude, accuracy } = fix.coords;
    setPosition({ lat, lon, accuracyM: Number.isFinite(accuracy) ? accuracy : null });
    const current = trackRef.current;
    if (!current || current.status !== "recording") return;
    const point: LivePoint = { lat, lon, ele: altitude ?? null, accuracyM: Number.isFinite(accuracy) ? accuracy : null, time: new Date(fix.timestamp).toISOString() };
    const next = addLivePoint(current, point);
    if (next !== current) {
      trackRef.current = next;
      void putLiveTrack(next);
    }
  }, []);
  const onError = useCallback((error: GeolocationPositionError) => setGeoStatus(geoErrorStatus(error)), []);

  const watch = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setGeoStatus("unsupported");
      return;
    }
    clearWatch();
    setGeoStatus("requesting");
    watchId.current = navigator.geolocation.watchPosition(onPosition, onError, { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 });
  }, [clearWatch, onPosition, onError]);

  const start = useCallback(() => {
    const fresh = startLiveTrack(new Date().toISOString());
    trackRef.current = fresh;
    void putLiveTrack(fresh);
    watch();
  }, [watch]);

  const resume = useCallback(() => {
    if (!trackRef.current) return;
    const next = resumeLiveTrack(trackRef.current);
    trackRef.current = next;
    void putLiveTrack(next);
    watch();
  }, [watch]);

  const pause = useCallback(() => {
    clearWatch();
    setGeoStatus("idle");
    if (!trackRef.current) return;
    const next = pauseLiveTrack(trackRef.current);
    trackRef.current = next;
    void putLiveTrack(next);
  }, [clearWatch]);

  const stop = useCallback(() => {
    clearWatch();
    setGeoStatus("idle");
    if (!trackRef.current) return;
    const next = stopLiveTrack(trackRef.current);
    trackRef.current = next;
    void putLiveTrack(next);
  }, [clearWatch]);

  const discard = useCallback(async () => {
    clearWatch();
    setGeoStatus("idle");
    setPosition(null);
    trackRef.current = null;
    await clearLiveTrack();
  }, [clearWatch]);

  const track = storage.track;
  // Mémoïsés : MapCanvas relance son style dès que ce tableau change d'identité.
  const segments = useMemo(() => (track ? liveTrackSegments(track) : NO_SEGMENTS), [track]);
  // Un point reçu depuis le dernier battement de l'horloge ne doit pas avoir un âge négatif.
  const now = Math.max(tick, (track && lastPointTimeMs(track)) || 0);
  return {
    storageStatus: storage.status,
    track,
    geoStatus,
    position,
    stats: track ? liveTrackStats(track, now) : null,
    lastPointAgeMs: track ? lastPointAgeMs(track, now) : null,
    stale: track ? isLastPointStale(track, now) : false,
    hasPoints: track ? hasLivePoints(track) : false,
    segments,
    gpxText: () => (track ? liveTrackGpx(track) : null),
    start, resume, pause, stop, discard,
  };
}

export type LiveTrack = ReturnType<typeof useLiveTrack>;
