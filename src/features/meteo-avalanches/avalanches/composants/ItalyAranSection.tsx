"use client";

import { fetchAinevaBulletin, fetchAranBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche";
import { AINEVA_REGIONS, ARAN_SERVICE, OFFICIAL_AINEVA, OFFICIAL_ARAN, type AinevaRegion } from "@/features/meteo-avalanches/avalanches/logique/aineva";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { italyAranTexts as t } from "@/shared/i18n/fr-avalanche-italie";
import { AvalancheSection, ccBy, type AvalancheSource } from "./AvalancheSection";
import { useAvalanche } from "./useAvalanche";

const shared = { timezoneLabel: "heure d’Europe centrale", serviceLabel: t.service, publishedLabel: t.published, expiredSince: t.expiredSince };

function ainevaSource(region: AinevaRegion): AvalancheSource {
  const { area, producer } = AINEVA_REGIONS[region];
  return {
    ...shared,
    scope: t.aineva.scope(area),
    button: t.button.aineva,
    texts: t.aineva,
    official: { href: OFFICIAL_AINEVA, label: "Lire le bulletin officiel" },
    footer: () => ({
      credit: <>Source : {producer}, via <a href={OFFICIAL_AINEVA} rel="noopener">AINEVA</a>, licence{" "}</>,
      licence: ccBy,
      layout: t.layout,
    }),
  };
}

const ARAN_SOURCE: AvalancheSource = {
  ...shared,
  scope: t.aran.scope,
  button: t.button.aran,
  texts: t.aran,
  official: { href: OFFICIAL_ARAN, label: "Lire le bulletin officiel" },
  footer: () => ({
    credit: <>Source : <a href={OFFICIAL_ARAN} rel="noopener">{ARAN_SERVICE}</a>, licence{" "}</>,
    licence: ccBy,
    layout: t.layout,
  }),
};

/** À monter avec `key={region ?? "aran"}` : la réponse gardée ne vaut que pour sa source. `region` `null` : Val d'Aran. */
export function ItalyAranSection({ region, point, readLabel }: { region: AinevaRegion | null; point: Point; readLabel?: string }) {
  const avalanche = useAvalanche(region ? () => fetchAinevaBulletin(region) : fetchAranBulletin);
  const source = region ? ainevaSource(region) : ARAN_SOURCE;
  return <AvalancheSection avalanche={avalanche} point={point} source={readLabel ? { ...source, button: readLabel } : source} />;
}
