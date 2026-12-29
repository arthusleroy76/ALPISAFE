"use client";

import { useEffect, useId, useState } from "react";
import { Icon } from "@/ui/composants/Icon";
import { eumetviewAttributionText, WEATHER_LIMITS, type WeatherLayerDef } from "@/features/meteo-avalanches/meteo/logique/layers";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";

const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });
const hour = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

/** « 18 décembre à 11:00 », ou « 18 décembre, vers 11:00 » quand le service sert l'image la plus proche sans le dire. */
export function timeLabel(time: number, approximate: boolean): string {
  return approximate ? `${day.format(time)}, ${frExplorateur.weatherLayers.approx} ${hour.format(time)}` : `${day.format(time)} à ${hour.format(time)}`;
}

const utcDay = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });

/** Jour d'une image quotidienne : le jour UTC demandé au service, quel que soit le fuseau de l'appareil. */
export const dayLabel = (time: number): string => utcDay.format(time);

/** Entre deux images : un rythme qu'on peut suivre, pas une animation continue. */
const PLAY_INTERVAL_MS = 1200;

/**
 * Barre de temps posée sur la carte, au choix d'une couche météo animée. Jamais de lecture automatique :
 * la personne doit toucher « Lecture ». Compacte : commandes, heure et nature, crédit ; le reste est dans « Légende ».
 * `legend` : image de légende (DWD) ; sans elle, un texte (RainViewer, EUMETSAT, NASA).
 */
export function WeatherTimeBar({ layer, times, index, playing, imageFailed, serviceFailed, legend, onIndex, onTogglePlay, onChangeLayer, cloudsLegend = frExplorateur.weatherLayers.cloudsLegend }: {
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
  /** Sur téléphone, le choix des couches est dans le panneau replié : ce bouton le rouvre. Sans lui, pas de bouton. */
  onChangeLayer?: () => void;
  /** Le texte des nuages renvoie au tableau des heures à venir, qui n'a pas le même nom partout. */
  cloudsLegend?: string;
}) {
  const last = Math.max(0, times.length - 1);
  const current = times[index];
  const [open, setOpen] = useState(false);
  const moreId = useId();
  const daily = layer.source === "gibs";
  const label = current === undefined ? "heure inconnue" : daily ? dayLabel(current) : timeLabel(current, layer.source === "eumetsat");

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
    <div className="overlay weather-time-bar" data-layer={layer.id} role="group" aria-label="Barre de temps">
      <div className="weather-time-bar-controls">
        <button type="button" className="button button-rond" onClick={() => onIndex(Math.max(0, index - 1))} disabled={index === 0} aria-label={frExplorateur.weatherLayers.previous}>«</button>
        <button type="button" className="button button-petit" onClick={onTogglePlay} aria-pressed={playing}>{playing ? frExplorateur.weatherLayers.pause : frExplorateur.weatherLayers.play}</button>
        <button type="button" className="button button-rond" onClick={() => onIndex(Math.min(last, index + 1))} disabled={index === last} aria-label={frExplorateur.weatherLayers.next}>»</button>
        {/* Dans la rangée des commandes : une rangée de plus couperait le crédit sur un petit écran. */}
        {onChangeLayer && <button type="button" className="button button-rond weather-time-bar-change" onClick={onChangeLayer} aria-label={frExplorateur.explore.changeLayer} title={frExplorateur.explore.changeLayer}><Icon name="layers" /></button>}
        <input
          type="range" min={0} max={last} step={1} value={index} aria-label={daily ? frExplorateur.weatherLayers.dayCursor : frExplorateur.weatherLayers.cursor} aria-valuetext={label}
          onChange={(event) => onIndex(Number(event.target.value))}
        />
      </div>
      <p data-testid="weather-time-validity">
        {label}{daily ? "" : " (heure de ton appareil)"} · {frExplorateur.weatherLayers.nature[layer.nature]}
      </p>
      {/* Visible sans ouvrir la légende : une zone nuageuse est aussi transparente qu'un sol sans neige. */}
      {daily && <p className="hint">{frExplorateur.weatherLayers.snowUnknown}</p>}
      {serviceFailed && <p className="banner" data-testid="weather-service-error">{frExplorateur.weatherLayers.radarFailed}</p>}
      {!serviceFailed && imageFailed && <p className="banner" data-testid="weather-image-error">{daily ? frExplorateur.weatherLayers.noImageDay : frExplorateur.weatherLayers.noImage}</p>}
      <div className="weather-time-bar-foot">
        <p className="hint">
          <a href={layer.attributionUrl} target="_blank" rel="noopener">
            {layer.source === "eumetsat" ? eumetviewAttributionText(current === undefined ? undefined : new Date(current).toISOString()) : layer.attributionText}
          </a>
        </p>
        <button type="button" className="button button-petit weather-time-bar-toggle" aria-expanded={open} aria-controls={moreId} onClick={() => setOpen((now) => !now)}>Légende</button>
      </div>
      <div id={moreId} className="weather-time-bar-more" hidden={!open}>
        {layer.source === "eumetsat"
          ? <p className="hint">{layer.mesh} · {WEATHER_LIMITS.satellite}</p>
          : <p className="hint">{daily && current !== undefined ? `${frExplorateur.weatherLayers.snowSeen(dayLabel(current))} ` : ""}{layer.mesh} · {WEATHER_LIMITS[layer.nature]}</p>}
        {layer.source === "dwd"
          ? legend && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={legend} alt={frExplorateur.weatherLayers.legendAlt(layer.label)} className="weather-legend-image" />
            )
          : <p className="hint">{daily ? frExplorateur.weatherLayers.snowLegend : layer.source === "eumetsat" ? cloudsLegend : frExplorateur.weatherLayers.rainviewerLegend}</p>}
        {layer.acknowledgement && <p className="hint">{layer.acknowledgement}</p>}
        <p className="hint">{frExplorateur.weatherLayers.caution}</p>
      </div>
    </div>
  );
}
