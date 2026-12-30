"use client";

import { useMemo, useState } from "react";
import { withAltitudes } from "@/features/preparation-sorties/logique/parcours/altitudes";
import { fromRelief } from "@/features/preparation-sorties/logique/sortie/altitude-source";
import { dropReliefBlock } from "@/shared/gpx/relief-block";
import type { ParsedGpx } from "@/shared/gpx/types";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";
import { providers } from "@/shared/providers";
import { computeStats } from "@/shared/trace/stats";
import { deferred } from "@/ui/composants/deferred";
import { useParcours } from "./PrepContext";

/** La lecture du relief et ses textes : leur code n'arrive qu'au premier clic. */
const reliefBlock = deferred(() => import("@/features/preparation-sorties/composants/trace/ReliefCompare"), null);

/** « Comparer avec le relief » : seulement quand la trace a d'autres altitudes à opposer à celles du relief. */
export default function TrackCompare({ gpx }: { gpx: ParsedGpx }) {
  const { outing, update, flush } = useParcours();
  const stats = useMemo(() => computeStats(gpx.segments), [gpx]);
  const text = outing?.main?.text ?? "";
  /** Le même pour les deux jeux d'altitudes d'une trace : une autre trace, ou une autre sortie, referme. */
  const trace = useMemo(() => `${outing?.id} ${dropReliefBlock(text)}`, [outing?.id, text]);
  const [comparing, setComparing] = useState("");
  const open = comparing === trace;
  const comparable = providers.terrain.enabled && (gpx.altitudes === "relief" || !fromRelief(gpx, stats));
  const code = reliefBlock.use(comparable && open);
  if (!comparable || !outing) return null;
  // Lu dans le fichier d'origine : le nom du bouton ne change pas avec le choix.
  const noFileAltitude = gpx.segments.every((segment) => segment.points.every((point) => (point.fileEle === undefined ? point.ele : point.fileEle) === null));
  const apply = (next: string) => {
    update((now) => (now.id === outing.id ? withAltitudes(now, text, next) : now));
    // Un geste explicite : enregistré tout de suite, sans attendre le délai de saisie.
    void flush();
  };
  return (
    <div className="stack prep-figures">
      <div>
        <button type="button" className="button button-quiet button-petit" data-tone="moyen" aria-expanded={open} onClick={() => setComparing(open ? "" : trace)}>{noFileAltitude ? frExplorateur.readRelief : frExplorateur.compareRelief}</button>
      </div>
      {open && code.status}
      {open && code.module && <code.module.ReliefCompare inPrep gpx={gpx} stats={stats} text={text} variantText={outing.variant?.text} onApply={apply} />}
    </div>
  );
}
