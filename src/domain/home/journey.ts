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

/** Accroche, explorer, préparer, partager, vendre, puis une vue d'ensemble de tout le fil. */
export const HOME_JOURNEY: Stop[] = [
  { along: 0.02, follow: 0.2, azimuth: 70, elevation: 17, distance: 22, shift: 0.16 },
  { along: 0.19, follow: 0.86, azimuth: 100, elevation: 28, distance: 10, shift: 0.16 },
  { along: 0.36, follow: 0.9, azimuth: 110, elevation: 40, distance: 10, shift: -0.16 },
  { along: 0.59, follow: 0.9, azimuth: 130, elevation: 43, distance: 10, shift: 0.16 },
  { along: 0.76, follow: 0.86, azimuth: 100, elevation: 43, distance: 11, shift: -0.16 },
  { along: 1, follow: 0.12, azimuth: 92, elevation: 52, distance: 34, shift: 0.16 },
];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Ressort amorti sans rebond : la valeur rejoint son but en partant en douceur, même après un cran de molette,
 * et le mouvement est le même à toute cadence d'images. Rend la nouvelle valeur et sa vitesse.
 */
export function glide(value: number, speed: number, goal: number, seconds: number, rate = 6.5): [number, number] {
  const decay = Math.exp(-rate * seconds);
  const gap = value - goal;
  const push = (speed + rate * gap) * seconds;
  return [goal + (gap + push) * decay, (speed - rate * push) * decay];
}

export function stopAnchors(sections: Array<{ top: number; height: number }>, viewport: number, documentHeight: number): number[] {
  const max = Math.max(0, documentHeight - viewport);
  let previous = 0;
  return sections.map(({ top, height }, i) => {
    const wanted = i === 0 ? 0 : i === sections.length - 1 ? max : top + height / 2 - viewport / 2;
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

/** Le point avance au rythme de la molette ; la caméra, elle, se pose en douceur à chaque étape. */
export function stopAt(stops: Stop[], index: number, t: number): Stop {
  const a = stops[index];
  const b = stops[index + 1] ?? a;
  const s = t * t * (3 - 2 * t);
  return {
    along: mix(a.along, b.along, t),
    follow: mix(a.follow, b.follow, s),
    azimuth: mix(a.azimuth, b.azimuth, s),
    elevation: mix(a.elevation, b.elevation, s),
    distance: mix(a.distance, b.distance, s),
    shift: mix(a.shift, b.shift, s),
  };
}
