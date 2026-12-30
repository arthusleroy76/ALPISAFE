"use client";

import dynamic from "next/dynamic";
import { useEffect, useEffectEvent, useRef, type KeyboardEvent, type PointerEvent } from "react";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import type { PrepStepId } from "@/features/preparation-sorties/logique/parcours/prep";
import { fr } from "@/shared/i18n/fr";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { useParcours } from "./PrepContext";
import { useMedia } from "@/shared/hooks/useMedia";
import type { LngLat } from "@/features/domaines-skiables/logique/areas";
import type { Bounds } from "@/shared/trace/stats";
import { usePrepMap, type MapMark } from "./usePrepMap";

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

type Layer = { pistes?: LngLat[][]; frame?: Bounds | null };

function Shown({ outing, mark, pistes, frame }: { outing: SavedOuting; mark: MapMark | null } & Layer) {
  const { onApi, status, setStatus, onView, initialView, styleInput, marked } = usePrepMap(outing, 0, mark, pistes, frame);
  if (status === "no-webgl") return <p className="prep-map-fallback">{t.noWebgl}</p>;
  return (
    <MapCanvas
      styleInput={styleInput} initialView={initialView} rotation={false} cursor={null} place={marked} parking={mark} weatherPoint={null} huts={NONE} onHut={noop}
      onApi={onApi} onStatus={setStatus} onView={onView} onTile={noop} onDataError={noop} onOverlayError={noop} onWeatherError={noop}
      onTrackPoint={noop} drawing={false} onPick={noop} compactCredit
    />
  );
}

/** La carte hors de la page Lieu : petite, redimensionnable, masquable. Masquée, elle ne charge rien. */
export function MiniMap({ step, mark = null, onUnmark, pistes, frame = null }: { step: PrepStepId; mark?: MapMark | null; onUnmark?: () => void } & Layer) {
  const { outing } = useParcours();
  const wide = useMedia("(min-width: 1024px)");
  const [choice, setChoice] = useStoredValue("alpisafe:prep-carte", parseChoice);
  const open = wide ? choice.open ?? (step === "conditions" || step === "organisation") : choice.open === true;
  const drag = useRef<{ y: number; height: number } | null>(null);
  const section = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const revealed = useRef<{ mark: MapMark | null; frame: Bounds | null }>({ mark: null, frame: null });
  /** Demander à voir un repère ou les pistes ouvre la carte masquée et l'amène à l'écran. */
  const reveal = useEffectEvent(() => {
    // Déjà ouverte par défaut, elle n'enregistre rien : ce choix vaudrait pour toutes les étapes.
    if (!open) setChoice({ ...choice, open: true });
    requestAnimationFrame(() => section.current?.scrollIntoView({ block: "nearest" }));
  });
  // Next garde la page d'une visite à l'autre et relance ses effets : on n'y amène l'écran qu'au geste.
  useEffect(() => {
    if ((mark && revealed.current.mark !== mark) || (frame && revealed.current.frame !== frame)) reveal();
    revealed.current = { mark, frame };
  }, [mark, frame]);
  if (!outing?.prep?.place) return null;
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
    <section ref={section} className="prep-mini-map" aria-label={t.label} data-open={open || undefined}>
      <div className="prep-mini-bar">
        {mark && onUnmark && <button type="button" className="button button-quiet button-petit" data-tone="danger" onClick={() => { onUnmark(); toggle.current?.focus(); }}>{t.unmark}</button>}
        {open ? (
          <>
            <button type="button" className="button button-quiet button-petit" onClick={() => size(big ? USUAL : HIGH)}>{big ? t.shrink : t.grow}</button>
            <button ref={toggle} type="button" className="button button-quiet button-petit" onClick={() => setChoice({ ...choice, open: false })}>{t.hide}</button>
          </>
        ) : (
          <button ref={toggle} type="button" className="button button-quiet button-petit" onClick={() => setChoice({ ...choice, open: true })}>{t.show}</button>
        )}
      </div>
      {open && (
        <>
          <div className="prep-map" style={{ height: choice.height }} data-pistes={pistes?.length}><Shown outing={outing} mark={mark} pistes={pistes} frame={frame} /></div>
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
