/**
 * Préparation des espaces protégés des Pyrénées espagnoles (MITECO, ENP 2025, EPSG:25830).
 * Lancement et sources : `scripts/espaces-espagne.mjs`.
 */

/** Écart maximal entre le contour gardé et le contour du fichier d'origine, en mètres. */
export const TOLERANCE_M = 20;
/**
 * Ouest, sud, est, nord. De la limite ouest de la Navarre (-2,55) au cap de Creus (3,35). Un espace est gardé s'il
 * atteint le 42e parallèle : Montseny, Montserrat et Moncayo sont plus au sud. La même emprise est dans
 * `ES_READ` (`logique/zones.ts`).
 */
export const BOUNDS = [-2.55, 42, 3.35, 43.35];
/** Codes NUTS 2 du champ `NUT2`. */
const COMMUNITIES = { 22: "Navarra", 24: "Aragón", 51: "Cataluña" };
const KEPT = /^(Parque (Nacional|Natural|Regional)|Reserva (Natural|Integral)|Monumento Natural|Paraje Natural de Interés Nacional)/;

const A = 6378137;
const F = 1 / 298.257222101;
const N = F / (2 - F);
const RADIUS = (A / (1 + N)) * (1 + N ** 2 / 4 + N ** 4 / 64);
const BETA = [N / 2 - (2 * N ** 2) / 3 + (37 * N ** 3) / 96, N ** 2 / 48 + N ** 3 / 15, (17 * N ** 3) / 480];
const DELTA = [2 * N - (2 * N ** 2) / 3 - 2 * N ** 3, (7 * N ** 2) / 3 - (8 * N ** 3) / 5, (56 * N ** 3) / 15];

/** Projection inverse de Krüger, fuseau UTM 30 Nord sur l'ellipsoïde GRS80. */
export function utm30ToLonLat([easting, northing]) {
  const xi = northing / (0.9996 * RADIUS);
  const eta = (easting - 500000) / (0.9996 * RADIUS);
  let xip = xi;
  let etap = eta;
  BETA.forEach((beta, i) => {
    const k = 2 * (i + 1);
    xip -= beta * Math.sin(k * xi) * Math.cosh(k * eta);
    etap -= beta * Math.cos(k * xi) * Math.sinh(k * eta);
  });
  const chi = Math.asin(Math.sin(xip) / Math.cosh(etap));
  const lat = DELTA.reduce((sum, delta, i) => sum + delta * Math.sin(2 * (i + 1) * chi), chi);
  const lon = Math.atan2(Math.sinh(etap), Math.cos(xip));
  return [-3 + (lon * 180) / Math.PI, (lat * 180) / Math.PI];
}

function distance([x, y], [ax, ay], [bx, by]) {
  const [dx, dy] = [bx - ax, by - ay];
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length)) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

/** Douglas-Peucker sur un anneau en mètres. Un anneau réduit à moins de 4 points est gardé tel quel. */
export function simplify(ring, tolerance) {
  const keep = new Set([0, ring.length - 1]);
  const stack = [[0, ring.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop();
    let far = 0;
    let index = 0;
    for (let i = from + 1; i < to; i += 1) {
      const d = distance(ring[i], ring[from], ring[to]);
      if (d > far) [far, index] = [d, i];
    }
    if (far > tolerance) {
      keep.add(index);
      stack.push([from, index], [index, to]);
    }
  }
  return keep.size < 4 ? ring : ring.filter((_, i) => keep.has(i));
}

const side = ([ax, ay], [bx, by], [cx, cy]) => Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));

/** Croisements francs entre deux côtés d'un polygone, trous compris. Deux côtés qui se touchent ne comptent pas. */
export function crossings(rings) {
  const edges = rings.flatMap((ring) =>
    ring.slice(1).map((b, i) => ({ a: ring[i], b, west: Math.min(ring[i][0], b[0]), east: Math.max(ring[i][0], b[0]) })),
  );
  edges.sort((one, other) => one.west - other.west);
  let count = 0;
  edges.forEach(({ a, b, east }, i) => {
    for (let j = i + 1; j < edges.length && edges[j].west <= east; j += 1) {
      const { a: c, b: d } = edges[j];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) count += 1;
    }
  });
  return count;
}

/** Tolérance réduite tant que le résultat se croise ; à 0, le contour d'origine. `finish` : reprojection et arrondi. */
export function simplifyPolygon(rings, tolerance, finish = (point) => point) {
  for (const metres of [tolerance, tolerance / 2, tolerance / 4, tolerance / 10, 0]) {
    const out = rings.map((ring) => (metres ? simplify(ring, metres) : ring).map(finish));
    if (!crossings(out)) return out;
  }
  throw new Error("Contour qui se croise même sans simplification.");
}

const round = (value) => Math.round(value * 1e5) / 1e5;
const polygonsOf = ({ type, coordinates }) => (type === "Polygon" ? [coordinates] : coordinates);
const touches = (polygons) => {
  const points = polygons.flatMap(([outer]) => outer);
  const [west, south, east, north] = BOUNDS;
  return points.some(([x]) => x >= west) && points.some(([x]) => x <= east) && points.some(([, y]) => y >= south) && points.some(([, y]) => y <= north);
};
const slug = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** `reserves` : réserves naturelles d'IDENA, rapprochées par le code du site, pour leur texte de déclaration. */
export function buildFile({ features, reserves, dataDate, prepared }) {
  const declared = new Map(
    reserves.map(({ properties: p }) => [p.IDEPES, { url: p.URLDECLARA?.replace(/^http:/, "https:"), date: p.BEGINLIFE?.split("/").reverse().join("-") }]),
  );
  const zones = new Map();
  for (const { geometry, properties: p } of features) {
    const community = COMMUNITIES[p.NUT2];
    if (!community || !KEPT.test(p.ODESIGNATE)) continue;
    if (!touches(polygonsOf(geometry).map((rings) => rings.map((ring) => ring.map(utm30ToLonLat))))) continue;
    const polygons = polygonsOf(geometry).map((rings) => simplifyPolygon(rings, TOLERANCE_M, (point) => utm30ToLonLat(point).map(round)));
    const id = `${p.SITE_CODE_}-${slug(p.ODESIGNATE)}`;
    const known = zones.get(id);
    if (known) known.geometry.coordinates.push(...polygons);
    else {
      const link = declared.get(p.SITE_CODE_);
      zones.set(id, {
        // La source écrit certaines apostrophes catalanes avec un accent grave.
        id, name: p.SITE_NAME.replaceAll("`", "’"), designation: p.ODESIGNATE, community,
        ...(community === "Navarra" && link?.url ? { declared: link } : {}),
        geometry: { type: "MultiPolygon", coordinates: polygons },
      });
    }
  }
  return { dataDate, prepared, tolerance: TOLERANCE_M, zones: [...zones.values()].sort((a, b) => a.name.localeCompare(b.name, "es")) };
}
