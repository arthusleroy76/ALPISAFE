"use client";

import type { ReactNode } from "react";
import { Fold } from "@/components/ui/Fold";
import { LAYER_GROUPS, type LayerGroupId, type LayerVisibility } from "@/map/layers";
import { ASPECT_MIN_SLOPE, ASPECT_MIN_ZOOM } from "@/domain/terrain/aspect";
import { COMPUTED_SLOPES_MIN_ZOOM } from "@/domain/terrain/slope";
import { WEATHER_LAYERS, type WeatherLayerId } from "@/domain/weather/layers";
import { fr } from "@/i18n/fr";
import { AspectsLegend } from "./AspectsLegend";
import { ComputedSlopesLegend, SlopesLegend } from "./SlopesLegend";
import { bulletinAvailable, providers } from "@/providers";

const t = fr.explore;

export type ShownLayer = { id: LayerGroupId | "weather" | "pistes"; label: string };

/** Ce qui est posé sur le fond de carte, à la demande : les détails du fond Topo Alpes n'en font pas partie. */
export function shownLayers({ layers, slopesAvailable, aspectsAvailable, weatherLayer, pistes }: {
  layers: LayerVisibility; slopesAvailable: boolean; aspectsAvailable: boolean; weatherLayer: WeatherLayerId | "none"; pistes: boolean;
}): ShownLayer[] {
  const added: Array<ShownLayer | false> = [
    weatherLayer !== "none" && { id: "weather", label: WEATHER_LAYERS.find((layer) => layer.id === weatherLayer)!.label },
    slopesAvailable && layers.slopes && { id: "slopes", label: "Pentes de plus de 30° (IGN)" },
    aspectsAvailable && layers.computedSlopes && { id: "computedSlopes", label: "Pentes de plus de 30° (calculées)" },
    aspectsAvailable && layers.aspects && { id: "aspects", label: "Orientation des versants (calculée)" },
    layers.glacierOutlines1973 && { id: "glacierOutlines1973", label: "Contours des glaciers en 1973 (Suisse)" },
    layers.glacierOutlines2023 && { id: "glacierOutlines2023", label: "Contours des glaciers en 2023 (Suisse)" },
    pistes && { id: "pistes", label: t.skiPistes },
  ];
  return added.filter((layer) => layer !== false);
}

