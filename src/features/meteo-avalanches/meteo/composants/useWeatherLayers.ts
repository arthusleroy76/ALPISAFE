"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { fetchRainviewer, type RainviewerAnswer } from "@/features/meteo-avalanches/meteo/donnees/rainviewer";
import { layerStart, layerTiles, layerTimes } from "@/features/meteo-avalanches/meteo/logique/layer-state";
import { dwdLegendUrl, eumetviewAttributionText, eumetviewRefresh, RAINVIEWER_MAXZOOM, weatherLayerById, type WeatherLayerId } from "@/features/meteo-avalanches/meteo/logique/layers";
import { providers } from "@/shared/providers";

/** Les images satellite se renouvellent toutes les 30 min : un contrôle toutes les 10 min suffit. */
const CLOUDS_REFRESH_MS = 10 * 60_000;
/** RainViewer publie une image toutes les 10 min et retire les plus anciennes. */
const RADAR_STALE_MS = 10 * 60_000;

/** Météo animée : éteinte par défaut, une couche à la fois. Rien ne part vers un fournisseur d'images avant ce choix. */
export function useWeatherLayers() {
  const [id, setId] = useState<WeatherLayerId | "none">("none");
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [radar, setRadar] = useState<RainviewerAnswer | null>(null);
  const radarAt = useRef(0);
  // Les heures partent de celle du choix de la couche, jamais du rendu du serveur.
  const [frameTimes, setFrameTimes] = useState<string[]>([]);

  const def = id === "none" ? null : weatherLayerById(id);
  const times = layerTimes(def, frameTimes, radar);
  const index = Math.min(frame, Math.max(0, times.length - 1));
  const tiles = layerTiles(def, frameTimes, index, radar, providers);

  const choose = (next: WeatherLayerId | "none") => {
    const start = layerStart(next === "none" ? null : weatherLayerById(next).source, new Date());
    setId(next);
    setFrameTimes(start.frames);
    setFrame(start.index);
    setPlaying(false);
    setImageFailed(false);
    // Une panne ou une liste ancienne est redemandée au prochain choix du radar.
    if (next === "radar" && (radar?.status === "failed" || Date.now() - radarAt.current > RADAR_STALE_MS)) setRadar(null);
  };

  // Page laissée ouverte : les heures des nuages se recalculent toutes les 10 min et au retour sur l'onglet, jamais pendant la lecture.
  const refreshClouds = useEffectEvent(() => {
    if (playing) return;
    const next = eumetviewRefresh(frameTimes, index, new Date());
    if (next.times === frameTimes) return;
    setFrameTimes(next.times);
    setFrame(next.index);
  });
  const cloudsActive = def?.source === "eumetsat";
  useEffect(() => {
    if (!cloudsActive) return;
    const timer = window.setInterval(() => refreshClouds(), CLOUDS_REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshClouds();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [cloudsActive]);

  useEffect(() => {
    if (id !== "radar" || radar) return;
    let cancelled = false;
    void fetchRainviewer().then((answer) => {
      if (cancelled) return;
      radarAt.current = Date.now();
      setRadar(answer);
    });
    return () => {
      cancelled = true;
    };
  }, [id, radar]);

  const layer = useMemo(
    () => (def && tiles
      ? {
        id: def.id, tiles, tileSize: def.tileSize ?? 256, opacity: def.opacity, paint: def.paint,
        maxzoom: def.source === "rainviewer" ? RAINVIEWER_MAXZOOM : def.maxzoom,
        attribution: def.source === "eumetsat" ? eumetviewAttributionText(frameTimes.at(-1)) : def.attributionText,
      }
      : null),
    [def, tiles, frameTimes],
  );
  // Un échec ne vaut que pour l'image affichée : une autre adresse repart sans message.
  const [seenTiles, setSeenTiles] = useState(tiles);
  if (seenTiles !== tiles) {
    setSeenTiles(tiles);
    setImageFailed(false);
  }
  // Next met la page de côté sans la démonter : l'échec ne l'y suit pas.
  useEffect(() => () => setImageFailed(false), []);

  /** Ce qu'il faut à `WeatherTimeBar`, ou rien tant qu'aucune couche n'est choisie. */
  const bar = def && {
    layer: def, times, index, playing, imageFailed,
    serviceFailed: def.source === "rainviewer" && radar?.status === "failed",
    legend: def.source === "dwd" ? dwdLegendUrl(providers.dwdWms.url, def.layer!) : null,
    onIndex: setFrame,
    onTogglePlay: () => {
      // Depuis la dernière image, « Lecture » repart du début.
      if (!playing && index >= times.length - 1) setFrame(0);
      setPlaying((now) => !now);
    },
  };

  return { id, def, choose, time: times[index] as number | undefined, layer, bar, onImageError: () => setImageFailed(true) };
}
