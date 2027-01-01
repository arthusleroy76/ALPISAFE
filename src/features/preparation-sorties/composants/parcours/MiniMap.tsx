"use client";

import dynamic from "next/dynamic";
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { MapFrame } from "@/features/carte/composants/MapFrame";
import type { MapShown } from "@/features/carte/composants/useMapSize";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import type { PrepStepId } from "@/features/preparation-sorties/logique/parcours/prep";
import { fr } from "@/shared/i18n/fr";
import { placeTexts } from "@/shared/i18n/fr-lieu-date";
import { variantLegend } from "@/shared/i18n/fr-variante-carte";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { useParcours } from "./PrepContext";
import type { LngLat } from "@/features/domaines-skiables/logique/areas";
import type { TrackSegment } from "@/shared/gpx/types";
import type { Bounds } from "@/shared/trace/stats";
import { usePrepMap, type MapMark } from "./usePrepMap";

const t = fr.prepare.map;
const MapCanvas = dynamic(() => import("@/features/carte/composants/MapCanvas"), { ssr: false, loading: () => <p className="map-loading">{placeTexts.mapLoading}</p> });

const NONE: never[] = [];
const noop = () => {};
const LOW = 160;
const HIGH = 640;
const USUAL = 240;
const STEP = 40;
const clamp = (value: number) => Math.min(HIGH, Math.max(LOW, Math.round(value)));

/** `open` : la carte est là tant que la personne ne l'a pas masquée. */
type Choice = { open: boolean; height: number };
function parseChoice(raw: string | null): Choice {
  try {
    const data = JSON.parse(raw ?? "null") as Partial<Choice> | null;
    return { open: data?.open !== false, height: typeof data?.height === "number" ? clamp(data.height) : USUAL };
  } catch {
    return { open: true, height: USUAL };
  }
}

/** Portions élargies sous la trace, et ce qui s'en lit sous la carte. */
export type MapHalo = { cut: (segments: TrackSegment[]) => LngLat[][]; legend: (lines: LngLat[][]) => ReactNode };
type Layer = { pistes?: LngLat[][]; frame?: Bounds | null; halo?: MapHalo };

/**
 * La carte hors de la page Lieu : ouverte d'office, redimensionnable, masquable. Une fois montée elle le reste :
 * masquer ne perd ni le cadrage ni la caméra. Masquée à l'arrivée sur la page, elle ne charge rien.
 */
export function MiniMap({ step, ...shown }: { step: PrepStepId; mark?: MapMark | null; onUnmark?: () => void } & Layer) {
  const { outing } = useParcours();
  if (!outing?.prep?.place) return null;
  return <Mini key={step} outing={outing} {...shown} />;
}

function Mini({ outing, mark = null, onUnmark, pistes, frame = null, halo }: { outing: SavedOuting; mark?: MapMark | null; onUnmark?: () => void } & Layer) {
  const [choice, setChoice] = useStoredValue("alpisafe:prep-carte", parseChoice);
  const [large, setLarge] = useState(false);
  const size: MapShown = large ? "large" : choice.open ? "normal" : "hidden";
  const { api, onApi, status, setStatus, view, onView, initialView, styleInput, marked, home, relief } = usePrepMap(outing, 0, mark, pistes, frame, halo?.cut);
  const [mounted, setMounted] = useState(choice.open);
  if (choice.open && !mounted) setMounted(true);
  const drag = useRef<{ y: number; height: number } | null>(null);
  const section = useRef<HTMLDivElement>(null);
  const revealed = useRef<{ mark: MapMark | null; frame: Bounds | null }>({ mark: null, frame: null });
  /** Demander à voir un repère ou les pistes ouvre la carte masquée et l'amène à l'écran. */
  const reveal = useEffectEvent(() => {
    if (!choice.open) setChoice({ ...choice, open: true });
    requestAnimationFrame(() => section.current?.scrollIntoView({ block: "nearest" }));
  });
  // Next garde la page d'une visite à l'autre et relance ses effets : on n'y amène l'écran qu'au geste.
  useEffect(() => {
    if ((mark && revealed.current.mark !== mark) || (frame && revealed.current.frame !== frame)) reveal();
    revealed.current = { mark, frame };
  }, [mark, frame]);
  const resize = (height: number) => setChoice({ ...choice, height: clamp(height) });
  const onSize = (next: MapShown) => {
    setLarge(next === "large");
    if (next !== "large") setChoice({ ...choice, open: next === "normal" });
  };

  const keys = (event: KeyboardEvent) => {
    const to = { ArrowDown: choice.height + STEP, ArrowUp: choice.height - STEP, Home: LOW, End: HIGH }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    resize(to);
  };
  const start = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { y: event.clientY, height: choice.height };
  };
  const move = (event: PointerEvent) => {
    if (drag.current && event.buttons) resize(drag.current.height + event.clientY - drag.current.y);
  };

  return (
    <div ref={section} className="prep-mini-slot">
      <MapFrame
        className="prep-mini-map" aria-label={t.label} size={size} onSize={onSize}
        options={{ api, ready: status === "ready", view, mode: relief.mode, onMode: relief.choose, refused: relief.refused, home }}
        bar={mark && onUnmark && (
          <button type="button" className="button button-quiet button-petit" data-tone="danger" onClick={() => {
            onUnmark();
            section.current?.querySelector<HTMLElement>(".map-bar-row > button:last-child")?.focus();
          }}>{t.unmark}</button>
        )}
      >
        {mounted && (
          <>
            <div className="prep-map" style={{ height: choice.height }} data-pistes={pistes?.length} data-variant={styleInput.variant.length || undefined} data-bulletin-match={styleInput.bulletinMatch?.length}>
              {status === "no-webgl" ? (
                <p className="prep-map-fallback">{t.noWebgl}</p>
              ) : (
                <MapCanvas
                  styleInput={styleInput} initialView={initialView} rotation={relief.mode === "3d"} cursor={null} place={marked} parking={mark} weatherPoint={null} huts={NONE} onHut={noop}
                  onApi={onApi} onStatus={setStatus} onView={onView} onTile={relief.onTile} onDataError={noop} onOverlayError={noop} onWeatherError={noop}
                  onTrackPoint={noop} drawing={false} onPick={noop} compactCredit cooperativeGestures
                />
              )}
            </div>
            {styleInput.variant.length > 0 && <p className="hint">{variantLegend}</p>}
            {styleInput.bulletinMatch && status !== "no-webgl" && halo?.legend(styleInput.bulletinMatch)}
            <div
              className="prep-handle" role="separator" tabIndex={0} aria-orientation="horizontal" aria-label={t.resize}
              aria-valuemin={LOW} aria-valuemax={HIGH} aria-valuenow={choice.height} aria-valuetext={t.pixels(choice.height)}
              onKeyDown={keys} onPointerDown={start} onPointerMove={move} onPointerUp={() => { drag.current = null; }}
            />
          </>
        )}
      </MapFrame>
    </div>
  );
}
