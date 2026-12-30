"use client";

import Link from "next/link";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { useSavedOutings } from "@/features/preparation-sorties/donnees/outing-store";

/** Un lien vers l'étape Conditions de chaque sortie gardée : c'est elle qui garde les retours et le bulletin d'avalanche. */
export function OutingLinks({ id, title, label, empty }: { id: string; title: string; label: (outing: string) => string; empty: string }) {
  const { outings } = useSavedOutings();
  return (
    <section className="stack meteo-add" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {outings.length ? (
        <ul className="meteo-note-links">
          {outings.map((outing) => <li key={outing.id}><Link className="link-action link-row" href={prepHref("conditions", outing.id)} prefetch={false}>{label(outing.title)}</Link></li>)}
        </ul>
      ) : <p><Link className="link-action" href="/fr/preparer" prefetch={false}>{empty}</Link></p>}
    </section>
  );
}
