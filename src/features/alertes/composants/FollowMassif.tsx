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
    // Rien de l'ancien massif ne se compare au nouveau.
    const { bulletins, forecast, digests } = entry.observation;
    const others = Object.fromEntries(Object.entries(digests ?? {}).filter(([source]) => source !== "Météo-France"));
    // La date de l'ancien massif part aussi : sans son contenu, elle passerait pour un suivi d'avant la comparaison.
    const dates = Object.fromEntries(Object.entries(bulletins).filter(([source]) => source !== "Météo-France"));
    setFollow(outing.id, { ...entry, massif, same: entry.same?.filter((item) => item.source !== "Météo-France"), observation: { bulletins: dates, forecast, digests: others } });
    if (massif === null) return;
    // Premier instantané du massif : il sert de point de comparaison, sans alerte.
    const { observeFrench, FRENCH_SOURCE } = await import("@/features/alertes/donnees/follow-observe");
    const french = await observeFrench(massif, outing.details.date);
    const current = getFollows()[outing.id];
    if (!french || !current || current.massif !== massif) return;
    setFollow(outing.id, {
      ...current,
      observation: {
        ...current.observation,
        digests: { ...current.observation.digests, [FRENCH_SOURCE]: french.digest },
        ...(french.level ? { levels: { [FRENCH_SOURCE]: french.level } } : {}),
      },
    });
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
