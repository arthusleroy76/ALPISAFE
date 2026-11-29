"use client";

import { MASSIFS, type Massif } from "@/content/massifs";

export function MassifsPanel({ onSelect, onAll }: { onSelect: (massif: Massif) => void; onAll: () => void }) {
  return (
    <div className="stack">
      <button type="button" className="button" onClick={onAll}>Voir tout l’arc alpin</button>
      <ul className="massifs">
        {MASSIFS.map((massif) => (
          <li key={massif.slug}>
            <button type="button" onClick={() => onSelect(massif)}>
              <strong>{massif.name}</strong>
              <span>{massif.countries}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
