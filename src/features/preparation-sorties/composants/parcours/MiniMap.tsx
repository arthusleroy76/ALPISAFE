"use client";

import dynamic from "next/dynamic";
import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import type { PrepStepId } from "@/features/preparation-sorties/logique/parcours/prep";
import { fr } from "@/shared/i18n/fr";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { useParcours } from "./PrepContext";
import { useMedia } from "@/shared/hooks/useMedia";
import { usePrepMap } from "./usePrepMap";

const t = fr.prepare.map;
const MapCanvas = dynamic(() => import("@/features/carte/composants/MapCanvas"), { ssr: false, loading: () => <p className="map-loading">{fr.prepare.place.mapLoading}</p> });

const NONE: never[] = [];
const noop = () => {};
const LOW = 160;
const HIGH = 640;
const USUAL = 240;
const STEP = 40;
const clamp = (value: number) => Math.min(HIGH, Math.max(LOW, Math.round(value)));

/** `open` à `null` : la personne n'a rien choisi, la page décide. */
type Choice = { open: boolean | null; height: number };
function parseChoice(raw: string | null): Choice {
  try {
    const data = JSON.parse(raw ?? "null") as Partial<Choice> | null;
    return { open: typeof data?.open === "boolean" ? data.open : null, height: typeof data?.height === "number" ? clamp(data.height) : USUAL };
  } catch {
    return { open: null, height: USUAL };
  }
}

function Shown({ outing }: { outing: SavedOuting }) {
  const { onApi, status, setStatus, onView, initialView, styleInput, marked } = usePrepMap(outing);
  if (status === "no-webgl") return <p className="prep-map-fallback">{t.noWebgl}</p>;
  return (
    <MapCanvas
      styleInput={styleInput} initialView={initialView} rotation={false} cursor={null} place={marked} parking={null} weatherPoint={null} huts={NONE} onHut={noop}
      onApi={onApi} onStatus={setStatus} onView={onView} onTile={noop} onDataError={noop} onOverlayError={noop} onWeatherError={noop}
      onTrackPoint={noop} drawing={false} onPick={noop} compactCredit
    />
  );
}

/** La carte hors de la page Lieu : petite, redimensionnable, masquable. Masquée, elle ne charge rien. */
export function MiniMap({ step }: { step: PrepStepId }) {
  const { outing } = useParcours();
  const wide = useMedia("(min-width: 1024px)");
  const [choice, setChoice] = useStoredValue("alpisafe:prep-carte", parseChoice);
  const drag = useRef<{ y: number; height: number } | null>(null);
  if (!outing?.prep?.place) return null;
  const open = wide ? choice.open ?? (step === "conditions" || step === "organisation") : choice.open === true;
  const size = (height: number) => setChoice({ ...choice, height: clamp(height) });
  const big = choice.height >= HIGH - STEP;

  const keys = (event: KeyboardEvent) => {
    const to = { ArrowDown: choice.height + STEP, ArrowUp: choice.height - STEP, Home: LOW, End: HIGH }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    size(to);
  };
  const start = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { y: event.clientY, height: choice.height };
  };
  const move = (event: PointerEvent) => {
    if (drag.current && event.buttons) size(drag.current.height + event.clientY - drag.current.y);
  };

  return (
    <section className="prep-mini-map" aria-label={t.label} data-open={open || undefined}>
      <div className="prep-mini-bar">
        {open ? (
          <>
            <button type="button" className="prep-link" onClick={() => size(big ? USUAL : HIGH)}>{big ? t.shrink : t.grow}</button>
            <button type="button" className="prep-link" onClick={() => setChoice({ ...choice, open: false })}>{t.hide}</button>
          </>
        ) : (
          <button type="button" className="prep-link" onClick={() => setChoice({ ...choice, open: true })}>{t.show}</button>
        )}
      </div>
      {open && (
        <>
          <div className="prep-map" style={{ height: choice.height }}><Shown outing={outing} /></div>
          <div
            className="prep-handle" role="separator" tabIndex={0} aria-orientation="horizontal" aria-label={t.resize}
            aria-valuemin={LOW} aria-valuemax={HIGH} aria-valuenow={choice.height} aria-valuetext={t.pixels(choice.height)}
            onKeyDown={keys} onPointerDown={start} onPointerMove={move} onPointerUp={() => { drag.current = null; }}
          />
        </>
      )}
    </section>
  );
}
