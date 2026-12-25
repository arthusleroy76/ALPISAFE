"use client";

import { useState } from "react";
import { More } from "@/ui/composants/More";
import { coverageOf, EAWS_MEMBERS, type BulletinSource } from "@/features/meteo-avalanches/avalanches/logique/coverage";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { fr } from "@/shared/i18n/fr";
import { providers } from "@/shared/providers";
import { AvalancheSection, EUREGIO_SOURCE, SLF_SOURCE } from "./AvalancheSection";
import { FrenchAvalancheSection } from "./FrenchAvalancheSection";
import type { Avalanche } from "./useAvalanche";
import type { FrenchAvalanche } from "./useFrenchAvalanche";

const texts = fr.avalancheBulletin;
const ORDER: BulletinSource[] = ["slf", "euregio", "france"];

/**
 * Un seul bloc de bulletin d'avalanche : la source se propose d'après le point (contour grossier), la personne peut
 * en prendre une autre. Chaque source garde ses états, son texte et sa licence ; rien n'est demandé sans un geste.
 */
export function AvalancheBulletin({ point, slf, euregio, french, readLabel, noPoint = texts.noPoint, titleClass }: {
  point: Point | null; slf: Avalanche; euregio: Avalanche; french: FrenchAvalanche | null;
  /** Le libellé du bouton de lecture, à la place de celui de chaque source. */
  readLabel?: string;
  /** Quoi faire sans point, là où il n’y a pas de carte pour en poser un. */
  noPoint?: string;
  /** « sr-only » quand le titre de la page dit déjà la même chose. */
  titleClass?: string;
}) {
  const [chosen, setChosen] = useState<BulletinSource | null>(null);
  const available: Record<BulletinSource, boolean> = { slf: providers.avalanche.enabled, euregio: providers.euregio.enabled, france: !!french };
  const sources = ORDER.filter((id) => available[id]);
  if (sources.length === 0) return null;

  const coverage = point ? coverageOf(point) : null;
  const proposed = coverage?.source && available[coverage.source] ? coverage.source : null;
  const current = chosen && available[chosen] ? chosen : proposed;
  const uncovered = !!point && !current;

  return (
    <section className="stack" aria-labelledby="bulletin-title" id="weather-bulletins-block">
      <h2 id="bulletin-title" className={titleClass}>{texts.title}</h2>
      <div className="field">
        <label>
          <span>{texts.sourceLabel}</span>
          <select value={chosen ?? ""} onChange={(event) => setChosen((event.target.value || null) as BulletinSource | null)}>
            <option value="">{proposed && coverage?.source ? texts.auto(texts.names[proposed]) : texts.autoNone}</option>
            {sources.map((id) => <option key={id} value={id}>{texts.names[id]}</option>)}
          </select>
        </label>
        {" "}<More label="Choix de la source">{texts.how}</More>
      </div>
      {!point && !current && <p role="status" className="hint">{noPoint}</p>}
      {uncovered && (
        <div className="stack" data-testid="bulletin-uncovered">
          <p role="status" className="notice notice-warn"><strong>{texts.uncovered(coverage?.area ?? null)}</strong> {texts.uncoveredHelp}</p>
          <p><a href={EAWS_MEMBERS} rel="noopener">{texts.directory}</a></p>
        </div>
      )}
      {current === "slf" && point && <AvalancheSection avalanche={slf} point={point} source={readLabel ? { ...SLF_SOURCE, button: readLabel } : SLF_SOURCE} />}
      {current === "euregio" && point && <AvalancheSection avalanche={euregio} point={point} source={readLabel ? { ...EUREGIO_SOURCE, button: readLabel } : EUREGIO_SOURCE} />}
      {current === "france" && french && <FrenchAvalancheSection french={french} readLabel={readLabel} />}
      {(current === "slf" || current === "euregio") && !point && <p role="status" className="hint">{noPoint}</p>}
    </section>
  );
}
