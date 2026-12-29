"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { GROUP_TITLE } from "@/shared/i18n/fr-groupe-relire";

/** Sans réseau, le morceau peut manquer : on le dit au lieu de faire tomber la page. */
const GroupBlock = dynamic(() => import("./GroupBlock").catch(async () => {
  const { frGroupe } = await import("@/shared/i18n/fr-groupe");
  return { default: () => <p className="hint">{frGroupe.missingCode}</p> };
}));

/** Replié : le bloc n'est demandé qu'à la première ouverture. */
export function LazyGroupBlock({ outing }: { outing: SavedOuting }) {
  const [opened, setOpened] = useState(false);
  return (
    <details className="prep-kit prep-group" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary><span>{GROUP_TITLE}</span></summary>
      {opened && <GroupBlock outing={outing} />}
    </details>
  );
}
