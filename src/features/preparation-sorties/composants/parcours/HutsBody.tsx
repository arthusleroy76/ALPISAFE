"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { HutArea } from "@/features/refuges/logique/refuges";
import { KeptHutCredit, KeptHutList } from "@/features/preparation-sorties/composants/atelier/HutsSection";
import { removeHut, type KeptHut } from "@/features/preparation-sorties/logique/sortie/huts";
import { placeKey } from "@/features/preparation-sorties/logique/parcours/prep";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { organisationTexts } from "@/shared/i18n/fr-organisation";
import { CatalogueKeep } from "./CatalogueKeep";
import { HutSearch } from "./HutSearch";
import { useParcours } from "./PrepContext";

const t = organisationTexts;

/** Le contenu du bloc « Refuges et abris notés ». Il se lit et se vide même quand refuges.info est coupé. */
export default function HutsBody({ outing, area, announce }: {
  outing: SavedOuting;
  area: HutArea | null;
  /** Dit hors du bloc, quand il est refermé. */
  announce: (text: string) => void;
}) {
  const { update } = useParcours();
  const [removed, setRemoved] = useState<KeptHut | null>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const remove = (hut: KeptHut) => {
    flushSync(() => {
      update((now) => ({ ...now, huts: removeHut(now.huts, hut.id) }));
      setRemoved(hut);
    });
    status.current?.focus();
  };
  // Noté de nouveau depuis : la phrase ne vaut plus. La ligne jumelle de l'autre source ne compte pas.
  const gone = removed && !outing.huts.some((hut) => hut.id === removed.id) ? removed.name : "";
  return (
    <>
      <p ref={status} role="status" tabIndex={-1} className={gone ? "hint" : "sr-only"}>{gone && t.removed(gone)}</p>
      {outing.huts.length ? (
        <>
          <p className="hint">{t.keptIntro}</p>
          <KeptHutList huts={outing.huts} onRemove={remove} classes={{ list: "prep-list prep-keptlist", link: "prep-fiche", remove: "button button-quiet button-petit" }} />
          <KeptHutCredit huts={outing.huts} />
        </>
      ) : (
        <p className="hint">{t.keptNone}</p>
      )}
      <HutSearch key={`${placeKey(outing.prep!.place)}-${outing.main?.text.length ?? 0}`} area={area} />
      <CatalogueKeep announce={announce} />
    </>
  );
}
