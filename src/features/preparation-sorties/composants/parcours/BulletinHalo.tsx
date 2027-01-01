"use client";

import { useContext, useMemo } from "react";
import { EnlargedMap } from "@/features/carte/composants/useMapSize";
import { freshComparison, haloLines, hasOtherLimits } from "@/features/preparation-sorties/logique/parcours/bulletin-halo";
import { momentText } from "@/features/preparation-sorties/logique/parcours/states";
import { readRelief, trackKey, type BulletinPart } from "@/features/preparation-sorties/logique/parcours/terrain";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frPortions as t } from "@/shared/i18n/fr-terrain-portions";
import { formatDistance } from "@/shared/trace/format";
import type { MapHalo } from "./MiniMap";

function Legend({ part, readAt }: { part: BulletinPart; readAt: number }) {
  // Carte agrandie : le bloc est sous elle, inaccessible.
  const large = useContext(EnlargedMap);
  const undrawn = part.portionsTotal - part.portions.length;
  return (
    <>
      <p className="hint">{part.portions.length > 0 ? t.legend : t.none}</p>
      {undrawn > 0 && <p className="hint">{t.cut(undrawn)}</p>}
      {part.uncomparedM >= 1 && <p className="hint">{t.uncompared(formatDistance(part.uncomparedM))}</p>}
      <p className="hint">{t.made(momentText(readAt))}</p>
      {hasOtherLimits(part) && <p className="hint">{t.more} {large ? t.block : <a href="#prep-track-terrain">{t.block}</a>}</p>}
    </>
  );
}

/** Rien tant que la comparaison gardée ne vaut pas pour la trace et la date de la sortie. */
export function useBulletinHalo(outing: SavedOuting | null): MapHalo | undefined {
  const kept = outing?.prep?.relief;
  const text = outing?.main?.text;
  const day = outing?.details.date ?? "";
  return useMemo(() => {
    const relief = readRelief(kept);
    const part = text ? freshComparison(relief, trackKey(text), day) : null;
    if (!relief || !part) return undefined;
    return {
      cut: (segments) => haloLines(segments, part.portions),
      // Des portions citées mais illisibles : la carte ne porte rien, la légende ne dit rien.
      legend: (lines) => (part.portionsTotal > 0 && lines.length === 0 ? null : <Legend part={part} readAt={relief.readAt} />),
    };
  }, [kept, text, day]);
}
