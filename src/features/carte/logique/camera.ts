import { mapFrameTexts } from "@/shared/i18n/fr-carte-cadre";
import type { Bounds } from "@/shared/trace/stats";
import { DEFAULT_3D_PITCH, type Orientation, type ViewMode } from "./view-mode";

export const TURN_STEP = 30;
export const PITCH_STEP = 10;
export const MAX_PITCH = 78;

/** Cadrage de départ d'une carte : un point et son zoom, ou l'emprise d'une trace. */
export type MapHome = { center: [number, number]; zoom: number } | { bounds: Bounds };

type Framer = {
  fit: (bounds: Bounds, camera?: Orientation) => void;
  flyTo: (center: [number, number], zoom: number, camera?: Orientation) => void;
};

/** Retour à la vue de départ : nord en haut, à plat en 2D, inclinée en 3D. */
export function resetFraming(api: Framer, home: MapHome, mode: ViewMode) {
  const camera = { bearing: 0, pitch: mode === "3d" ? DEFAULT_3D_PITCH : 0 };
  if ("bounds" in home) api.fit(home.bounds, camera);
  else api.flyTo(home.center, home.zoom, camera);
}

export const stepPitch = (pitch: number, direction: 1 | -1) => Math.max(0, Math.min(MAX_PITCH, Math.round(pitch) + direction * PITCH_STEP));

export function compass(bearing: number, points: readonly string[] = mapFrameTexts.points): string {
  const degrees = ((Math.round(bearing) % 360) + 360) % 360;
  if (degrees === 0) return points[0];
  return `${points[Math.round(degrees / 45) % 8]}, ${degrees}°`;
}
