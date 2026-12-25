/**
 * Météo de l'accueil : une ambiance illustrative qui change lentement, jamais la météo réelle.
 * Tout se déduit du temps écoulé, sans hasard à l'exécution : la même seconde donne le même ciel.
 */
type Point = [number, number, number];

/** Un tour complet : lever du soleil, orage, mer de nuages au couchant, nuit et neige. */
export const CYCLE_S = 240;
/** Deux éclairs sont toujours séparés d'au moins ce temps (au plus deux flashs par seconde, règle d'accessibilité : trois). */
export const MIN_STRIKE_GAP_S = 2.5;
const SLOT_S = 4;
const JITTER_S = SLOT_S - MIN_STRIKE_GAP_S;
/** Un éclair reste visible ce temps-là. */
const BOLT_LIFE_S = 0.45;

export type Weather = {
  clouds: number; storm: number; rain: number; snow: number; stars: number; sea: number;
  /** Lumière du soleil (0 à 1), voilée par les nuages. */
  sun: number;
  /** Hauteur du soleil, de -1 (milieu de la nuit) à 1 (midi). */
  sunHeight: number;
  /** Sa place d'est (0) en ouest (1) ; la nuit il revient, sous l'horizon. */
  sunAlong: number;
};

/** Ciel des pages fixes (« réduire les animations ») : nuit dégagée, sans éclair. */
export const CALM: Weather = { clouds: 0, storm: 0, rain: 0, snow: 0, stars: 1, sea: 0, sun: 0, sunHeight: -1, sunAlong: 0 };

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** Monte entre `a` et `b`, redescend entre `c` et `d`. */
const plateau = (x: number, a: number, b: number, c: number, d: number) => smooth(a, b, x) * (1 - smooth(c, d, x));

/** La visite commence peu après le lever. */
const SINCE_SUNRISE_S = 22;

// Vraie trajectoire solaire (latitude des Alpes, jour le plus long de l'année) : le ciel lève et couche le
// soleil selon l'angle horaire et la déclinaison, pas selon une cloche inventée.
const LATITUDE_RAD = (46 * Math.PI) / 180;
const DECLINATION_RAD = (23.44 * Math.PI) / 180;
const SIN_LAT = Math.sin(LATITUDE_RAD), COS_LAT = Math.cos(LATITUDE_RAD);
const SIN_DECL = Math.sin(DECLINATION_RAD), COS_DECL = Math.cos(DECLINATION_RAD);
/** Demi-arc diurne : l'angle horaire au lever (et, par symétrie, au coucher). */
const SUNRISE_HOUR_ANGLE = Math.acos(-Math.tan(LATITUDE_RAD) * Math.tan(DECLINATION_RAD));
/** Instant (sur l'échelle `since`) où le soleil se couche ; le lever est fixé à `since = 0`. */
const SINCE_SUNSET_S = (SUNRISE_HOUR_ANGLE / Math.PI) * CYCLE_S;

/** Hauteur du soleil (sinus de son élévation réelle) : lever et coucher obliques, culmination plate. */
function sunHeightAt(since: number): number {
  const hourAngle = -SUNRISE_HOUR_ANGLE + (2 * Math.PI * since) / CYCLE_S;
  return SIN_LAT * SIN_DECL + COS_LAT * COS_DECL * Math.cos(hourAngle);
}

/** Sous ce seuil la nuit est noire, au-dessus le jour est plein ; large pour un lever/coucher lents. */
const DAYLIGHT_LOW = -0.44, DAYLIGHT_HIGH = 0.56;

export function weatherAt(seconds: number): Weather {
  const s = ((seconds % CYCLE_S) + CYCLE_S) % CYCLE_S;
  const since = (s + SINCE_SUNRISE_S) % CYCLE_S;
  const sunHeight = sunHeightAt(since);
  // D'est en ouest le jour, puis l'inverse la nuit (le soleil continue de tourner sous l'horizon) :
  // un aller-retour, pas un saut, pour rester continu à l'écran.
  const sunAlong = since < SINCE_SUNSET_S ? since / SINCE_SUNSET_S : 1 - (since - SINCE_SUNSET_S) / (CYCLE_S - SINCE_SUNSET_S);
  const clouds = Math.max(plateau(s, 28, 46, 76, 98), plateau(s, 180, 200, 208, 228));
  const storm = plateau(s, 38, 56, 68, 86);
  const sea = plateau(s, 82, 126, 158, 192);
  const snow = plateau(s, 184, 202, 206, 224);
  const daylight = smooth(DAYLIGHT_LOW, DAYLIGHT_HIGH, sunHeight);
  const sun = daylight * (1 - clouds);
  return { clouds, storm, rain: storm, snow, stars: (1 - clouds * 0.9) * (1 - daylight * 0.85), sea, sun, sunHeight, sunAlong };
}

