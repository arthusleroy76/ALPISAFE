/** Parcours de l'accueil : chaque étape de lecture a sa vue ; la molette avance le point le long du fil. */
export type Stop = {
  /** Avancée du point rouge sur le fil, de 0 à 1. */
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

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Accroche : le sommet, point rouge au départ. */
const START: Stop = { along: 0.02, follow: 0.2, azimuth: 70, elevation: 17, distance: 22, shift: 0.11 };
/** Dernière vue : la trace entière. */
const OVERVIEW: Stop = { along: 1, follow: 0.12, azimuth: 92, elevation: 52, distance: 34, shift: 0.11 };
/** « Réduire les animations » : une seule image, tout le fil visible, le massif à droite du titre. */
export const STILL: Stop = { along: 1, follow: 0.15, azimuth: 92, elevation: 44, distance: 34, shift: 0.18 };
/** Vues qui gardent le point en vue, relevées le long du fil : les catégories se répartissent entre elles. */
const ALONG: Stop[] = [
  { along: 0.19, follow: 0.86, azimuth: 75, elevation: 28, distance: 13, shift: 0 },
  { along: 0.4, follow: 0.9, azimuth: 92, elevation: 46, distance: 13, shift: 0 },
  { along: 0.5, follow: 0.9, azimuth: 95, elevation: 56, distance: 13, shift: 0 },
  { along: 0.8, follow: 0.86, azimuth: 95, elevation: 56, distance: 13, shift: 0 },
];

/** Une vue par section : l'accroche, les catégories (leur nombre dépend de l'installation), puis la limite. */
export function homeJourney(sections: number): Stop[] {
  const categories = sections - 2;
  const middle = Array.from({ length: categories }, (_, i): Stop => {
    const along = mix(ALONG[0].along, ALONG.at(-1)!.along, categories > 1 ? i / (categories - 1) : 0.5);
    const next = Math.max(1, ALONG.findIndex((stop) => stop.along >= along));
    const [a, b] = [ALONG[next - 1], ALONG[next]];
    const t = (along - a.along) / (b.along - a.along);
    // La scène se met de l'autre côté du texte, qui alterne. À la deuxième catégorie elle reste centrée : décalée à
    // droite, elle ouvrirait à gauche un ciel où le titre, qui se couche à ce moment, dépasserait.
    const side = i % 2 ? 0.11 : -0.11;
    return { ...stopAt([a, b], 0, t), shift: i === 1 ? 0 : side };
  });
  return [START, ...middle, OVERVIEW];
}

/**
 * Ressort amorti sans rebond : la valeur rejoint son but en partant en douceur, même après un cran de molette,
 * et le mouvement est le même à toute cadence d'images. Rend la nouvelle valeur et sa vitesse.
 */
export function glide(value: number, speed: number, goal: number, seconds: number, rate = 4): [number, number] {
  const decay = Math.exp(-rate * seconds);
  const gap = value - goal;
  const push = (speed + rate * gap) * seconds;
  return [goal + (gap + push) * decay, (speed - rate * push) * decay];
}

/** Où le défilement atteint chaque section : la première en haut, la dernière dès qu'elle est entière, avant le pied de page. */
export function stopAnchors(sections: Array<{ top: number; height: number }>, viewport: number, documentHeight: number): number[] {
  const max = Math.max(0, documentHeight - viewport);
  let previous = 0;
  return sections.map(({ top, height }, i) => {
    const wanted = i === 0 ? 0 : i === sections.length - 1 ? top + height - viewport : top + height / 2 - viewport / 2;
    previous = Math.min(max, Math.max(previous, wanted));
    return previous;
  });
}

/** Entre quelles étapes se trouve la lecture, et à quel point du trajet. */
export function journeyAt(scrollY: number, anchors: number[]): { index: number; t: number } {
  const last = anchors.length - 1;
  if (scrollY >= anchors[last]) return { index: last - 1, t: 1 };
  if (scrollY <= anchors[0]) return { index: 0, t: 0 };
  let index = 0;
  while (index < last - 1 && scrollY >= anchors[index + 1]) index += 1;
  const span = anchors[index + 1] - anchors[index];
  return { index, t: span > 0 ? (scrollY - anchors[index]) / span : 1 };
}

/** Le point avance au rythme de la molette ; la caméra ralentit à chaque étape, à vitesse presque régulière entre deux. */
export function stopAt(stops: Stop[], index: number, t: number): Stop {
  const a = stops[index];
  const b = stops[index + 1] ?? a;
  // Moitié régulière, moitié adoucie : au plus 1,25 fois la vitesse moyenne, contre 1,5 pour une courbe tout adoucie.
  const s = (t + t * t * (3 - 2 * t)) / 2;
  return {
    along: mix(a.along, b.along, t),
    follow: mix(a.follow, b.follow, s),
    azimuth: mix(a.azimuth, b.azimuth, s),
    elevation: mix(a.elevation, b.elevation, s),
    distance: mix(a.distance, b.distance, s),
    shift: mix(a.shift, b.shift, s),
  };
}
