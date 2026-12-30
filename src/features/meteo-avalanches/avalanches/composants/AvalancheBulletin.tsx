"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { More } from "@/ui/composants/More";
import { AINEVA_REGION_IDS, AINEVA_REGIONS, isAinevaRegion, OFFICIAL_AINEVA, OFFICIAL_ARAN, type AinevaRegion } from "@/features/meteo-avalanches/avalanches/logique/aineva";
import { OFFICIAL_BRA } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { EAWS_MEMBERS, hasNoFrenchBulletin, MOUNTAIN_SAFETY_BULLETIN, type BulletinSource } from "@/features/meteo-avalanches/avalanches/logique/coverage";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { frAvalanche } from "@/shared/i18n/fr-avalanche";
import { italyAranTexts } from "@/shared/i18n/fr-avalanche-italie";
import { useEarlyChoice } from "@/shared/hooks/useEarlyChoice";
import { providers } from "@/shared/providers";
import { AvalancheSection, EUREGIO_SOURCE, SLF_SOURCE } from "./AvalancheSection";
import { FrenchAvalancheSection } from "./FrenchAvalancheSection";
import { useItalyAranBulletins, type Avalanche, type ItalyAran } from "./useAvalanche";
import { useCoverage } from "./useCoverage";
import type { FrenchAvalanche } from "./useFrenchAvalanche";

/** Chargée seulement quand une de ces sources est choisie : la carte reste sous son budget de poids. */
const ItalyAranSection = dynamic(() => import("./ItalyAranSection").then((module) => module.ItalyAranSection).catch(() => Unloaded), {
  loading: () => <p role="status" className="hint">{italyAranTexts.loading}</p>,
});

/** La section n'a pas chargé (réseau, nouvelle version du site) : le lien officiel reste, rien d'autre ne tombe. */
function Unloaded({ region }: { region: AinevaRegion | null }) {
  return (
    <div className="stack">
      <p role="alert" className="notice notice-warn">{italyAranTexts.unloaded}</p>
      <p><a href={region ? OFFICIAL_AINEVA : OFFICIAL_ARAN} rel="noopener">Lire le bulletin officiel</a></p>
    </div>
  );
}
const texts = frAvalanche.avalancheBulletin;
/** AINEVA se choisit région par région : chacune a son fichier. */
type Choice = Exclude<BulletinSource, "aineva"> | AinevaRegion;
const ORDER: Choice[] = ["slf", "euregio", "france", ...AINEVA_REGION_IDS, "aran"];
const nameOf = (choice: Choice) =>
  isAinevaRegion(choice) ? italyAranTexts.choice.aineva(AINEVA_REGIONS[choice].area) : choice === "aran" ? italyAranTexts.choice.aran : texts.names[choice];

/**
 * Un seul bloc de bulletin d'avalanche : la source se propose d'après le point (contour grossier), la personne peut
 * en prendre une autre. Chaque source garde ses états, son texte et sa licence ; rien n'est demandé sans un geste.
 */
