/** Ligne de crête vue de la caméra, et ce que le titre en fait : il se cache derrière elle, puis se couche comme le soleil. */
import { surfaceHeightAt, type Relief } from "./relief";

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** Au défilement, le soleil et le titre s'enfoncent derrière les crêtes : de 0 à 1 selon l'avancée sur le fil. */
export const sunDip = (along: number) => smooth(0.03, 0.3, along);
/** Part du décalage d'ouverture encore appliquée : entière en haut de page, nulle quand la caméra est partie. */
export const openingShare = (along: number) => clamp01((0.2 - along) / 0.18);
/** Descente du titre au coucher, en part de la hauteur d'écran. */
export const TITLE_DROP = 0.1;

/** Sous cette part de sa couleur, le relief se confond avec le ciel : il ne cache rien. */
const FADED = 0.2;

/**
 * Pente (hauteur sur distance à plat) de la ligne de crête vue de `eye` dans chaque direction. `fog` sont les
 * distances où le relief se fond dans le ciel, comme `keep` dans le shader. -Infinity : pas de relief par là.
 */
export function skyline(relief: Relief, eye: [number, number, number], azimuths: number[], exaggeration: number, fog: [number, number]): number[] {
  const [halfWidth, halfDepth] = [relief.width / 2, relief.depth / 2];
  const top = ((relief.max - relief.min) / 1000) * exaggeration;
  return azimuths.map((azimuth) => {
    const [dx, dz] = [Math.sin(azimuth), Math.cos(azimuth)];
    // Portion du rayon qui survole la carte.
    const [inX, outX] = [(-halfWidth - eye[0]) / dx, (halfWidth - eye[0]) / dx].sort((a, b) => a - b);
    const [inZ, outZ] = [(-halfDepth - eye[2]) / dz, (halfDepth - eye[2]) / dz].sort((a, b) => a - b);
    const end = Math.min(outX, outZ, fog[1]);
    let best = -Infinity;
    // Le pas s'allonge avec la distance : à l'écran il garde à peu près la même taille.
    for (let s = Math.max(0.5, inX, inZ); s <= end; s += 0.04 + s * 0.002) {
      // Même le point le plus haut de la carte ne dépasserait plus la crête déjà trouvée.
      if ((top - eye[1]) / (top > eye[1] ? s : end) <= best) break;
      const [x, z] = [eye[0] + dx * s, eye[2] + dz * s];
      const y = ((surfaceHeightAt(relief, x / relief.width + 0.5, z / relief.depth + 0.5) - relief.min) / 1000) * exaggeration;
      const slope = (y - eye[1]) / s;
      if (slope <= best) continue;
      const edge = Math.sqrt(Math.sqrt((x / halfWidth) ** 4 + (z / halfDepth) ** 4));
      if ((1 - smooth(fog[0], fog[1], Math.hypot(s, y - eye[1]))) * (1 - smooth(0.72, 0.99, edge)) >= FADED) best = slope;
    }
    return best;
  });
}

/** Points de la crête à l'écran, de gauche à droite, en pixels. */
export type Ridge = Array<[number, number]>;

export function ridgeAt(ridge: Ridge, x: number): number {
  const next = ridge.findIndex(([at]) => at >= x);
  if (next <= 0) return ridge.at(next)![1];
  const [[x0, y0], [x1, y1]] = [ridge[next - 1], ridge[next]];
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
}

/** Le bas des lettres caché : au plus au point le plus caché, et en moyenne sur la partie touchée, en hauteur de corps. */
export const HIDDEN = { most: 0.36, mean: 0.25 };

export type Word = { left: number; right: number; baseline: number; em: number };

export function hiddenDepths(ridge: Ridge, { left, right, baseline }: Word): number[] {
  return Array.from({ length: 96 }, (_, i) => baseline - ridgeAt(ridge, left + ((right - left) * (i + 0.5)) / 96));
}

/**
 * De combien descendre les montagnes à l'ouverture pour qu'elles cachent juste le bas du dernier mot (négatif : les
 * monter). La montée s'arrête à `limit` pixels : mieux vaut un mot moins caché que trop.
 */
export function openingShift(ridge: Ridge, word: Word, limit: number): number {
  const depths = hiddenDepths(ridge, word);
  const deepest = Math.max(...depths);
  const mean = (shift: number) => {
    const touched = depths.filter((depth) => depth > shift);
    return touched.reduce((sum, depth) => sum + depth - shift, 0) / (touched.length || 1);
  };
  let [low, high] = [Math.min(...depths) - word.em, deepest];
  for (let i = 0; i < 30; i += 1) {
    const middle = (low + high) / 2;
    if (mean(middle) > HIDDEN.mean * word.em) low = middle;
    else high = middle;
  }
  return Math.max(-limit, high, deepest - HIDDEN.most * word.em);
}
