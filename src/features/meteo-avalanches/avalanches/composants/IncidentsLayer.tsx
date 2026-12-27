"use client";

/** Points des avalanches signalées sur la carte. Chargé seulement quand la couche est allumée ; rien n'est demandé hors des quatre régions. */
import { useEffect, useRef, useState, type RefObject } from "react";
import { IncidentCredit } from "./IncidentCredit";
import type { MapApi, MapView } from "@/features/carte/composants/MapCanvas";
import { fetchIncidents } from "@/features/meteo-avalanches/avalanches/donnees/incidents";
import { INCIDENT_REGIONS, regionsInView, type Incident, type IncidentRegion } from "@/features/meteo-avalanches/avalanches/logique/incidents";
import { observedTexts as t } from "@/shared/i18n/fr-avalanches-observees";

/** Plus loin, les points s'empilent et l'arc entier demanderait les quatre régions pour rien. */
const MIN_ZOOM = 7;

function Bubble({ incident, onClose }: { incident: Incident; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), [incident]);
  return (
    <div ref={box} className="map-bubble stack" role="dialog" aria-label={t.layer.marker(incident.place)} tabIndex={-1} onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
      <button type="button" className="button button-quiet" onClick={onClose}>{t.layer.close}</button>
      <p>{t.line(incident)}</p>
      {incident.publishedAt !== null && <p className="hint">{t.publishedOn(incident.publishedAt)}</p>}
      <p>{t.limit}</p>
      <IncidentCredit regions={[incident.region]} />
      <p><a href={incident.url} rel="noopener">{t.record}</a></p>
    </div>
  );
}

export default function IncidentsLayer({ api, view, onStatus }: { api: RefObject<MapApi | null>; view: MapView; onStatus: (status: string) => void }) {
  const [read, setRead] = useState<Partial<Record<IncidentRegion, Incident[]>>>({});
  const [failed, setFailed] = useState<IncidentRegion[]>([]);
  const [selected, setSelected] = useState<{ incident: Incident; marker: HTMLElement } | null>(null);
  const asked = useRef(new Set<IncidentRegion>());
  const inView = view.zoom >= MIN_ZOOM && view.bounds ? regionsInView(view.bounds) : [];
  const wanted = inView.join();

  useEffect(() => {
    const missing = (wanted ? (wanted.split(",") as IncidentRegion[]) : []).filter((region) => !asked.current.has(region));
    if (missing.length === 0) return;
    for (const region of missing) asked.current.add(region);
    void fetchIncidents(missing).then((reading) => {
      setFailed(reading.failed);
      // Une région en échec sera redemandée au prochain déplacement de la carte.
      for (const region of reading.failed) asked.current.delete(region);
      setRead((now) => ({
        ...now,
        ...Object.fromEntries(missing.filter((region) => !reading.failed.includes(region)).map((region) => [region, reading.incidents.filter((i) => i.region === region)])),
      }));
    });
  }, [wanted]);

  useEffect(() => {
    const map = api.current;
    if (!map) return;
    const removals = Object.values(read).flat().map((incident) => {
      const element = document.createElement("div");
      element.className = "incident-marker";
      element.tabIndex = 0;
      element.setAttribute("role", "button");
      element.setAttribute("aria-label", t.layer.marker(incident.place));
      // La carte ne doit pas prendre l’appui sur un repère pour un point à poser.
      const open = (event: Event) => {
        event.stopPropagation();
        event.preventDefault();
        setSelected({ incident, marker: element });
      };
      element.addEventListener("click", open);
      element.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") open(event); });
      return map.pin([incident.lng, incident.lat], element);
    });
    return () => removals.forEach((remove) => remove());
  }, [api, read]);

  const count = inView.reduce((sum, region) => sum + (read[region]?.length ?? 0), 0);
  const down = inView.filter((region) => failed.includes(region));
  const loading = inView.some((region) => !read[region] && !failed.includes(region));
  const status = inView.length === 0 ? t.layer.zoom
    : down.length > 0 ? t.failed(down.map((region) => INCIDENT_REGIONS[region].area).join(", "))
    : loading ? t.asking
    : count === 0 ? t.layer.none : t.layer.shown(count);
  useEffect(() => onStatus(status), [onStatus, status]);

  return selected && <Bubble incident={selected.incident} onClose={() => { selected.marker.focus(); setSelected(null); }} />;
}
