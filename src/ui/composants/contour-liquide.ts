/** Géométrie des boutons liquides : une pilule échantillonnée le long de son bord, gonflée ou pincée sous le pointeur. Aucun DOM. */

export type Point = [number, number];
/**
 * `x` : le pointeur dans le repère du bouton. `gonfle` : 1 au survol. `serre` : 1 pendant l'appui. `onde` : secondes depuis
 * le relâchement. Zéro au repos ; les deux premiers dépassent un peu pendant le rebond.
 */
export type Goutte = { l: number; h: number; x: number; gonfle?: number; serre?: number; onde?: number };

/** Durée de l'onde du relâchement, en secondes. */
export const ONDE = .55;
/** Pincement le plus creux, en pixels : un texte sur deux lignes n'est qu'à 8 px du bord. */
export const CREUX = 6.5;

const borne = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

/** Point du bord à l'abscisse `s`, avec sa normale sortante. Sens : haut vers la droite, puis le tour. */
function bord(l: number, h: number, r: number, s: number) {
  const a = l - 2 * r;
  const b = h - 2 * r;
  const quart = (Math.PI / 2) * r;
  const cotes = [
    { long: a, x: (t: number) => r + t, y: () => 0, angle: () => -Math.PI / 2 },
    { long: quart, cx: l - r, cy: r, de: -Math.PI / 2 },
    { long: b, x: () => l, y: (t: number) => r + t, angle: () => 0 },
    { long: quart, cx: l - r, cy: h - r, de: 0 },
    { long: a, x: (t: number) => l - r - t, y: () => h, angle: () => Math.PI / 2 },
    { long: quart, cx: r, cy: h - r, de: Math.PI / 2 },
    { long: b, x: () => 0, y: (t: number) => h - r - t, angle: () => Math.PI },
    { long: quart, cx: r, cy: r, de: Math.PI },
  ];
  let reste = s;
  const cote = cotes.find((c, i) => i === cotes.length - 1 || reste < c.long || ((reste -= c.long), false))!;
  if ("de" in cote) {
    const angle = cote.de! + reste / r;
    return { x: cote.cx! + r * Math.cos(angle), y: cote.cy! + r * Math.sin(angle), nx: Math.cos(angle), ny: Math.sin(angle) };
  }
  const angle = cote.angle!();
  return { x: cote.x!(reste), y: cote.y!(reste), nx: Math.cos(angle), ny: Math.sin(angle) };
}

/** Le haut et le bas bougent ensemble, à l'abscisse du pointeur : la hauteur de celui-ci ne compte pas. */
export function contour({ l, h, x, gonfle = 0, serre = 0, onde = ONDE }: Goutte): Point[] {
  const r = Math.min(l, h) / 2;
  const tour = 2 * (l - 2 * r) + 2 * (h - 2 * r) + 2 * Math.PI * r;
  // Un grand bouton n'est pas pincé plus large qu'un bouton courant.
  const base = Math.min(l, h, 64);
  const cx = borne(x, r * .75, l - r * .75);
  const creux = Math.min(base * .13, CREUX) * borne(serre, -.3, 1.15);
  const bosse = base * .05 * borne(gonfle, -.3, 1.3);
  // L'onde part du pointeur vers les bouts, à huit hauteurs par seconde.
  const front = onde * 8;
  const reste = Math.max(0, 1 - onde / ONDE) ** 2;
  // Un point tous les 5 px : l'onde reste lisse sur un bouton large.
  const n = borne(Math.round(tour / 5), 48, 160);
  return Array.from({ length: n }, (_, i) => {
    const p = bord(l, h, r, (i / n) * tour);
    const u = Math.abs(p.x - cx) / base;
    const bosselle = bosse * Math.exp(-((u / .9) ** 2)) * Math.abs(p.ny);
    const pince = creux * Math.exp(-((u / .34) ** 2)) * Math.abs(p.ny);
    // Ce que le pincement chasse gonfle à peine le reste.
    const chasse = creux * .15;
    const vague = reste && base * .045 * reste * Math.exp(-(((u - front) / .4) ** 2)) * Math.cos((u - front) * 7) * Math.abs(p.ny);
    const d = bosselle - pince + chasse - vague;
    return [p.x + p.nx * d, p.y + p.ny * d];
  });
}

/** Le même contour rentré de `e` pixels, pour le trait. */
export function rentrer(points: Point[], e: number): Point[] {
  return points.map(([x, y], i) => {
    const [ax, ay] = points[(i + points.length - 1) % points.length];
    const [bx, by] = points[(i + 1) % points.length];
    const n = Math.hypot(bx - ax, by - ay) || 1;
    return [x - ((by - ay) / n) * e, y + ((bx - ax) / n) * e];
  });
}

/** Courbe fermée lissée (Catmull-Rom écrite en Bézier), à mettre dans `path()`. */
export function chemin(points: Point[]): string {
  const n = points.length;
  const ecrire = (...v: number[]) => v.map((c) => c.toFixed(1)).join(" ");
  const courbes = points.map((p1, i) => {
    const [p0, p2, p3] = [points[(i + n - 1) % n], points[(i + 1) % n], points[(i + 2) % n]];
    return `C${ecrire(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1])}`;
  });
  return `M${ecrire(...points[0])}${courbes.join("")}Z`;
}
