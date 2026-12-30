"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import type { MapApi, MapView } from "@/features/carte/composants/MapCanvas";
import { compass, resetFraming, stepPitch, TURN_STEP, type MapHome } from "@/features/carte/logique/camera";
import type { ViewMode } from "@/features/carte/logique/view-mode";
import { mapFrameTexts, type MapFrameWords } from "@/shared/i18n/fr-carte-cadre";
import { Icon } from "@/ui/composants/Icon";
import { Segmented } from "@/ui/composants/Segmented";
import "@/features/carte/options-carte.css";

export type MapOptionsProps = {
  api: RefObject<MapApi | null>;
  ready: boolean;
  view: MapView;
  mode: ViewMode;
  onMode: (mode: ViewMode) => void;
  /** Pourquoi la 3D est refusée : relief en panne ou non configuré. */
  refused: "down" | "off" | null;
  /** Vue de départ de cette carte, lue au moment du geste. */
  home: () => MapHome;
  words?: MapFrameWords;
};

/** Les réglages de la carte : 2D ou 3D, puis la caméra. Ils se posent dans n'importe quel menu. */
export function MapSettings({ api, ready, view, mode, onMode, refused, home, words = mapFrameTexts, modeSwitch = true }: MapOptionsProps & { modeSwitch?: boolean }) {
  const bearing = view.bearing ?? 0;
  const pitch = view.pitch ?? 0;
  const flat = mode !== "3d";
  const turn = (direction: 1 | -1) => api.current?.ease({ bearing: api.current.camera().bearing + direction * TURN_STEP });
  const tilt = (direction: 1 | -1) => api.current?.ease({ pitch: stepPitch(api.current.camera().pitch, direction) });
  const step = (label: string, icon: Parameters<typeof Icon>[0]["name"], act: () => void, disabled = false) => (
    <button type="button" className="button button-rond map-control" aria-label={label} title={label} disabled={!ready || disabled} onClick={act}><Icon name={icon} /></button>
  );
  return (
    <>
      {modeSwitch && (
        <>
          <Segmented<ViewMode>
            legend={words.view} value={mode} onChange={onMode}
            options={[{ value: "2d", label: "2D" }, { value: "3d", label: "3D", disabled: !!refused }]}
          />
          <p className="map-options-note">{refused === "down" ? words.reliefDown : refused === "off" ? words.reliefOff : words.relief}</p>
        </>
      )}
      <div className="map-options-row">
        <span>{words.zoom}</span>
        {step(words.zoomOut, "minus", () => api.current?.zoomBy(-1))}
        {step(words.zoomIn, "plus", () => api.current?.zoomBy(1))}
      </div>
      <div className="map-options-row">
        <span>{words.bearing}<output>{compass(bearing, words.points)}</output></span>
        {step(words.turnLeft, "rotateLeft", () => turn(-1))}
        {step(words.turnRight, "rotateRight", () => turn(1))}
      </div>
      <div className="map-options-row">
        <span>{words.pitch}<output>{flat ? words.pitchOff : `${Math.round(pitch)}°`}</output></span>
        {step(words.pitchLess, "tiltUp", () => tilt(-1), flat)}
        {step(words.pitchMore, "tiltDown", () => tilt(1), flat)}
      </div>
      <button type="button" className="button button-petit map-control" disabled={!ready} onClick={() => api.current && resetFraming(api.current, home(), mode)}>{words.reset}</button>
    </>
  );
}

/** Le bouton « Options » et son menu : Échap le ferme et rend le focus, un appui dehors aussi. */
export function MapOptions({ children, ...settings }: MapOptionsProps & { children?: ReactNode }) {
  const words = settings.words ?? mapFrameTexts;
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      ref={root} className="map-options-wrap"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }}
    >
      <button ref={trigger} type="button" className="button button-petit map-control" aria-expanded={open} aria-controls={id} aria-label={words.options} onClick={() => setOpen(!open)}><Icon name="layers" /><span>{words.optionsShort}</span></button>
      {open && (
        <div id={id} className="map-options" role="group" aria-label={words.options}>
          {children}
          <MapSettings {...settings} />
        </div>
      )}
    </div>
  );
}
