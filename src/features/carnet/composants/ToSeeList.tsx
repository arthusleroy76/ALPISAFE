"use client";

import Link from "next/link";
import { remaining } from "@/features/carnet/logique/lectures";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frReste as t } from "@/shared/i18n/fr-reste";
import { useNow } from "@/shared/hooks/useNow";

/** Sur la prochaine sortie : les étapes à voir, ce qui a été lu et quand, et la décision déjà prise. */
export default function ToSeeList({ outing }: { outing: SavedOuting }) {
  const now = useNow();
  if (!now) return null;
  const { steps, reads, decision } = remaining(outing, now);
  return (
    <div className="carnet-todo">
      {steps.length > 0 && (
        <>
          <h3 id="carnet-todo-title">{t.title}</h3>
          <ul aria-labelledby="carnet-todo-title">
            {steps.map((step) => (
              <li key={step.id}>
                <Link className="link-action link-row" href={prepHref(step.id, outing.id)} prefetch={false}>
                  <strong>{step.label}</strong> <span>{[step.word, step.detail].filter(Boolean).join(" · ")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {reads.map((line) => <p key={line} className="carnet-meta">{line}</p>)}
      {decision && <p>{decision.text}{decision.stale && <> {decision.stale}</>}</p>}
      {steps.length === 0 && <p className="carnet-meta">{t.notValidation}</p>}
    </div>
  );
}
