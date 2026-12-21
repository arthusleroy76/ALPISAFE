"use client";

import { useId, type ReactNode } from "react";

/**
 * Ligne repliée du panneau. Le contenu reste monté : replier ne perd ni résultats ni choix.
 * `pinned` : la ligne n'est plus repliable (un suivi GPS en cours ne se cache pas).
 */
export function Fold({ id, title, hint, open, onToggle, pinned = false, children }: {
  /** Repère pour y placer le clavier depuis un autre endroit du panneau. */
  id?: string;
  title: string;
  hint?: string;
  open: boolean;
  onToggle: () => void;
  pinned?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const bodyId = useId();
  const shown = open || pinned;
  return (
    <section className="fold" aria-labelledby={titleId} data-fold={id}>
      <h2>
        {pinned ? <span id={titleId} className="fold-title">{title}</span> : (
          <button type="button" className="fold-toggle" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
            <span className="fold-text">
              <span id={titleId} className="fold-title entry-title">{title}</span>
              {hint && <small>{hint}</small>}
            </span>
            <span className="fold-mark" aria-hidden="true" />
          </button>
        )}
      </h2>
      <div id={bodyId} className="stack fold-body" hidden={!shown}>{children}</div>
    </section>
  );
}
