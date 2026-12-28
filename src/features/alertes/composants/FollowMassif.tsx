"use client";

import { useId } from "react";
import { MASSIFS } from "@/features/meteo-avalanches/avalanches/logique/bra";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frCompte } from "@/shared/i18n/fr-compte";
import { getFollows, setFollow, useFollows } from "@/features/alertes/donnees/follow-store";

const t = frCompte.alerts;

/** Le massif dont le niveau est suivi pour cette sortie : choisi, jamais déduit du point de départ. */
export function FollowMassif({ outing }: { outing: SavedOuting }) {
  const entry = useFollows()[outing.id];
  const hintId = useId();
  if (!entry) return null;

  const choose = async (massif: number | null) => {
    setFollow(outing.id, { ...entry, massif, observation: { bulletins: entry.observation.bulletins, forecast: entry.observation.forecast } });
    if (massif === null || !outing.details.date) return;
    // Premier instantané du niveau : il sert de point de comparaison, sans alerte.
    const { observeFrenchLevel, FRENCH_SOURCE } = await import("@/features/alertes/donnees/follow-observe");
    const level = await observeFrenchLevel(massif, outing.details.date);
    const current = getFollows()[outing.id];
    if (level && current && current.massif === massif) setFollow(outing.id, { ...current, observation: { ...current.observation, levels: { [FRENCH_SOURCE]: level } } });
  };

  return (
    <>
      <div className="field">
        <label>
          <span>{t.massifLabel}</span>
          <select value={entry.massif ?? ""} aria-describedby={hintId} onChange={(event) => void choose(event.target.value ? Number(event.target.value) : null)}>
            <option value="">{t.massifNone}</option>
            {MASSIFS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
      </div>
      <p id={hintId} className="hint">{t.massifHint}</p>
    </>
  );
}
