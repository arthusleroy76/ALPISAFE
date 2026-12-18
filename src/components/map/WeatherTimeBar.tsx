"use client";

import { useEffect } from "react";
import { eumetviewAttributionText, WEATHER_LIMITS, type WeatherLayerDef } from "@/domain/weather/layers";
import { fr } from "@/i18n/fr";

const when = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** Entre deux images : un rythme qu'on peut suivre, pas une animation continue. */
const PLAY_INTERVAL_MS = 1200;

/**
 * Barre de temps posée sur la carte, au choix d'une couche météo animée. Jamais de lecture automatique :
 * la personne doit toucher « Lecture ». `legend` : image de légende (DWD) ; sans elle, un texte (RainViewer).
 */
export function WeatherTimeBar({ layer, times, index, playing, imageFailed, serviceFailed, legend, onIndex, onTogglePlay }: {
  layer: WeatherLayerDef;
  /** Heure de validité de chaque image, triées, en millisecondes. */
  times: number[];
  index: number;
  playing: boolean;
  /** Vrai quand l'image de l'heure affichée n'a pas chargé. */
  imageFailed: boolean;
  /** Vrai quand RainViewer n'a pas répondu, ou sa réponse est illisible : aucune image, sur aucune heure. */
  serviceFailed: boolean;
  legend: string | null;
  onIndex: (index: number) => void;
  onTogglePlay: () => void;
}) {
  const last = Math.max(0, times.length - 1);
  const current = times[index];

  // Avance d'une image à la fois, à un rythme fixe ; se met en pause à la dernière image.
  useEffect(() => {
    if (!playing) return;
    if (index >= last) {
      onTogglePlay();
      return;
    }
    const id = window.setInterval(() => onIndex(Math.min(last, index + 1)), PLAY_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [playing, index, last, onIndex, onTogglePlay]);

  return (
    <div className="overlay weather-time-bar" role="group" aria-label="Barre de temps">
      <div className="weather-time-bar-controls">
        <button type="button" onClick={() => onIndex(Math.max(0, index - 1))} disabled={index === 0} aria-label={fr.weatherLayers.previous}>«</button>
        <button type="button" onClick={onTogglePlay} aria-pressed={playing}>{playing ? fr.weatherLayers.pause : fr.weatherLayers.play}</button>
        <button type="button" onClick={() => onIndex(Math.min(last, index + 1))} disabled={index === last} aria-label={fr.weatherLayers.next}>»</button>
        <input
          type="range" min={0} max={last} step={1} value={index} aria-label={fr.weatherLayers.cursor}
          onChange={(event) => onIndex(Number(event.target.value))}
        />
      </div>
      <p data-testid="weather-time-validity">
        {current !== undefined ? `${layer.source === "eumetsat" ? `${fr.weatherLayers.approx} ` : ""}${when.format(current)}` : "heure inconnue"} (heure de ton appareil) · {fr.weatherLayers.nature[layer.nature]}
      </p>
      {serviceFailed && <p className="banner" data-testid="weather-service-error">{fr.weatherLayers.radarFailed}</p>}
      {!serviceFailed && imageFailed && <p className="banner" data-testid="weather-image-error">{fr.weatherLayers.noImage}</p>}
      {layer.source === "eumetsat"
        ? <p className="hint">{layer.mesh} · {fr.weatherLayers.cloudsShort}</p>
        : <p className="hint">{layer.mesh} · {WEATHER_LIMITS[layer.nature]}</p>}
      <details className="weather-time-bar-more">
        <summary>Légende</summary>
      {layer.source === "eumetsat" && <p className="hint">{WEATHER_LIMITS.satellite}</p>}
      {layer.source === "dwd"
        ? legend && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={legend} alt={fr.weatherLayers.legendAlt(layer.label)} className="weather-legend-image" />
          )
        : <p className="hint">{layer.source === "eumetsat" ? fr.weatherLayers.cloudsLegend : fr.weatherLayers.rainviewerLegend}</p>}
      </details>
      <p className="hint">
        <a href={layer.attributionUrl} target="_blank" rel="noopener">{layer.source === "eumetsat" ? eumetviewAttributionText(current === undefined ? undefined : new Date(current).toISOString()) : layer.attributionText}</a>
      </p>
      <p className="hint">{fr.weatherLayers.caution}</p>
    </div>
  );
}
