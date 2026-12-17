import type { ProfileSample } from "./profile";

/** Fenêtre glissante par défaut : assez large pour ne pas prendre le bruit des altitudes pour du relief. */
export const SLOPE_WINDOW_M = 100;

/**
 * Classes de raideur du chemin (dénivelé / distance horizontale), en valeur absolue : le signe montée/descente se
 * garde à part. `key` sert de nom de classe CSS et de code court dans les tests.
 */
export type GradientClass = { min: number; key: string; label: string };

export const GRADIENT_CLASSES: readonly GradientClass[] = [
  { min: 0, key: "mild", label: "moins de 10 %" },
  { min: 10, key: "moderate", label: "10 à 20 %" },
  { min: 20, key: "steep", label: "20 à 30 %" },
  { min: 30, key: "extreme", label: "30 % et plus" },
];

export function gradientClassOf(percent: number): GradientClass {
  const abs = Math.abs(percent);
  let found = GRADIENT_CLASSES[0];
  for (const candidate of GRADIENT_CLASSES) if (abs >= candidate.min) found = candidate;
  return found;
}

/**
 * Raideur signée du chemin (%) à chaque point, sur une fenêtre glissante de `windowM` : entre un point et le
 * premier point du même segment situé à au moins `windowM` plus loin. Positive en montée, négative en descente.
 * Ce n'est pas la pente du terrain autour de la trace. Jamais à travers une coupure de segment (`seg` différent).
 * `null` quand le point n'a pas assez de recul dans son segment, ou sans altitude à l'un des deux bouts.
 */
export function trackGradient(samples: ProfileSample[], windowM = SLOPE_WINDOW_M): Array<number | null> {
  const result: Array<number | null> = samples.map(() => null);
  let segmentStart = 0;
  for (let i = 1; i <= samples.length; i += 1) {
    if (i === samples.length || samples[i].seg !== samples[segmentStart].seg) {
      computeOverSegment(segmentStart, i);
      segmentStart = i;
    }
  }
  function computeOverSegment(from: number, to: number) {
    const withEle: number[] = [];
    for (let i = from; i < to; i += 1) if (samples[i].ele !== null) withEle.push(i);
    let ahead = 0;
    for (let k = 0; k < withEle.length; k += 1) {
      const start = withEle[k];
      while (ahead < withEle.length && samples[withEle[ahead]].d - samples[start].d < windowM) ahead += 1;
      if (ahead >= withEle.length) break;
      const end = withEle[ahead];
      const deltaD = samples[end].d - samples[start].d;
      result[start] = (((samples[end].ele as number) - (samples[start].ele as number)) / deltaD) * 100;
    }
  }
  return result;
}

export type GradientPoint = { percent: number; class: GradientClass };

/**
 * Comme `trackGradient`, mais chaque point sans valeur propre reprend celle du point valide le plus proche dans son
 * segment (le début et la fin d'un segment n'ont pas assez de recul pour la fenêtre) : sert à colorer le tracé en
 * continu et à lire la raideur au curseur. `null` sur un point sans aucune valeur dans son segment (trop court, ou
 * segment sans altitude).
 */
export function trackSteepness(samples: ProfileSample[], windowM = SLOPE_WINDOW_M): Array<GradientPoint | null> {
  const filled: Array<number | null> = trackGradient(samples, windowM);
  fillAlongSegments(samples, filled, 1);
  fillAlongSegments(samples, filled, -1);
  return filled.map((percent) => (percent === null ? null : { percent, class: gradientClassOf(percent) }));
}

function fillAlongSegments(samples: ProfileSample[], values: Array<number | null>, direction: 1 | -1) {
  let carry: number | null = null;
  let seg = NaN;
  const start = direction === 1 ? 0 : samples.length - 1;
  for (let i = start; i >= 0 && i < samples.length; i += direction) {
    if (samples[i].seg !== seg) {
      seg = samples[i].seg;
      carry = null;
    }
    if (samples[i].ele === null) {
      carry = null;
      continue;
    }
    if (values[i] === null) values[i] = carry;
    else carry = values[i];
  }
}
