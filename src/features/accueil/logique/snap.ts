/** En dessous, le geste est un effleurement : la page revient où elle était. Sur Mac, un cran de souris lent ne pousse que de 4 px. */
const TOUCHED = 4;

/** Ce qu'il faut d'une section pour savoir où la page s'y pose, en pixels depuis le haut de la page. */
export type Section = { start: number; end: number; align: string };
export type Stops = { points: number[]; /** Sections plus hautes que l'écran : on y lit librement. */ free: [number, number][] };

/** `start` pose le haut de la section en haut de l'écran, `end` son bas en bas. Une section trop haute a les deux. */
export function stopsOf(sections: Section[], max: number): Stops {
  const within = (y: number) => Math.round(Math.min(max, Math.max(0, y)));
  const tall = sections.filter(({ start, end }) => end - start > 1);
  const points = sections.flatMap((section) => {
    const { start, end, align } = section;
    if (tall.includes(section)) return [start, end];
    return align === "start" ? start : align === "end" ? end : (start + end) / 2;
  });
  return {
    points: [...new Set(points.map(within))].sort((a, b) => a - b),
    free: tall.map(({ start, end }) => [within(start), within(end)]),
  };
}

/**
 * Où poser la page une fois la molette relâchée. Un geste mène au point suivant dans son sens ; s'il a déjà
 * dépassé un point sans atteindre la moitié du trajet d'après, il revient sur ce point. `push` est la poussée signée
 * de la molette : sur une machine lente, le navigateur a parfois ramené la page au départ avant la fin du geste.
 */
export function restingPoint({ points, free }: Stops, from: number, y: number, push: number): number {
  const reading = free.some(([start, end]) => Math.min(from, y) >= start && Math.max(from, y) <= end && (push > 0 ? from < end : from > start));
  if (reading || !points.length) return y;
  if (Math.max(Math.abs(y - from), Math.abs(push)) < TOUCHED) return points.reduce((best, point) => (Math.abs(point - from) < Math.abs(best - from) ? point : best));
  const direction = Math.sign(push);
  // Dans le sens du geste : le dernier point atteint, puis le prochain.
  const ahead = (point: number) => (point - y) * direction;
  const ordered = direction > 0 ? points : points.toReversed();
  const reached = ordered.findLast((point) => ahead(point) <= 0);
  const next = ordered.find((point) => ahead(point) > 0);
  if (reached === undefined) return next!;
  if (next === undefined) return reached;
  const passed = (reached - from) * direction > 0;
  return passed && Math.abs(y - reached) < Math.abs(next - reached) / 2 ? reached : next;
}
