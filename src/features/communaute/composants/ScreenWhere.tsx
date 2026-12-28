"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Choices, invalidProps } from "./Choices";
import type { ErrorOf } from "./errors";
import type { Change } from "./ScreenFindings";
import { coordinates } from "@/features/communaute/logique/resume";
import { ASPECTS, type ObservationInput, type Spot } from "@/features/communaute/logique/observation";
import { observationTexts } from "@/shared/i18n/fr-observations";

const t = observationTexts.where;
const PointMap = dynamic(
  // Hors réseau, le morceau de la carte peut manquer : le reste du formulaire doit rester utilisable.
  () => import("./PointMap").then((module) => module.default, () => function NoMap() { return <p className="notice">{t.noMap}</p>; }),
  { ssr: false, loading: () => <p className="hint">{t.loading}</p> },
);

const subscribeOnline = (listener: () => void) => {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
};

export function ScreenWhere({ input, fromRelief, errorOf, onPoint, onChange }: { input: ObservationInput; fromRelief: boolean; errorOf: ErrorOf; onPoint: (point: Spot) => void; onChange: Change }) {
  const [locating, setLocating] = useState<"asking" | "failed" | null>(null);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  /** Une position attendue ne vaut plus dès qu'un point est choisi autrement, ou que l'écran est quitté. */
  const request = useRef(0);
  useEffect(() => () => {
    request.current++;
    // La page quittée reste en mémoire : sans cela le bouton reviendrait grisé.
    setLocating((now) => (now === "asking" ? null : now));
  }, []);
  const pick = (point: Spot) => {
    request.current++;
    setLocating(null);
    onPoint(point);
  };
  const locate = () => {
    if (!("geolocation" in navigator)) return setLocating("failed");
    setLocating("asking");
    const asked = ++request.current;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => asked === request.current && pick({ lat: coords.latitude, lng: coords.longitude }),
      () => asked === request.current && setLocating("failed"),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  };
  return (
    <>
      <h3>{t.touch}</h3>
      {!online && <p className="notice">{t.offline}</p>}
      <PointMap point={input.point} onPick={pick} />
      <button type="button" className="button" disabled={locating === "asking"} onClick={locate} data-invalid={errorOf("point") ? "" : undefined} aria-describedby={errorOf("point")}>{t.position}</button>
      <p role="status" className="hint">{locating === "asking" ? t.locating : locating === "failed" ? t.denied : ""}</p>
      <p role="status">{input.point ? t.point(coordinates(input.point)) : t.noPoint}</p>
      {input.massif && <p>{t.massif(input.massif)}</p>}
      <div className="field">
        <label>
          <span>{t.altitude}</span>
          <input type="number" inputMode="numeric" min={0} max={5000} step={50} value={input.altitudeM ?? ""} onChange={(event) => onChange({ altitudeM: event.target.value === "" ? null : Number(event.target.value) })} {...invalidProps(errorOf("altitude"))} />
        </label>
        {fromRelief && <p className="hint">{t.fromRelief}</p>}
      </div>
      <Choices legend={t.aspect} value={input.aspect} options={ASPECTS.map((aspect) => [aspect, aspect === "flat" ? t.flat : aspect] as const)} onChange={(aspect) => onChange({ aspect })} error={errorOf("aspect")} inline />
    </>
  );
}
