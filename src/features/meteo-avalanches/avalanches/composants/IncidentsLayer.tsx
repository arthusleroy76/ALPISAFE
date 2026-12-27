"use client";

/** Points des avalanches signalées sur la carte. Chargé seulement quand la couche est allumée ; rien n'est demandé hors des quatre régions. */
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import { IncidentCredit } from "./IncidentCredit";
import type { MapApi, MapView } from "@/features/carte/composants/MapCanvas";
import { fetchIncidents, type IncidentReading } from "@/features/meteo-avalanches/avalanches/donnees/incidents";
import { fitsOnMap, INCIDENT_REGIONS, incidentsSince, regionsInView, type Incident, type IncidentRegion } from "@/features/meteo-avalanches/avalanches/logique/incidents";
import { observedTexts as t } from "@/shared/i18n/fr-avalanches-observees";

/** Plus loin, les points s'empilent et l'arc entier demanderait les quatre régions pour rien. */
const MIN_ZOOM = 7;

function Bubble({ incident, onClose }: { incident: Incident; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), [incident]);
  return (
    <div ref={box} className="map-bubble stack" role="dialog" aria-label={t.layer.marker(incident.place)} tabIndex={-1} onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
      <button type="button" className="button button-quiet" onClick={onClose}>{t.layer.close}</button>
      <p>{t.layer.bubble}</p>
      <p>{t.line(incident)}</p>
      {incident.publishedAt !== null && <p className="hint">{t.publishedOn(incident.publishedAt)}</p>}
      <IncidentCredit regions={[incident.region]} />
      <p><a href={incident.url} rel="noopener">{t.record}</a></p>
    </div>
  );
}

type Read = Partial<Record<IncidentRegion, { incidents: Incident[]; receivedAt: number }>>;

/** Les régions lues de cette réponse, chacune avec son heure de lecture. */
const kept = (regions: IncidentRegion[], { incidents, receivedAt, failed }: IncidentReading): Read =>
  Object.fromEntries(regions.filter((region) => !failed.includes(region)).map((region) => [region, { incidents: incidents.filter((i) => i.region === region), receivedAt: receivedAt! }]));

type Props = {
  api: RefObject<MapApi | null>; view: MapView; onStatus: (status: string) => void;
  /** Sur téléphone, le panneau laisse la place à la bulle, puis la reprend. */
  onBubble: (open: boolean) => void;
};

export default function IncidentsLayer({ api, view, onStatus, onBubble }: Props) {
  const [read, setRead] = useState<Read>({});
  const [failed, setFailed] = useState<IncidentRegion[]>([]);
  const [selected, setSelected] = useState<{ incident: Incident; marker: HTMLElement } | null>(null);
  const asked = useRef(new Set<IncidentRegion>());
  const close = view.zoom >= MIN_ZOOM;
  const inView = close && view.bounds ? regionsInView(view.bounds) : [];
  const wanted = inView.join();

  // Relancé à chaque déplacement : une région en échec est alors redemandée, une région lue ne l’est plus.
  useEffect(() => {
    const missing = (wanted ? (wanted.split(",") as IncidentRegion[]) : []).filter((region) => !asked.current.has(region));
    if (missing.length === 0) return;
    for (const region of missing) asked.current.add(region);
    void fetchIncidents(missing).then((reading) => {
      // Deux lectures peuvent être en vol : chacune ne change que ses propres régions.
      setFailed((now) => [...now.filter((region) => !missing.includes(region)), ...reading.failed]);
      for (const region of reading.failed) asked.current.delete(region);
      setRead((now) => ({ ...now, ...kept(missing, reading) }));
    });
  }, [wanted, view.lng, view.lat, view.zoom]);

  useEffect(() => {
    const map = api.current;
    if (!map || !close) return;
    const removals = Object.values(read).flatMap((region) => region.incidents).filter(fitsOnMap).map((incident) => {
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
  }, [api, read, close]);

  // Un booléen : passer d’un repère à l’autre ne déplie pas le panneau.
  const open = close && !!selected;
  const notify = useEffectEvent(onBubble);
  useEffect(() => {
    if (!open) return;
    notify(true);
    return () => notify(false);
  }, [open]);

  const status = statusWords(inView, read, failed);
  useEffect(() => onStatus(status), [onStatus, status]);

  return close && selected && <Bubble incident={selected.incident} onClose={() => { selected.marker.focus(); setSelected(null); }} />;
}

function statusWords(inView: IncidentRegion[], read: Read, failed: IncidentRegion[]) {
  const areas = (regions: IncidentRegion[]) => regions.map((region) => INCIDENT_REGIONS[region].area).join(", ");
  if (inView.length === 0) return t.layer.zoom;
  const down = inView.filter((region) => failed.includes(region));
  if (down.length === 0 && inView.some((region) => !read[region])) return t.asking;
  const loaded = inView.flatMap((region) => read[region] ?? []);
  const incidents = loaded.flatMap((region) => region.incidents);
  const posed = incidents.filter(fitsOnMap).length;
  const empty = inView.filter((region) => read[region]?.incidents.length === 0);
  return [
    down.length > 0 && t.failed(areas(down)),
    posed > 0 && t.layer.shown(posed),
    incidents.length > posed && t.layer.imprecise(incidents.length - posed),
    // Une région manque : rien n’est dit « vide ».
    down.length === 0 && (incidents.length === 0 ? t.layer.none(incidentsSince(Date.now())) : empty.length > 0 && t.layer.noneFor(areas(empty))),
    loaded.length > 0 && t.received(Math.min(...loaded.map((region) => region.receivedAt))),
  ].filter(Boolean).join(" ");
}
