/** Cadrage de la caméra de l'accueil : une vue, que la main peut tourner. */
import { surfaceHeightAt, type Relief } from "./relief";

export type Pose = { azimuth: number; elevation: number; distance: number; target: [number, number, number] };

export type Stop = {
  /** Part du fil rouge dessinée, de 0 à 1 : le point est à son bout. */
  along: number;
  /** Cible de la caméra : 0 = centre du massif, 1 = le point rouge. */
  follow: number;
  /** Angles en degrés (azimut 0 = caméra au sud, 90 = à l'est), distance en kilomètres. */
  azimuth: number;
  elevation: number;
  distance: number;
  /** Décalage horizontal de la scène sur grand écran, en part de la largeur : l'inverse du côté du texte. */
  shift: number;
};

/** La page tient sur un écran : la trace entière, le massif à droite du titre. */
export const HOME_VIEW: Stop = { along: 1, follow: 0.15, azimuth: 92, elevation: 44, distance: 34, shift: 0.18 };

/** Rotation maximale du relief à la main, en degrés. */
export const MAX_TURN = 40;
/** Centre du massif dans la scène : la cible de la caméra quand elle ne suit pas le point. */
export const MASSIF_CENTRE: [number, number, number] = [0.4, 2.3, -0.6];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const radians = (degrees: number) => (degrees * Math.PI) / 180;

export const clampTurn = (degrees: number) => clamp(degrees, -MAX_TURN, MAX_TURN);

export function posePosition({ azimuth, elevation, distance, target }: Pose): [number, number, number] {
  const flat = distance * Math.cos(radians(elevation));
  return [target[0] + flat * Math.sin(radians(azimuth)), target[1] + distance * Math.sin(radians(elevation)), target[2] + flat * Math.cos(radians(azimuth))];
}

const LANDSCAPE = 1.4;
const BASE_FOV = 34;

/** Champ vertical : élargi sur un écran étroit pour garder le massif dans le cadre. */
export function verticalFov(aspect: number): number {
  if (aspect >= LANDSCAPE) return BASE_FOV;
  const wanted = (Math.atan((Math.tan(radians(BASE_FOV / 2)) * LANDSCAPE) / aspect) * 360) / Math.PI;
  return Math.min(54, wanted);
}

export const portraitDistance = (aspect: number) => (aspect >= 1 ? 1 : Math.min(1.35, aspect ** -0.35));

/** Caméra d'une vue : où elle regarde et d'où, point rouge en `head`, tournée à la main de `turn` et `tilt` degrés. */
export function stopCamera(
  stop: { follow: number; azimuth: number; elevation: number; distance: number },
  head: [number, number, number],
  aspect: number,
  turn = 0,
  tilt = 0,
) {
  const target = MASSIF_CENTRE.map((value, i) => value + (head[i] - value) * stop.follow) as [number, number, number];
  const distance = stop.distance * portraitDistance(aspect);
  return { target, distance, position: posePosition({ azimuth: stop.azimuth - turn, elevation: stop.elevation + tilt, distance, target }) };
}

/** Aucun relief entre la caméra et le point (on ignore les `margin` derniers kilomètres, là où le fil touche le sol). */
export function inSight(relief: Relief, from: [number, number, number], to: [number, number, number], exaggeration: number, margin = 0.15): boolean {
  const delta = [from[0] - to[0], from[1] - to[1], from[2] - to[2]];
  const length = Math.hypot(...delta);
  for (let s = margin; s < length; s += 0.04) {
    const [x, y, z] = [to[0] + (delta[0] * s) / length, to[1] + (delta[1] * s) / length, to[2] + (delta[2] * s) / length];
    const u = x / relief.width + 0.5;
    const v = z / relief.depth + 0.5;
    if (u < 0 || u > 1 || v < 0 || v > 1) break;
    if (y < ((surfaceHeightAt(relief, u, v) - relief.min) / 1000) * exaggeration) return false;
  }
  return true;
}

/**
 * Ressort amorti sans rebond : la valeur rejoint son but en partant en douceur, et le mouvement est le même à toute
 * cadence d'images. Rend la nouvelle valeur et sa vitesse.
 */
export function glide(value: number, speed: number, goal: number, seconds: number, rate = 4): [number, number] {
  const decay = Math.exp(-rate * seconds);
  const gap = value - goal;
  const push = (speed + rate * gap) * seconds;
  return [goal + (gap + push) * decay, (speed - rate * push) * decay];
}
