"use client";

import type { MapOptionsProps } from "@/features/carte/composants/MapOptions";
import { compass, resetFraming, stepPitch, TURN_STEP } from "@/features/carte/logique/camera";
import type { ViewMode } from "@/features/carte/logique/view-mode";
import { mapFrameTexts } from "@/shared/i18n/fr-carte-cadre";
import { Icon } from "@/ui/composants/Icon";
import { Segmented } from "@/ui/composants/Segmented";

/** Les réglages de la carte : 2D ou 3D, puis la caméra. Ils se posent dans n'importe quel menu. */
export default function MapSettings({ api, ready, view, mode, onMode, refused, home, words = mapFrameTexts, modeSwitch = true }: MapOptionsProps & { modeSwitch?: boolean }) {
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
