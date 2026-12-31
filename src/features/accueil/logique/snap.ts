/** En dessous, le geste est un effleurement : la page revient où elle était. */
const TOUCHED = 8;

/**
 * Où poser la page une fois la molette relâchée. Un geste mène au point suivant dans son sens ; s'il a déjà
 * dépassé un point sans atteindre la moitié du trajet d'après, il revient sur ce point. `push` est la poussée signée
 * de la molette : sur une machine lente, le navigateur a parfois ramené la page au départ avant la fin du geste.
 */
export function restingPoint(points: number[], from: number, y: number, push: number): number {
  if (!points.length) return y;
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
