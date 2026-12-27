"use client";

import dynamic from "next/dynamic";
import { useState, useSyncExternalStore } from "react";
import { Choices } from "./Choices";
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

export function ScreenWhere({ input, fromRelief, onPoint, onChange }: { input: ObservationInput; fromRelief: boolean; onPoint: (point: Spot) => void; onChange: Change }) {
  const [locating, setLocating] = useState<"asking" | "failed" | null>(null);
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const locate = () => {
    if (!("geolocation" in navigator)) return setLocating("failed");
    setLocating("asking");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(null);
        onPoint({ lat: coords.latitude, lng: coords.longitude });
      },
      () => setLocating("failed"),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  };
  return (
    <>
      <h3>{t.touch}</h3>
      {!online && <p className="notice">{t.offline}</p>}
      <PointMap point={input.point} onPick={onPoint} />
      <button type="button" className="button" disabled={locating === "asking"} onClick={locate}>{t.position}</button>
      <p role="status" className="hint">{locating === "asking" ? t.locating : locating === "failed" ? t.denied : ""}</p>
      <p role="status">{input.point ? t.point(coordinates(input.point)) : t.noPoint}</p>
      {input.massif && <p>{t.massif(input.massif)}</p>}
      <div className="field">
        <label>
          <span>{t.altitude}</span>
          <input type="number" inputMode="numeric" min={0} max={5000} step={50} value={input.altitudeM ?? ""} onChange={(event) => onChange({ altitudeM: event.target.value === "" ? null : Number(event.target.value) })} />
        </label>
        {fromRelief && <p className="hint">{t.fromRelief}</p>}
      </div>
      <Choices legend={t.aspect} value={input.aspect} options={ASPECTS.map((aspect) => [aspect, aspect === "flat" ? t.flat : aspect] as const)} onChange={(aspect) => onChange({ aspect })} inline />
    </>
  );
}
