"use client";

import type { KeptHut } from "@/features/preparation-sorties/logique/sortie/huts";
import { describeHut, hutLink, HUTS_LICENCE, HUTS_ODBL, hutSources, keptOnText } from "@/features/preparation-sorties/logique/sortie/huts-texte";
import { fr } from "@/shared/i18n/fr";
import { notedPlaceTexts } from "@/shared/i18n/fr-lieux-notes";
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
      {huts.map((hut) => {
        const link = hutLink(hut);
        // Notre propre adresse s’écrit en entier : sur papier, elle se lit avec le nom du site. Liste rendue dans le navigateur seulement.
        const href = link && (typeof hut.id === "string" ? new URL(link.href, location.origin).href : link.href);
        return (
          <li key={hut.id}>
            <strong>{hut.name}</strong>
            <span>{describeHut(hut)}</span>
            <span>{keptOnText(hut)}</span>
            {link && (
              <a className={classes.link} href={href!} target="_blank" rel="noopener">
                {link.label}<span className="sr-only"> : {hut.name}</span>
              </a>
            )}
            {onRemove && (
              <button type="button" className={classes.remove} data-tone="danger" onClick={() => onRemove(hut)}>
                Retirer<span className="sr-only"> {hut.name}</span>
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Un crédit par source présente dans la liste, jamais celui d’une source absente. */
export function KeptHutCredit({ huts }: { huts: KeptHut[] }) {
  const sources = hutSources(huts);
  return (
    <p className="hint prep-keptcredit">
      {sources.refuges && <>{notedPlaceTexts.refugesCredit} <a href={HUTS_LICENCE} target="_blank" rel="noopener">CC BY-SA 2.0</a>. </>}
      {sources.catalogue && <>{notedPlaceTexts.credit} <a href={HUTS_ODBL} target="_blank" rel="noopener">ODbL 1.0</a>. </>}
      {fr.refuges.keptCheck}
    </p>
  );
}

/** La liste de l’ancienne carte : faits copiés un jour donné, à vérifier auprès du refuge. */
export function HutsSection({ huts, onRemove }: { huts: KeptHut[]; onRemove: (id: KeptHut["id"]) => void }) {
  return (
    <section aria-labelledby="huts-title" className="stack">
      <h2 id="huts-title">{fr.refuges.keptTitle}</h2>
      <p className="hint">{fr.refuges.keptIntro}</p>
      {huts.length === 0 ? (
        <p className="hint">{fr.refuges.keptNone}</p>
      ) : (
        <>
          <KeptHutList huts={huts} onRemove={(hut) => onRemove(hut.id)} classes={{ list: "places kept", link: "hint", remove: "button button-quiet" }} />
          <KeptHutCredit huts={huts} />
        </>
      )}
    </section>
  );
}