export function AvalancheBulletin({ point, slf, euregio, french, italyAran: held, readLabel, noPoint = texts.noPoint, titleClass, uncoveredNote }: {
  point: Point | null; slf: Avalanche; euregio: Avalanche; french: FrenchAvalanche | null;
  /** Quand l'écran a besoin des réponses d'AINEVA et d'Aran (les garder, les reprendre), il les tient lui-même. */
  italyAran?: ItalyAran;
  /** Le libellé du bouton de lecture, à la place de celui de chaque source. */
  readLabel?: string;
  /** Quoi faire sans point, là où il n’y a pas de carte pour en poser un. */
  noPoint?: string;
  /** « sr-only » quand le titre de la page dit déjà la même chose. */
  titleClass?: string;
  /** À dire avec « aucun bulletin branché » : ce que la trace traverse ailleurs. */
  uncoveredNote?: string;
}) {
  const [chosen, setChosen] = useState<Choice | null>(null);
  const list = useEarlyChoice();
  const { coverage, search } = useCoverage(point);
  const own = useItalyAranBulletins();
  const italyAran = held ?? own;
  const enabled: Record<BulletinSource, boolean> = {
    slf: providers.avalanche.enabled, euregio: providers.euregio.enabled, france: !!french, aineva: providers.aineva.enabled, aran: providers.aran.enabled,
  };
  const available = (choice: Choice) => enabled[isAinevaRegion(choice) ? "aineva" : choice];
  const sources = ORDER.filter(available);
  if (sources.length === 0) return null;

  const suggested = coverage?.source === "aineva" ? coverage.region : (coverage?.source ?? null);
  const proposed = suggested && available(suggested) ? suggested : null;
  const current = chosen && available(chosen) ? chosen : proposed;
  const uncovered = !!point && !current && !search;

  return (
    <section className="stack" aria-labelledby="bulletin-title" id="weather-bulletins-block">
      <h2 id="bulletin-title" className={titleClass}>{texts.title}</h2>
      <div className="field">
        <label>
          <span>{texts.sourceLabel}</span>
          <select ref={list} value={chosen ?? ""} onChange={(event) => setChosen((event.target.value || null) as Choice | null)}>
            <option value="">{proposed ? texts.auto(nameOf(proposed)) : texts.autoNone}</option>
            {sources.map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}
          </select>
        </label>
        {" "}<More label="Choix de la source">{texts.how}</More>
      </div>
      {!point && !current && <p role="status" className="hint">{noPoint}</p>}
      {search === "pending" && !current && <p role="status" className="hint">{italyAranTexts.searching}</p>}
      {search === "failed" && current && <p role="status" className="notice notice-warn">{italyAranTexts.searchFailedChosen}</p>}
      {search === "failed" && !current && (
        <div className="stack">
          <p role="status" className="notice notice-warn">{italyAranTexts.searchFailed} {texts.uncoveredHelp}</p>
          <p><a href={EAWS_MEMBERS} rel="noopener">{texts.directory}</a></p>
        </div>
      )}
      {uncovered && (
        <div className="stack" data-testid="bulletin-uncovered">
          {uncoveredNote && <p role="status" className="notice notice-warn"><strong>{uncoveredNote}</strong></p>}
          {coverage?.source === "france" ? (
            <>
              <p role="status" className="notice notice-warn"><strong>{texts.beraOff}</strong> {texts.uncoveredHelp}</p>
              <p><a href={OFFICIAL_BRA} rel="noopener">Lire le BERA sur meteofrance.com</a></p>
            </>
          ) : hasNoFrenchBulletin(coverage?.area) ? (
            <>
              <p role="status" className="notice notice-warn"><strong>{texts.uncovered(coverage!.area)}</strong> {texts.noFrenchBulletin}</p>
              <p className="notice">{texts.snowSlides}</p>
              <p><a href={MOUNTAIN_SAFETY_BULLETIN} rel="noopener">{texts.mountainSafety}</a></p>
            </>
          ) : (
            <>
              <p role="status" className="notice notice-warn"><strong>{texts.uncovered(coverage?.area ?? null)}</strong> {texts.uncoveredHelp}</p>
              <p><a href={EAWS_MEMBERS} rel="noopener">{texts.directory}</a></p>
            </>
          )}
        </div>
      )}
      {current === "slf" && point && <AvalancheSection avalanche={slf} point={point} source={readLabel ? { ...SLF_SOURCE, button: readLabel } : SLF_SOURCE} />}
      {current === "euregio" && point && <AvalancheSection avalanche={euregio} point={point} source={readLabel ? { ...EUREGIO_SOURCE, button: readLabel } : EUREGIO_SOURCE} />}
      {current && point && (current === "aran" || isAinevaRegion(current)) && (
        <ItalyAranSection key={current} region={current === "aran" ? null : current} avalanche={italyAran(current === "aran" ? null : current)} point={point} readLabel={readLabel} />
      )}
      {current === "france" && french && <FrenchAvalancheSection french={french} readLabel={readLabel} />}
      {current && current !== "france" && !point && <p role="status" className="hint">{noPoint}</p>}
    </section>
  );
}
