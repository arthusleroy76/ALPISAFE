"use client";

import Link from "next/link";
import { when } from "@/features/preparation-sorties/composants/atelier/when";
import { MASSIFS, type Massif } from "@/features/massifs/massifs";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { fr } from "@/shared/i18n/fr";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";
import { useSavedOutings } from "@/features/preparation-sorties/donnees/outing-store";

const t = frExplorateur.traceStart;

/**
 * Points de départ réels sous la recherche : la dernière préparation enregistrée sur l'appareil, puis les massifs
 * du site. Rien d'inventé : sans préparation enregistrée, la ligne n'existe pas.
 */
export function SortieStart({ onOpen, onMassif }: { onOpen: (saved: SavedOuting) => void; onMassif: (massif: Massif) => void }) {
  const { outings } = useSavedOutings();
  const open = outings.filter((outing) => outing.status !== "faite" && outing.status !== "annulee");
  const last = open[0];
  return (
    <div className="stack sortie-start">
      {last && (
        <section aria-labelledby="sortie-resume" className="plain resume">
          <h2 id="sortie-resume" className="trace-question">{t.resumeTitle(open.length)}</h2>
          <p><strong>{last.title}</strong></p>
          <p className="hint">Enregistrée le {when.format(new Date(last.savedAt))}{!last.main ? ` · ${fr.saved.noTrack}` : last.main.demo ? " · trace fictive" : ""}</p>
          {last.main ? (
            <button type="button" className="button" data-tone="valide" onClick={() => onOpen(last)}>{t.resume}</button>
          ) : (
            <Link className="button" data-tone="valide" href={prepHref(last.prep?.step ?? "lieu", last.id)}>{fr.saved.resumePrep}</Link>
          )}
        </section>
      )}
      <section aria-labelledby="sortie-massifs" className="plain">
        <h2 id="sortie-massifs" className="trace-question">{t.massifs}</h2>
        <ul className="massif-chips">
          {MASSIFS.map((massif) => (
            <li key={massif.slug}><button type="button" className="chip-button" onClick={() => onMassif(massif)}>{massif.name}</button></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
