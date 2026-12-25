"use client";

import type { KeyboardEvent } from "react";
import type { RailId } from "@/features/carte/logique/rail";

export type RailItem = { id: RailId; label: string; state: string };

/**
 * Le parcours de la page, dans l'ordre : chaque case dit ce qui est fait ou ce qui reste à voir, jamais un score.
 * Garde la sémantique d'onglets : flèches gauche et droite, une seule case dans l'ordre de tabulation.
 */
export function SortieRail({ items, current, onOpen }: { items: RailItem[]; current: RailId | null; onOpen: (id: RailId) => void }) {
  const move = (event: KeyboardEvent, from: RailId) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const next = items[(items.findIndex((item) => item.id === from) + step + items.length) % items.length].id;
    onOpen(next);
    document.getElementById(`tab-${next}`)?.focus();
  };
  return (
    <div role="tablist" aria-label="Parcours de la sortie" className="tabs rail">
      {items.map((item) => (
        <button
          key={item.id} type="button" role="tab" id={`tab-${item.id}`} aria-selected={current === item.id} aria-controls="panel-content"
          tabIndex={current === item.id || (current === null && item.id === "trace") ? 0 : -1}
          onClick={() => onOpen(item.id)} onKeyDown={(event) => move(event, item.id)}
        >
          <span className="rail-label">{item.label}</span>
          <span className="rail-state">{item.state}</span>
        </button>
      ))}
    </div>
  );
}
