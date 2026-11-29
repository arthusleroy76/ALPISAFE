/** Progression du fil rouge de l'accueil : défilement natif → caméra, fil sur le relief, tracé de la page. */
export type Point = { x: number; y: number };
export type ThreadPoint = Point & { s: number };
export type ThreadPath = { d: string; length: number; points: ThreadPoint[] };

/** Part du fil déjà dessinée à l'arrivée, pour donner envie de défiler. */
export const THREAD_START = 0.18;
const STEPS = 48;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** 0 en haut de page, 1 quand la scène collante se libère. */
export function flightProgress({ scrollY, heroTop, heroHeight, stageHeight }: { scrollY: number; heroTop: number; heroHeight: number; stageHeight: number }): number {
  const travel = heroTop + heroHeight - stageHeight;
  if (travel <= 0) return scrollY > 0 ? 1 : 0;
  return clamp(scrollY / travel);
}

export const sceneThread = (progress: number) => (progress >= 1 ? 1 : THREAD_START + (1 - THREAD_START) * clamp(progress));

const round = (value: number) => Math.round(value * 10) / 10;

/** Courbes en S entre les étapes, toujours vers le bas, avec des tangentes verticales à chaque étape. */
export function buildThreadPath(nodes: Point[]): ThreadPath {
  const stops = nodes.reduce<Point[]>((kept, node) => (kept.length === 0 || node.y > kept[kept.length - 1].y ? [...kept, node] : kept), []);
  if (stops.length < 2) return { d: "", length: 0, points: [] };
  const points: ThreadPoint[] = [{ ...stops[0], s: 0 }];
  for (let i = 1; i < stops.length; i += 1) {
    const a = stops[i - 1];
    const b = stops[i];
    for (let step = 1; step <= STEPS; step += 1) {
      const t = step / STEPS;
      const x = a.x + (b.x - a.x) * t * t * (3 - 2 * t);
      const y = a.y + (b.y - a.y) * (1.5 * t * (1 - t) + t ** 3);
      const previous = points[points.length - 1];
      points.push({ x, y, s: previous.s + Math.hypot(x - previous.x, y - previous.y) });
    }
  }
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"}${round(p.x)} ${round(p.y)}`).join("");
  return { d, length: points[points.length - 1].s, points };
}

/** Interpole entre les deux points qui encadrent `value` selon la clé croissante `key`. */
function around(points: ThreadPoint[], key: "y" | "s", value: number): ThreadPoint {
  let low = 0;
  let high = points.length - 1;
  if (value <= points[low][key]) return points[low];
  if (value >= points[high][key]) return points[high];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (points[middle][key] <= value) low = middle;
    else high = middle;
  }
  const a = points[low];
  const b = points[high];
  const f = (value - a[key]) / (b[key] - a[key] || 1);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, s: a.s + (b.s - a.s) * f };
}

/** Longueur dessinée quand la lecture atteint la hauteur `y`. */
export const lengthAtY = (path: ThreadPath, y: number) => (path.points.length ? around(path.points, "y", y).s : 0);

/** Le fil de page part du bout du fil sur le relief : il ne commence qu'une fois le vol terminé. */
export const pageThreadLength = (path: ThreadPath, progress: number, y: number) => (progress < 1 ? 0 : lengthAtY(path, y));

export const pointAtLength = (path: ThreadPath, s: number): Point => (path.points.length ? around(path.points, "s", s) : { x: 0, y: 0 });

/** Hauteur lue dans le document : 62 % de l'écran, puis jusqu'au bas quand la page ne défile plus. */
export function readingLine({ scrollY, viewport, documentHeight }: { scrollY: number; viewport: number; documentHeight: number }): number {
  const base = (viewport * 62) / 100;
  const maxScroll = Math.max(0, documentHeight - viewport);
  const catchUp = Math.max(0, scrollY - (maxScroll - (viewport - base)));
  return Math.min(documentHeight, scrollY + base + catchUp);
}