export function LayersPanel({ layers, shown, ignActive, slopesAvailable, aspectsAvailable, weatherLayer, weatherValidity, isOpen, onFold, onToggle, onWeatherLayer, onRemovePistes, onFindSki }: {
  layers: LayerVisibility;
  shown: ShownLayer[];
  ignActive: boolean;
  slopesAvailable: boolean;
  /** Orientations calculées sur le relief : seulement si un relief est branché. */
  aspectsAvailable: boolean;
  /** Couche météo animée choisie, une à la fois, ou « aucune ». */
  weatherLayer: WeatherLayerId | "none";
  /** Heure et nature de l'image météo affichée. */
  weatherValidity: string | null;
  isOpen: (key: string) => boolean;
  onFold: (key: string) => void;
  onToggle: (id: LayerGroupId, visible: boolean) => void;
  onWeatherLayer: (id: WeatherLayerId | "none") => void;
  onRemovePistes: () => void;
  /** Absent quand Overpass est coupé. Ouvre la recherche : aucune demande ne part ici. */
  onFindSki?: () => void;
}) {
  const remove = (id: ShownLayer["id"]) => (id === "weather" ? onWeatherLayer("none") : id === "pistes" ? onRemovePistes() : onToggle(id, false));
  const group = (key: string, title: string, children: ReactNode) => (
    <Fold title={title} open={isOpen(key)} onToggle={() => onFold(key)}>{children}</Fold>
  );
  return (
    <div className="stack">
      <section aria-labelledby="shown-title" className="stack">
        <h2 id="shown-title">{t.shown}</h2>
        {shown.length === 0 && <p className="hint">{t.noneShown}</p>}
        {shown.length > 0 && (
          <ul className="shown-layers" aria-labelledby="shown-title">
            {shown.map((layer) => (
              <li key={layer.id}>
                <div className="shown-head">
                  <span>
                    <strong>{layer.label}</strong>
                    {layer.id === "weather" && weatherValidity && <small>{weatherValidity}</small>}
                  </span>
                  <button type="button" className="button button-quiet" aria-label={t.removeName(layer.label)} onClick={() => remove(layer.id)}>{t.remove}</button>
                </div>
                {layer.id === "slopes" && <SlopesLegend />}
                {layer.id === "computedSlopes" && <ComputedSlopesLegend />}
                {layer.id === "aspects" && <AspectsLegend />}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="add-title" className="folds">
        <h2 id="add-title">{t.add}</h2>
        {group("meteo", t.weather, 
          <fieldset className="checks">
        <legend className="sr-only">{fr.weatherLayers.legend}</legend>
        <label>
          <input type="radio" name="weather-layer" checked={weatherLayer === "none"} onChange={() => onWeatherLayer("none")} />
          <span>{fr.weatherLayers.none}</span>
        </label>
        {WEATHER_LAYERS.filter((layer) => layer.source !== "eumetsat" || providers.eumetview.enabled).map((layer) => (
          <label key={layer.id}>
            <input type="radio" name="weather-layer" checked={weatherLayer === layer.id} onChange={() => onWeatherLayer(layer.id)} />
            <span>{layer.label}</span>
          </label>
        ))}
      </fieldset>)}
        {(slopesAvailable || aspectsAvailable || onFindSki) && group("pentes", t.slopes, (
          <>
            {(slopesAvailable || aspectsAvailable) && <fieldset className="checks">
            <legend>Par-dessus la carte</legend>
            {slopesAvailable && (
              <label>
                <input type="checkbox" checked={layers.slopes} onChange={(event) => onToggle("slopes", event.target.checked)} />
                <span>
                  Pentes de plus de 30° (IGN)
                  <small>France seulement, sur les deux fonds, à partir du zoom 10,5</small>
                </span>
              </label>
            )}
            {aspectsAvailable && (
              <label>
                <input type="checkbox" checked={layers.computedSlopes} onChange={(event) => onToggle("computedSlopes", event.target.checked)} />
                <span>
                  Pentes de plus de 30° (calculées)
                  <small>Tout l’arc alpin, moins fines que celles de l’IGN, à partir du zoom {COMPUTED_SLOPES_MIN_ZOOM}</small>
                </span>
              </label>
            )}
            {aspectsAvailable && (
              <label>
                <input type="checkbox" checked={layers.aspects} onChange={(event) => onToggle("aspects", event.target.checked)} />
                <span>
                  Orientation des versants (calculée)
                  <small>Tout l’arc alpin, pentes de {ASPECT_MIN_SLOPE}° et plus, à partir du zoom {ASPECT_MIN_ZOOM}</small>
                </span>
              </label>
            )}
          </fieldset>}
            {onFindSki && <button type="button" className="button" onClick={onFindSki}>{t.findSki}</button>}
          </>
        ))}
        {group("glaciers", t.glaciers, (
          <>
            <fieldset className="checks">
        <legend>Contours des glaciers (Suisse)</legend>
        <label>
          <input type="checkbox" checked={layers.glacierOutlines1973} onChange={(event) => onToggle("glacierOutlines1973", event.target.checked)} />
          <span>Contours des glaciers en 1973 (Suisse)</span>
        </label>
        <label>
          <input type="checkbox" checked={layers.glacierOutlines2023} onChange={(event) => onToggle("glacierOutlines2023", event.target.checked)} />
          <span>Contours des glaciers en 2023 (Suisse)</span>
        </label>
      </fieldset>
      <p className="hint">
        Source : GLAMOS, inventaires suisses des glaciers 1973 et 2023, CC BY 4.0. Contours simplifiés à 25 m ; 1973 : photographies aériennes, 2023 : prises de vue de 2021 à 2024.
        Un contour ne dit rien du passage praticable aujourd’hui ; vérifie une observation récente.
      </p>
          </>
        ))}
        {group("topo", t.topo, (
          <>
            {ignActive && <p className="notice">Le fond IGN est une image : ces couches concernent Topo Alpes. Change de fond pour les voir.</p>}
      <fieldset className="checks">
        <legend>Couches de Topo Alpes</legend>
        {LAYER_GROUPS.map((group) => (
          <label key={group.id}>
            <input type="checkbox" checked={layers[group.id]} onChange={(event) => onToggle(group.id, event.target.checked)} />
            <span>
              {group.label}
              {"from" in group && <small>{"detail" in group ? group.detail : `à partir du zoom ${group.from}`}</small>}
            </span>
          </label>
        ))}
      </fieldset>
      <p className="hint">Données OpenStreetMap : leur présence et leur détail varient selon le zoom et le secteur. L’absence d’un objet sur la carte ne veut pas dire qu’il n’existe pas.</p>
      <ul className="limits" aria-label="Ce que ces couches ne disent pas">
        <li>Un refuge ou un abri affiché n’est ni annoncé ouvert ni vérifié ; les abribus comptent parmi les abris.</li>
        <li>Un point d’eau est noté « eau potable » par des contributeurs : débit, potabilité et gel ne sont pas vérifiés. Les sources naturelles n’y sont pas.</li>
        <li>Les crêtes dessinées sont incomplètes et ne disent pas si elles sont praticables.</li>
        <li>Gares, arrêts et remontées : ni horaires ni service vérifiés. Les domaines skiables ne figurent pas dans ces données : cherche-les dans la section « Domaines skiables ».</li>
      </ul>
          </>
        ))}
      </section>
      <section aria-labelledby="legend-title" className="plain">
        <h2 id="legend-title">Légende des traces</h2>
        <ul className="legend">
          <li><span className="swatch swatch-track" aria-hidden="true" />Trace enregistrée (trait plein)</li>
          <li><span className="swatch swatch-route" aria-hidden="true" />Route planifiée, en ligne droite (pointillés)</li>
          <li><span className="swatch swatch-variant" aria-hidden="true" />Variante comparée (trait mixte)</li>
          <li><span className="swatch-letter" aria-hidden="true">D</span>Départ</li>
          <li><span className="swatch-letter swatch-letter-full" aria-hidden="true">A</span>Arrivée (« DA » quand la boucle revient au départ)</li>
        </ul>
        <p className="hint">La couleur d’une trace n’indique ni une difficulté ni un niveau de danger.</p>
      </section>
      <p className="hint">Pas encore disponibles : {slopesAvailable ? "pentes de l’IGN hors de France" : "pentes de l’IGN"}, nuages prévus{providers.eumetview.enabled ? " (les images satellite passées sont dans « Météo animée »)" : ""}, {bulletinAvailable ? "carte des bulletins d’avalanche" : "bulletins d’avalanche"}, webcams, fermetures.</p>
    </div>
  );
}