/** Pseudo-aléatoire reproductible dans [0, 1[. */
function hash(n: number) {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** L'éclair de la case `slot` de 4 s, s'il y en a un : 70 % des cases, et seulement en plein orage. */
function slotStrike(slot: number): number | null {
  if (hash(slot) > 0.7) return null;
  const time = slot * SLOT_S + hash(slot + 0.5) * JITTER_S;
  return weatherAt(time).storm > 0.6 ? time : null;
}

/** Instants des éclairs entre deux moments, dans l'ordre. */
export function strikeTimes(from: number, to: number): number[] {
  const times: number[] = [];
  for (let slot = Math.floor(from / SLOT_S); slot * SLOT_S <= to; slot += 1) {
    const time = slotStrike(slot);
    if (time !== null && time >= from && time <= to) times.push(time);
  }
  return times;
}

/** L'éclair visible à cet instant : sa date, son âge et sa graine (sa forme). */
export function strikeAt(seconds: number): { time: number; age: number; seed: number } | null {
  const slot = Math.floor(seconds / SLOT_S);
  for (const candidate of [slot, slot - 1]) {
    const time = slotStrike(candidate);
    if (time !== null && seconds >= time && seconds - time < BOLT_LIFE_S) return { time, age: seconds - time, seed: candidate };
  }
  return null;
}

/** Lueur du ciel (0 à 1) : un coup franc puis un rappel plus faible, comme un vrai éclair, puis le noir. */
export function flashAt(seconds: number): number {
  const strike = strikeAt(seconds);
  if (!strike) return 0;
  const { age } = strike;
  const first = Math.exp(-age / 0.06);
  const echo = age >= 0.16 ? 0.4 * Math.exp(-(age - 0.16) / 0.05) : 0;
  const value = Math.min(1, first + echo);
  return value < 0.005 ? 0 : value;
}

export type BoltSegment = { a: Point; b: Point; width: number };

/** Générateur reproductible (mulberry32). */
function seeded(seed: number) {
  let state = (seed * 2654435761) >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const length = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/** Trait brisé : chaque milieu est déplacé de côté, de moins en moins à mesure que les morceaux raccourcissent. */
function jagged(from: Point, to: Point, depth: number, next: () => number): Point[] {
  let line: Point[] = [from, to];
  for (let level = 0; level < depth; level += 1) {
    const refined: Point[] = [line[0]];
    for (let i = 1; i < line.length; i += 1) {
      const [a, b] = [line[i - 1], line[i]];
      const spread = length(a, b) * 0.32;
      const middle = lerp(a, b, 0.5);
      middle[0] += (next() - 0.5) * spread;
      middle[2] += (next() - 0.5) * spread;
      middle[1] += (next() - 0.5) * spread * 0.25;
      refined.push(middle, b);
    }
    line = refined;
  }
  return line;
}

/** Un éclair : un tronc du ciel au sol et quelques branches plus fines qui partent vers le bas. */
export function boltPath(seed: number, from: Point, to: Point): BoltSegment[] {
  const next = seeded(seed);
  const trunk = jagged(from, to, 6, next);
  const segments: BoltSegment[] = trunk.slice(1).map((b, i) => ({ a: trunk[i], b, width: 1 }));
  for (let i = 4; i < trunk.length - 8; i += 1) {
    if (next() > 0.09) continue;
    const start = trunk[i];
    const reach = length(start, to) * (0.25 + next() * 0.3);
    const end: Point = [start[0] + (next() - 0.5) * reach * 1.4, Math.max(to[1], start[1] - reach * (0.6 + next() * 0.4)), start[2] + (next() - 0.5) * reach * 1.4];
    const branch = jagged(start, end, 4, next).map((p, j): Point => (j === 0 ? p : [p[0], Math.min(p[1], from[1]), p[2]]));
    segments.push(...branch.slice(1).map((b, j) => ({ a: branch[j], b, width: 0.45 })));
  }
  return segments;
}
