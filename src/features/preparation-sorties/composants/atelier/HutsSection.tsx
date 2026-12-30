"use client";

import { describeHut, HUTS_LICENCE, keptOnText, type KeptHut } from "@/features/preparation-sorties/logique/sortie/huts";
import { fr } from "@/shared/i18n/fr";
import "@/features/preparation-sorties/composants/parcours/huts.css";

type ListProps = {
  huts: KeptHut[];
  /** Absent : la liste se lit seulement. */
  onRemove?: (hut: KeptHut) => void;
  classes: { list: string; link: string; remove?: string };
};

/** Les refuges notés, communs à l’ancienne carte, à l’étape Organisation et à « Relire ». */
export function KeptHutList({ huts, onRemove, classes }: ListProps) {
  return (
    <ul className={classes.list} aria-label={fr.refuges.keptTitle}>
      {huts.map((hut) => (
        <li key={hut.id}>
          <strong>{hut.name}</strong>
          <span>{describeHut(hut)}</span>
          <span>{keptOnText(hut)}</span>
          {hut.link && (
            <a className={classes.link} href={hut.link} target="_blank" rel="noopener">
              {fr.refuges.link}<span className="sr-only"> : {hut.name}</span>
            </a>
          )}
          {onRemove && (
            <button type="button" className={classes.remove} data-tone="danger" onClick={() => onRemove(hut)}>
              Retirer<span className="sr-only"> {hut.name}</span>
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export function KeptHutCredit() {
  return (
    <p className="hint prep-keptcredit">
      {fr.refuges.credit} <a href={HUTS_LICENCE} target="_blank" rel="noopener">CC BY-SA 2.0</a>. {fr.refuges.keptCheck}
    </p>
  );
}

/** La liste de l’ancienne carte : faits copiés un jour donné, à vérifier auprès du refuge. */
export function HutsSection({ huts, onRemove }: { huts: KeptHut[]; onRemove: (id: number) => void }) {
  return (
    <section aria-labelledby="huts-title" className="stack">
      <h2 id="huts-title">{fr.refuges.keptTitle}</h2>
      <p className="hint">{fr.refuges.keptIntro}</p>
      {huts.length === 0 ? (
        <p className="hint">{fr.refuges.keptNone}</p>
      ) : (
        <>
          <KeptHutList huts={huts} onRemove={(hut) => onRemove(hut.id)} classes={{ list: "places kept", link: "hint", remove: "button button-quiet" }} />
          <KeptHutCredit />
        </>
      )}
    </section>
  );
}
