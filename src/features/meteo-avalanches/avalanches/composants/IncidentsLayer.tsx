"use client";

/** Points des avalanches signalées sur la carte. Chargé seulement quand la couche est allumée ; rien n'est demandé hors des quatre régions. */
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import { IncidentCredit } from "./IncidentCredit";
import type { MapApi, MapView } from "@/features/carte/composants/MapCanvas";
import { fetchIncidents, type IncidentReading } from "@/features/meteo-avalanches/avalanches/donnees/incidents";
import { fitsOnMap, INCIDENT_REGIONS, incidentsSince, mergeFailed, regionsInView, samePosition, type Incident, type IncidentRegion } from "@/features/meteo-avalanches/avalanches/logique/incidents";
import { observedTexts as t } from "@/shared/i18n/fr-avalanches-observees";

/** Plus loin, les points s'empilent et l'arc entier demanderait les quatre régions pour rien. */
const MIN_ZOOM = 7;

function Record({ incident }: { incident: Incident }) {
  return (
    <>
      <p>{t.line(incident)}</p>
      {incident.publishedAt !== null && <p className="hint">{t.publishedOn(incident.publishedAt)}</p>}
      <p><a href={incident.url} rel="noopener">{t.record}</a></p>
    </>
  );
}

/** `incidents` : toutes les avalanches posées à la même position, la plus récente en premier. */
function Bubble({ incidents, onClose }: { incidents: Incident[]; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const count = incidents.length;
  const label = count > 1 ? t.layer.samePosition(count) : t.layer.marker(incidents[0].place);
  const shown = incidents.map((incident) => incident.id).join();
  useEffect(() => box.current?.focus(), [shown]);
  return (
    <div ref={box} className="map-bubble stack" role="dialog" aria-label={label} tabIndex={-1} onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
      <button type="button" className="button button-quiet" onClick={onClose}>{t.layer.close}</button>
      <p>{t.layer.bubble(count)}</p>
      {count > 1 ? (
        <>
          <p><strong>{label}</strong></p>
          <ul>{incidents.map((incident) => <li key={incident.id}><Record incident={incident} /></li>)}</ul>
        </>
      ) : <Record incident={incidents[0]} />}
      <IncidentCredit regions={[...new Set(incidents.map((incident) => incident.region))]} />
    </div>
  );
}

/** L’avalanche dont le disque est le plus près du point touché. */
function nearest(markers: Iterable<{ element: HTMLElement; incident: Incident }>, { clientX, clientY }: MouseEvent) {
  let best: { incident: Incident; distance: number } | null = null;
  for (const { element, incident } of markers) {
    const { x, y, width, height } = element.getBoundingClientRect();
    const distance = Math.hypot(clientX - x - width / 2, clientY - y - height / 2);
    if (!best || distance < best.distance) best = { incident, distance };
  }
  return best?.incident;
}

type Read = Partial<Record<IncidentRegion, { incidents: Incident[]; dropped: number; receivedAt: number }>>;

/** Les régions lues de cette réponse, chacune avec son heure de lecture. `dropped` : compté pour la région demandée, une seule à la fois ici. */
const kept = (regions: IncidentRegion[], { incidents, dropped, receivedAt, failed }: IncidentReading): Read =>
  Object.fromEntries(regions.filter((region) => !failed.includes(region)).map((region) => [region, { incidents: incidents.filter((i) => i.region === region), dropped, receivedAt: receivedAt! }]));

type Props = {
  api: RefObject<MapApi | null>; view: MapView; onStatus: (status: string) => void;
  /** La place est prise (panneau déplié sur téléphone, ou autre bulle) : la bulle se ferme. */
  noRoom: boolean;
  /** Sur téléphone, le panneau laisse la place à la bulle, puis la reprend. */
  onBubble: (open: boolean) => void;
};

export default function IncidentsLayer({ api, view, onStatus, noRoom, onBubble }: Props) {
  const [read, setRead] = useState<Read>({});
  const [failed, setFailed] = useState<IncidentRegion[]>([]);
  const [selected, setSelected] = useState<Incident | null>(null);
  /** Les repères posés, recréés à chaque lecture : pour trouver le plus proche d’un appui et rendre le focus. */
  const markers = useRef(new Map<string, { element: HTMLElement; incident: Incident }>());
  const asked = useRef(new Set<IncidentRegion>());
  const close = view.zoom >= MIN_ZOOM;
  const inView = close && view.bounds ? regionsInView(view.bounds) : [];
  const wanted = inView.join();

  // Sous le zoom voulu, les repères partent et la bulle avec eux : elle ne revient pas seule.
  if (!close && selected) setSelected(null);
  const [hadNoRoom, setHadNoRoom] = useState(noRoom);
  if (noRoom !== hadNoRoom) {
    setHadNoRoom(noRoom);
    if (noRoom) setSelected(null);
  }

  // Relancé à chaque déplacement : une région en échec est alors redemandée, une région lue ne l’est plus.
  useEffect(() => {
    const missing = (wanted ? (wanted.split(",") as IncidentRegion[]) : []).filter((region) => !asked.current.has(region));
    // Une lecture par région : une région lente ne cache ni les points ni l’échec des autres.
    for (const region of missing) {
      asked.current.add(region);
      void fetchIncidents([region]).then((reading) => {
        setFailed((now) => mergeFailed(now, [region], reading.failed));
        if (reading.failed.length > 0) asked.current.delete(region);
        // Rien de lu : les repères en place ne sont pas recréés.
        else setRead((now) => ({ ...now, ...kept([region], reading) }));
      });
    }
  }, [wanted, view.lng, view.lat, view.zoom]);

  useEffect(() => {
    const map = api.current;
    if (!map || !close) return;
    const shownMarkers = markers.current;
    const removals = Object.values(read).flatMap((region) => region.incidents).filter(fitsOnMap).map((incident) => {
      const element = document.createElement("div");
      element.className = "incident-marker";
      element.tabIndex = 0;
      element.setAttribute("role", "button");
      element.setAttribute("aria-label", t.layer.marker(incident.place));
      // La carte ne doit pas prendre l’appui sur un repère pour un point à poser.
      const open = (event: Event, chosen: Incident) => {
        event.stopPropagation();
        event.preventDefault();
        setSelected(chosen);
      };
      // Les cibles de 44 px se chevauchent : un appui ouvre le disque le plus proche, pas celui du dessus.
      element.addEventListener("click", (event) => open(event, event.detail === 0 ? incident : nearest(shownMarkers.values(), event) ?? incident));
      element.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") open(event, incident); });
      shownMarkers.set(incident.id, { element, incident });
      const remove = map.pin([incident.lng, incident.lat], element);
      return () => {
        remove();
        shownMarkers.delete(incident.id);
      };
    });
    return () => removals.forEach((remove) => remove());
  }, [api, read, close]);

  // Un booléen : passer d’un repère à l’autre ne déplie pas le panneau.
  const open = !!selected;
  const notify = useEffectEvent(onBubble);
  useEffect(() => {
    if (!open) return;
    notify(true);
    return () => notify(false);
  }, [open]);

  const posed = Object.values(read).flatMap((region) => region.incidents).filter(fitsOnMap);
  const bubbled = selected ? samePosition(posed, selected) : [];
  const status = statusWords(inView, read, failed);
  useEffect(() => onStatus(status), [onStatus, status]);

  // `key` : chaque activation remonte la bulle, qui reprend le focus et revient en haut, même pour un autre repère du même point.
  return selected && <Bubble key={selected.id} incidents={bubbled} onClose={() => { markers.current.get(selected.id)?.element.focus(); setSelected(null); }} />;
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
  const dropped = loaded.reduce((sum, region) => sum + (region.dropped ?? 0), 0);
  const droppedLine = dropped > 0 && t.dropped(dropped);
  return [
    down.length > 0 && t.failed(areas(down)),
    posed > 0 && t.layer.shown(posed),
    incidents.length > posed && t.layer.imprecise(incidents.length - posed),
    // Une région manque : rien n’est dit « vide ». Des signalements écartés : jamais « aucune » toute seule.
    down.length === 0 && (incidents.length === 0 ? (droppedLine || t.layer.none(incidentsSince(Date.now()))) : empty.length > 0 && t.layer.noneFor(areas(empty))),
    incidents.length > 0 && droppedLine,
    loaded.length > 0 && t.received(Math.min(...loaded.map((region) => region.receivedAt))),
  ].filter(Boolean).join(" ");
}
