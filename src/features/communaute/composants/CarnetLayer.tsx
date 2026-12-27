"use client";

/** Repères du carnet sur la carte : les « oui » seuls, sans couleur de danger. Chargé quand la couche est allumée. */
import Link from "next/link";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type RefObject } from "react";
import { useObservations } from "./useObservations";
import type { MapApi } from "@/features/carte/composants/MapCanvas";
import { isOld, sightings } from "@/features/communaute/logique/fraicheur";
import { observationHref } from "@/features/communaute/logique/entree";
import type { Observation } from "@/features/communaute/logique/observation";
import { findingLines, whenText } from "@/features/communaute/logique/resume";
import { observationTexts as t } from "@/shared/i18n/fr-observations";
import "@/features/communaute/communaute.css";

const old = (observation: Observation, now: number) => isOld(observation, now, sightings(observation));
const seen = (observation: Observation, now: number) => findingLines(observation, now, sightings(observation));

/** Les observations au même point arrondi partagent un repère, la plus récente d'abord (ordre du carnet). */
function byPoint(list: Observation[]) {
  const points = new Map<string, Observation[]>();
  for (const observation of list.filter((item) => sightings(item).length > 0)) {
    const key = `${observation.point.lat},${observation.point.lng}`;
    points.set(key, [...(points.get(key) ?? []), observation]);
  }
  return points;
}

function Bubble({ observations, now, onClose }: { observations: Observation[]; now: number; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <div ref={box} className="map-bubble stack" role="dialog" aria-label={t.card.title} tabIndex={-1} onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
      <button type="button" className="button button-quiet" onClick={onClose}>{t.card.close}</button>
      <p><strong>{t.card.title}</strong></p>
      <ul>
        {observations.map((observation) => {
          const when = whenText(observation.observedAt, now);
          const allOld = old(observation, now);
          return (
            <li key={observation.id}>
              {seen(observation, now).map((line) => <p key={line.kind}>{line.text}{line.old && !allOld && ` ${t.card.oldLine}`}</p>)}
              <p>{t.card.observed(when)}</p>
              {allOld && <p className="hint">{t.card.old(when)}</p>}
            </li>
          );
        })}
      </ul>
      <p><Link href={observationHref()} prefetch={false}>{t.recall.open}</Link></p>
    </div>
  );
}

type Props = {
  api: RefObject<MapApi | null>;
  /** La place est prise (panneau déplié sur téléphone, ou autre bulle) : la bulle se ferme. */
  noRoom: boolean;
  onBubble: (open: boolean) => void;
};

export default function CarnetLayer({ api, noRoom, onBubble }: Props) {
  const { list } = useObservations();
  const points = useMemo(() => byPoint(list), [list]);
  const [selected, setSelected] = useState<{ key: string; now: number } | null>(null);
  const pins = useRef(new Map<string, HTMLButtonElement>());

  const [hadNoRoom, setHadNoRoom] = useState(noRoom);
  if (noRoom !== hadNoRoom) {
    setHadNoRoom(noRoom);
    if (noRoom) setSelected(null);
  }

  useEffect(() => {
    const now = Date.now();
    const posed = pins.current;
    const removers = [...points].map(([key, observations]) => {
      const [latest] = observations;
      const allOld = observations.every((observation) => old(observation, now));
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = "obs-pin";
      if (allOld) pin.dataset.old = "";
      const what = seen(latest, now).map((line) => line.text).join(" ; ");
      pin.setAttribute("aria-label", t.marker(whenText(latest.observedAt, now), what, allOld));
      pin.addEventListener("click", (event) => {
        // La carte ne doit pas prendre l'appui sur un repère pour un point à poser.
        event.stopPropagation();
        setSelected({ key, now: Date.now() });
      });
      posed.set(key, pin);
      const remove = api.current?.pin([latest.point.lng, latest.point.lat], pin);
      return () => {
        remove?.();
        posed.delete(key);
      };
    });
    return () => removers.forEach((remove) => remove());
  }, [points, api]);

  // Un booléen : passer d'un repère à l'autre ne déplie pas le panneau.
  const open = selected !== null;
  const notify = useEffectEvent(onBubble);
  useEffect(() => {
    if (!open) return;
    notify(true);
    return () => notify(false);
  }, [open]);

  const observations = selected && points.get(selected.key);
  if (!selected || !observations) return null;
  const close = () => {
    pins.current.get(selected.key)?.focus();
    setSelected(null);
  };
  return <Bubble key={selected.key} observations={observations} now={selected.now} onClose={close} />;
}
