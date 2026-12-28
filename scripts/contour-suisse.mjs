// Contour extérieur de la Suisse et du Liechtenstein réunis, pour décider de proposer les fermetures des chemins suisses.
// Source : Natural Earth 1:10m, « Admin 1 – States, Provinces » (ne_10m_admin_1_states_provinces) v5.1.2, domaine public.
// Le fichier source (GeoJSON) n'est pas copié dans le dépôt : le télécharger sur naturalearthdata.com, puis
// Usage : node scripts/contour-suisse.mjs chemin/vers/admin1.geojson
import { readFile, writeFile } from "node:fs/promises";

const OUTPUT = new URL("../src/features/itineraires/logique/swiss-outline.ts", import.meta.url);
const COUNTRIES = ["Switzerland", "Liechtenstein"];
/** Écart maximal à la ligne d'origine, en kilomètres. */
const TOLERANCE_KM = 1.25;
const KM_PER_DEGREE = 111.32;
const K = Math.cos((46.8 * Math.PI) / 180);

const file = process.argv[2];
if (!file) throw new Error("Chemin du GeoJSON admin 1 manquant.");
const { features } = JSON.parse(await readFile(file, "utf8"));
const own = features.filter((feature) => COUNTRIES.includes(feature.properties.admin));
if (!own.length) throw new Error("Aucun canton dans ce fichier.");

// Une arête partagée par deux cantons est intérieure : le contour est fait des arêtes vues une seule fois.
const edges = new Map();
for (const { geometry } of own) {
  for (const polygon of geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates) {
    for (const ring of polygon) {
      for (let i = 1; i < ring.length; i += 1) {
        const [a, b] = [ring[i - 1].join(","), ring[i].join(",")];
        if (a === b) continue;
        const key = a < b ? `${a};${b}` : `${b};${a}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
  }
}
const next = new Map();
for (const [key, count] of edges) {
  if (count !== 1) continue;
  const [a, b] = key.split(";");
  next.set(a, [...(next.get(a) ?? []), b]);
  next.set(b, [...(next.get(b) ?? []), a]);
}
const seen = new Set();
const rings = [];
for (const start of next.keys()) {
  if (seen.has(start)) continue;
  const ring = [];
  for (let at = start; at; at = next.get(at).find((other) => !seen.has(other))) {
    seen.add(at);
    ring.push(at.split(",").map(Number));
  }
  rings.push(ring);
}
const outline = rings.sort((a, b) => b.length - a.length)[0];
if (rings.length > 1) console.log(`Autres anneaux ignorés : ${rings.slice(1).map((ring) => ring.length).join(", ")} points.`);

/** Distance de p au segment [a, b], en kilomètres. */
function distance([px, py], [ax, ay], [bx, by]) {
  const [x, y] = [(ax - px) * K, ay - py];
  const [dx, dy] = [(bx - ax) * K, by - ay];
  const t = dx || dy ? Math.max(0, Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(x + t * dx, y + t * dy) * KM_PER_DEGREE;
}

/** Douglas-Peucker. */
function simplify(points) {
  let [far, at] = [0, 0];
  for (let i = 1; i < points.length - 1; i += 1) {
    const d = distance(points[i], points[0], points[points.length - 1]);
    if (d > far) [far, at] = [d, i];
  }
  if (far <= TOLERANCE_KM) return [points[0], points[points.length - 1]];
  return [...simplify(points.slice(0, at + 1)).slice(0, -1), ...simplify(points.slice(at))];
}

// L'anneau est fermé : on le coupe en deux avant de simplifier.
const closed = [...outline, outline[0]];
const half = Math.floor(closed.length / 2);
const points = [...simplify(closed.slice(0, half + 1)).slice(0, -1), ...simplify(closed.slice(half))]
  .map(([lon, lat]) => [Math.round(lon * 100), Math.round(lat * 100)]);

/** L'arrondi au centième compris, aucun point d'origine ne doit s'écarter de plus de 1,5 km. */
const degrees = points.map(([lon, lat]) => [lon / 100, lat / 100]);
const worst = Math.max(...outline.map((p) => Math.min(...degrees.slice(1).map((b, i) => distance(p, degrees[i], b)))));
if (worst > 1.5) throw new Error(`Écart de ${worst.toFixed(2)} km : baisser TOLERANCE_KM.`);

// Écarts d'un point au précédent : des petits nombres, qui se compressent bien.
const steps = points.map(([lon, lat], i) => (i ? [lon - points[i - 1][0], lat - points[i - 1][1]] : [lon, lat]));

await writeFile(OUTPUT, `/**
 * Contour extérieur de la Suisse et du Liechtenstein réunis, en centièmes de degré (longitude, latitude) :
 * le premier point, puis l'écart d'un point au suivant.
 * Écrit par \`scripts/contour-suisse.mjs\` : ne pas modifier à la main.
 * Source : Natural Earth 1:10m, Admin 1 v5.1.2, domaine public. Écart maximal au fichier d'origine : ${worst.toFixed(1).replace(".", ",")} km.
 */
export const SWISS_OUTLINE_STEPS =
  "${steps.map((step) => step.join(",")).join(" ")}";
`);
console.log(`${points.length} points, écart maximal ${worst.toFixed(2)} km.`);
