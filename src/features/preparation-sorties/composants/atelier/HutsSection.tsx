"use client";

import { describeHut, type KeptHut } from "@/features/preparation-sorties/logique/sortie/huts";
import { fr } from "@/shared/i18n/fr";

const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Les refuges notés depuis l'onglet Explorer : faits copiés un jour donné, à vérifier auprès du refuge. */
export function HutsSection({ huts, onRemove }: { huts: KeptHut[]; onRemove: (id: number) => void }) {
  return (
    <section aria-labelledby="huts-title" className="stack">
      <h2 id="huts-title">{fr.refuges.keptTitle}</h2>
      <p className="hint">{fr.refuges.keptIntro}</p>
      {huts.length === 0 ? (
        <p className="hint">{fr.refuges.keptNone}</p>
      ) : (
        <>
          <ul className="places kept" aria-label={fr.refuges.keptTitle}>
            {huts.map((hut) => (
              <li key={hut.id}>
                <strong>{hut.name}</strong>
                <span>{describeHut(hut)}</span>
                <span>{fr.refuges.keptDay(day.format(new Date(`${hut.keptOn}T00:00:00Z`)))}</span>
                <button type="button" className="button button-quiet" onClick={() => onRemove(hut.id)}>
                  Retirer<span className="sr-only"> {hut.name}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="hint">{fr.refuges.keptCheck}</p>
        </>
      )}
    </section>
  );
}
