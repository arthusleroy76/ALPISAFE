"use client";

/** Chargé seulement près des quatre régions : les contours EAWS ne pèsent pas ailleurs. */
import { useRef, useState } from "react";
import { IncidentCredit } from "./IncidentCredit";
import { IncidentList } from "./IncidentList";
import contoursFile from "@/features/meteo-avalanches/avalanches/donnees/eaws-regions.json";
import { fetchIncidents, type IncidentReading } from "@/features/meteo-avalanches/avalanches/donnees/incidents";
import { parseContours } from "@/features/meteo-avalanches/avalanches/logique/caaml";
import { boxIncidentRegions, incidentRegionAt, INCIDENT_REGIONS, incidentsNear, incidentsSince } from "@/features/meteo-avalanches/avalanches/logique/incidents";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { observedTexts as t } from "@/shared/i18n/fr-avalanches-observees";

const contours = parseContours(contoursFile);

export default function ObservedAvalanches({ point }: { point: Point }) {
  const [reading, setReading] = useState<(IncidentReading & { at: number }) | "asking" | null>(null);
  const summary = useRef<HTMLElement>(null);
  const [openedAt] = useState(() => Date.now());
  const region = incidentRegionAt(point, contours);
  if (!region) return null;
  const regions = boxIncidentRegions(point);
  const ask = async () => {
    setReading("asking");
    setReading({ ...(await fetchIncidents(regions)), at: Date.now() });
  };
  // Le bouton disparaît pendant la lecture : le focus retourne au titre du bloc.
  const retry = () => {
    summary.current?.focus();
    void ask();
  };
  const shown = reading === "asking" ? null : reading;
  const near = shown ? incidentsNear(shown.incidents, point) : [];
  const from = incidentsSince(shown?.at ?? openedAt);
  const partial = !!shown && shown.failed.length > 0;
  const areas = shown?.failed.map((id) => INCIDENT_REGIONS[id].area).join(", ");
  const emptyRegion = !!shown && !partial && !shown.incidents.some((incident) => incident.region === region);
  // Des signalements écartés faute de position ou de date lisible : jamais « aucune » tout seul à la place.
  const droppedNote = shown && shown.dropped > 0 ? <p>{t.dropped(shown.dropped)}</p> : null;

  return (
    <details className="prep-hourly" data-testid="observed-avalanches" onToggle={(event) => { if (event.currentTarget.open && !reading) void ask(); }}>
      <summary ref={summary}>{t.title}</summary>
      <div className="stack meteo-stories">
        <p>{t.limit(from)}</p>
        <p role="status" className="hint">{reading === "asking" ? t.asking : shown && shown.receivedAt !== null ? t.received(shown.receivedAt) : ""}</p>
        {shown && (
          <>
            {partial && (
              <>
                <p role="alert" className="notice">{t.failed(areas!)}</p>
                <button type="button" className="button button-quiet" data-tone="moyen" onClick={retry}>{t.retry}</button>
              </>
            )}
            {emptyRegion && !droppedNote && <p>{t.noneInRegion(INCIDENT_REGIONS[region].area, from)}</p>}
            {near.length > 0
              ? <IncidentList incidents={near} now={shown.at} partial={partial} withRegion={regions.length > 1} />
              : !partial && !emptyRegion && !droppedNote && <p>{t.none(from)}</p>}
            {droppedNote}
          </>
        )}
        <IncidentCredit regions={regions} />
      </div>
    </details>
  );
}
