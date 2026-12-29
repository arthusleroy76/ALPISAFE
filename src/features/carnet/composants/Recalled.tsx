"use client";

import { recall } from "@/features/carnet/logique/rappel";
import { useSavedOutings } from "@/features/preparation-sorties/donnees/outing-store";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frCompteRendu } from "@/shared/i18n/fr-compte-rendu";
import { dayLabel } from "./outing-text";

const t = frCompteRendu.recall;

/** Sur « Relire » : ce que la personne avait noté d'une sortie faite. Rien à rappeler, rien à l'écran. */
export default function Recalled({ outing }: { outing: SavedOuting }) {
  const found = recall(outing, useSavedOutings().outings);
  if (!found.length) return null;
  return (
    <section className="prep-part prep-recall" aria-labelledby="prep-recall">
      <h2 id="prep-recall">{t.title}</h2>
      <div>
        <p className="hint">{t.limit}</p>
        <ul className="prep-opinions">
          {found.map((item) => (
            <li key={item.id}>{t.line(dayLabel(item.on).replace(/^./, (first) => first.toLocaleUpperCase("fr-FR")), item.title)}<p className="prep-line-text">{item.text}</p></li>
          ))}
        </ul>
      </div>
    </section>
  );
}
