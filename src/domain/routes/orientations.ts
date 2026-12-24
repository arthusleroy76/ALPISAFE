/**
 * Orientations d'un itinéraire, telles que sa source les écrit (camptocamp : N, NE, E, SE, S, SW, W, NW).
 * Rien n'est calculé ni déduit : une source muette donne une liste vide.
 */
export const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
export type Compass = (typeof COMPASS)[number];
/** Lettres des bulletins français : O pour l'ouest. */
export const COMPASS_LABELS: Record<Compass, string> = { N: "N", NE: "NE", E: "E", SE: "SE", S: "S", SW: "SO", W: "O", NW: "NO" };

const isCompass = (value: unknown): value is Compass => COMPASS.includes(value as Compass);

/** Points cardinaux connus, sans doublon, dans l'ordre de la rose (du nord vers l'est). */
export function readOrientations(value: unknown): Compass[] {
  if (!Array.isArray(value)) return [];
  const found = new Set(value.filter(isCompass));
  return COMPASS.filter((direction) => found.has(direction));
}

export const orientationsText = (orientations: readonly Compass[]) =>
  orientations.length ? `Orientations : ${orientations.map((direction) => COMPASS_LABELS[direction]).join(", ")}` : "Orientations non données par la source";

const CENTRE = 50;
const OUTER = 34;
const INNER = 10;
const point = (radius: number, degrees: number) => {
  const radians = (degrees * Math.PI) / 180;
  return `${(CENTRE + radius * Math.sin(radians)).toFixed(1)} ${(CENTRE - radius * Math.cos(radians)).toFixed(1)}`;
};

/** Huit secteurs de 45° centrés sur chaque point cardinal ; `on` : écrit par la source. */
export function roseSectors(orientations: readonly Compass[]) {
  return COMPASS.map((direction, index) => {
    const [from, to] = [index * 45 - 20, index * 45 + 20];
    return {
      direction,
      on: orientations.includes(direction),
      path: `M${point(INNER, from)}L${point(OUTER, from)}A${OUTER} ${OUTER} 0 0 1 ${point(OUTER, to)}L${point(INNER, to)}A${INNER} ${INNER} 0 0 0 ${point(INNER, from)}Z`,
      label: point(43, index * 45),
    };
  });
}
