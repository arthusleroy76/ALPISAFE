"use client";

import { LAYER_GROUPS, type LayerGroupId, type LayerVisibility } from "@/map/layers";

export function LayersPanel({ layers, ignActive, onToggle }: {
  layers: LayerVisibility;
  ignActive: boolean;
  onToggle: (id: LayerGroupId, visible: boolean) => void;
}) {
  return (
    <div className="stack">
      {ignActive && <p className="notice">Le fond IGN est une image : ces couches concernent Topo Alpes. Change de fond pour les voir.</p>}
      <fieldset className="checks">
        <legend>Couches de Topo Alpes</legend>
        {LAYER_GROUPS.map((group) => (
          <label key={group.id}>
            <input type="checkbox" checked={layers[group.id]} onChange={(event) => onToggle(group.id, event.target.checked)} />
            <span>{group.label}</span>
          </label>
        ))}
      </fieldset>
      <p className="hint">Données OpenStreetMap : leur présence et leur détail varient selon le zoom et le secteur. Un refuge affiché n’est pas annoncé ouvert.</p>
      <section aria-labelledby="legend-title">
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
      <p className="hint">Pas encore disponibles : pentes et orientations, points d’eau, météo, neige, bulletins d’avalanche, webcams, fermetures.</p>
    </div>
  );
}
