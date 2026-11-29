/** Caméra de l'accueil : une vue large, une vue rapprochée, et la rotation choisie par la personne. */
export type Pose = { azimuth: number; elevation: number; distance: number; target: [number, number, number] };
export type CameraRig = { start: Pose; end: Pose };

/** Rotation maximale du relief à la main, en degrés. */
export const MAX_TURN = 40;

/**
 * Distances en kilomètres, angles en degrés ; azimut 0 = caméra au sud, 90 = à l'est.
 * Vue depuis l'est, vers la Barre des Écrins : le fil reste visible de bout en bout et finit en bas du cadre.
 */
export const HOME_RIG: CameraRig = {
  start: { azimuth: 67, elevation: 19, distance: 23, target: [3.2, 2.5, 3.8] },
  end: { azimuth: 74, elevation: 29, distance: 13, target: [5.4, 2.4, 5.5] },
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

export const clampTurn = (degrees: number) => clamp(degrees, -MAX_TURN, MAX_TURN);

/** La rotation choisie s'efface en fin de vol, pour que le fil se raccorde toujours au même endroit. */
export function flightPose({ start, end }: CameraRig, progress: number, offset = { azimuth: 0, elevation: 0 }): Pose {
  const p = clamp(progress, 0, 1);
  const t = smooth(p);
  const kept = 1 - smooth(clamp((p - 0.6) / 0.4, 0, 1));
  return {
    azimuth: mix(start.azimuth, end.azimuth, t) + offset.azimuth * kept,
    elevation: mix(start.elevation, end.elevation, t) + offset.elevation * kept,
    distance: mix(start.distance, end.distance, t),
    target: [mix(start.target[0], end.target[0], t), mix(start.target[1], end.target[1], t), mix(start.target[2], end.target[2], t)],
  };
}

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
