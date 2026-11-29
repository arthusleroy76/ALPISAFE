/** Cadrage de la caméra de l'accueil (les vues de chaque étape sont dans `journey.ts`). */
export type Pose = { azimuth: number; elevation: number; distance: number; target: [number, number, number] };

/** Rotation maximale du relief à la main, en degrés. */
export const MAX_TURN = 40;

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
