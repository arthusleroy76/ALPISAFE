import { INCIDENT_REGIONS, OFFICIAL_INCIDENTS, type IncidentRegion } from "@/features/meteo-avalanches/avalanches/logique/incidents";
import { observedTexts as t } from "@/shared/i18n/fr-avalanches-observees";

export function IncidentCredit({ regions }: { regions: IncidentRegion[] }) {
  return (
    <p className="hint">
      {t.source} {regions.map((id) => INCIDENT_REGIONS[id].service).join(", ")}, {t.via} <a href={OFFICIAL_INCIDENTS} rel="noopener">avalanche.report</a>
      {t.extract} <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener">CC BY 4.0</a>.
    </p>
  );
}
