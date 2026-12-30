/** Géométrie des boutons liquides : une pilule échantillonnée le long de son bord, tirée vers le pointeur ou pincée par l'appui. Aucun DOM. */

export type Point = [number, number];
/**
 * `x`, `y` : le pointeur dans le repère du bouton. `force` : 1 sous le pointeur. `serre` : 1 pendant l'appui. Zéro au repos,
 * et un peu au-delà pendant le rebond. `vague`, `phase` : l'ondulation du bord. `onde` : secondes depuis le relâchement.
 */
export type Goutte = { l: number; h: number; x: number; y: number; force?: number; serre?: number; vague?: number; phase?: number; onde?: number };

/** Jusqu'où la pointe suit le pointeur hors du bouton, en pixels. */
export const PORTEE = 26;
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

export function contour({ l, h, x, y, force = 0, serre = 0, vague = 0, phase = 0, onde = ONDE }: Goutte): Point[] {
  const r = Math.min(l, h) / 2;
  const tour = 2 * (l - 2 * r) + 2 * (h - 2 * r) + 2 * Math.PI * r;
  // Pointe : point du bord le plus proche du pointeur (`q`) et distance, négative dedans.
  const cx = borne(x, r, l - r);
  const cy = borne(y, r, h - r);
  const loin = Math.hypot(x - cx, y - cy);
  const qx = loin > .001 ? (x - cx) / loin : 0;
  const qy = loin > .001 ? (y - cy) / loin : y < h / 2 ? -1 : 1;
  const d = loin - r;
  const dehors = borne(d / 16, 0, 1);
  // Dedans : large et basse. Dehors : étroite, pincée (exposant sous 2) et aussi longue que l'écart.
  const hauteur = d < 0 ? 8 - 4 * Math.min(-d / r, 1) : Math.min(8 + d * .75, PORTEE - vague);
  const largeur = r * (1.25 - .5 * dehors);
  const exposant = 2 - .8 * dehors;
  // Pincement : le haut et le bas ensemble, à l'abscisse du pointeur, pas plus large sur un grand bouton.
  const base = Math.min(l, h, 64);
  const taille = borne(x, r * .75, l - r * .75);
  const creux = Math.min(base * .13, CREUX) * borne(serre, -.3, 1.15);
  // L'onde part du pointeur vers les bouts, à huit hauteurs par seconde.
  const front = onde * 8;
  const reste = Math.max(0, 1 - onde / ONDE) ** 2;
  // Un point tous les 5 px : l'onde reste lisse sur un bouton large.
  const n = borne(Math.round(tour / 5), 48, 160);
  return Array.from({ length: n }, (_, i) => {
    const p = bord(l, h, r, (i / n) * tour);
    const u = Math.hypot(p.x - cx - qx * r, p.y - cy - qy * r) / largeur;
    // Seul le côté tourné vers le pointeur est tiré : rien ne traverse la pilule.
    const face = Math.sqrt(Math.max(0, p.nx * qx + p.ny * qy));
    const tire = hauteur * borne(force, -.35, 1) * Math.exp(-(u ** exposant)) * face;
    const v = Math.abs(p.x - taille) / base;
    const pince = creux * Math.exp(-((v / .34) ** 2)) * Math.abs(p.ny);
    const ride = reste && base * .045 * reste * Math.exp(-(((v - front) / .4) ** 2)) * Math.cos((v - front) * 7) * Math.abs(p.ny);
    // Ce que le pincement chasse gonfle à peine le reste.
    const e = vague * Math.sin((i / n) * Math.PI * 6 + phase) - pince + creux * .15 - ride;
    return [p.x + qx * tire + p.nx * e, p.y + qy * tire + p.ny * e];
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
