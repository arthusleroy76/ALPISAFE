"use client";

/** Chargé seulement près des quatre régions : les contours EAWS ne pèsent pas ailleurs. */
import { useState } from "react";
import { IncidentCredit } from "./IncidentCredit";
import { IncidentList } from "./IncidentList";
import contoursFile from "@/features/meteo-avalanches/avalanches/donnees/eaws-regions.json";
import { fetchIncidents, type IncidentReading } from "@/features/meteo-avalanches/avalanches/donnees/incidents";
import { parseContours } from "@/features/meteo-avalanches/avalanches/logique/caaml";
import { boxIncidentRegions, incidentRegionAt, INCIDENT_REGIONS, incidentsNear } from "@/features/meteo-avalanches/avalanches/logique/incidents";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { observedTexts as t } from "@/shared/i18n/fr-avalanches-observees";

const contours = parseContours(contoursFile);

export default function ObservedAvalanches({ point }: { point: Point }) {
  const [reading, setReading] = useState<(IncidentReading & { at: number }) | "asking" | null>(null);
  const region = incidentRegionAt(point, contours);
  if (!region) return null;
  const regions = boxIncidentRegions(point);
  const ask = async () => {
    setReading("asking");
    setReading({ ...(await fetchIncidents(regions)), at: Date.now() });
  };
  const shown = reading === "asking" ? null : reading;
  const near = shown ? incidentsNear(shown.incidents, point) : [];
  const areas = shown?.failed.map((id) => INCIDENT_REGIONS[id].area).join(", ");
  const emptyRegion = shown && !shown.failed.includes(region) && !shown.incidents.some((incident) => incident.region === region);

  return (
    <details className="prep-hourly" data-testid="observed-avalanches" onToggle={(event) => { if (event.currentTarget.open && !reading) void ask(); }}>
      <summary>{t.title(INCIDENT_REGIONS[region].area)}</summary>
      <div className="stack meteo-stories">
        <p>{t.limit}</p>
        {reading === "asking" && <p role="status" className="hint">{t.asking}</p>}
        {shown && (
          <>
            {shown.failed.length > 0 && (
              <>
                <p role="alert" className="notice">{t.failed(areas!)}</p>
                <button type="button" className="button button-quiet" onClick={() => void ask()}>{t.retry}</button>
              </>
            )}
            {emptyRegion && <p>{t.noneInRegion(INCIDENT_REGIONS[region].area)}</p>}
            {near.length > 0 ? <IncidentList incidents={near} now={shown.at} /> : shown.receivedAt !== null && !emptyRegion && <p>{t.none}</p>}
            {shown.receivedAt !== null && <p className="hint">{t.received(shown.receivedAt)}</p>}
          </>
        )}
        <IncidentCredit regions={regions} />
      </div>
    </details>
  );
}
