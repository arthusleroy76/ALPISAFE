import type { ReactNode } from "react";

/**
 * Explication repliée sous une ligne courte : ce qui part sur le réseau reste à un geste,
 * sans charger le panneau. Fermée au départ ; le texte n'est jamais supprimé.
 */
export function More({ label = "Ce qui part", children }: { label?: string; children: ReactNode }) {
  return (
    <details className="more">
      <summary>{label}</summary>
      <p className="hint">{children}</p>
    </details>
  );
}
