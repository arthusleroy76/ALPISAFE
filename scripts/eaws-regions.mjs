// Télécharge les contours CC0 des micro-régions EAWS (Euregio et Carinthie ; Italie AINEVA et Val d’Aran),
// les simplifie, puis les écrit dans `src/features/meteo-avalanches/avalanches/donnees/` (polygones joints par `regionID` au bulletin).
// Usage : node scripts/eaws-regions.mjs (réseau requis ; à relancer si les micro-régions changent)
import { writeFile } from "node:fs/promises";

/** Un fichier par lot : relancer l'un ne réécrit pas l'autre. Usage d'un seul lot : `node scripts/eaws-regions.mjs italie-aran`. */
const FILES = {
  euregio: { name: "eaws-regions.json", codes: ["AT-07", "AT-02", "IT-32-BZ", "IT-32-TN"] },
  "italie-aran": { name: "eaws-regions-italie-aran.json", codes: ["IT-21", "IT-23", "IT-25", "IT-34", "IT-36", "IT-57", "ES-CT-L"] },
};
const BASE = "https://regions.avalanches.org/micro-regions/latest";
/** Degrés : environ 110 m à cette latitude. Plus fin (0,0005°), le fichier dépasse 150 Ko. */
const TOLERANCE = 0.001;
const ROUND = 1e4;

const round = (value) => Math.round(value * ROUND) / ROUND;

/** Douglas-Peucker, sur des coordonnées déjà en degrés. */
function simplify(points, tolerance) {
  if (points.length <= 2) return points;
  const sqTolerance = tolerance * tolerance;
  const sqSegmentDistance = ([px, py], [ax, ay], [bx, by]) => {
    let x = ax, y = ay, dx = bx - ax, dy = by - ay;
    if (dx !== 0 || dy !== 0) {
      const t = ((px - x) * dx + (py - y) * dy) / (dx * dx + dy * dy);
      if (t > 1) { x = bx; y = by; } else if (t > 0) { x += dx * t; y += dy * t; }
    }
    dx = px - x; dy = py - y;
    return dx * dx + dy * dy;
  };
  const kept = new Array(points.length).fill(false);
  kept[0] = kept[points.length - 1] = true;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop();
    let farthest = -1, farthestDistance = sqTolerance;
    for (let i = first + 1; i < last; i++) {
      const distance = sqSegmentDistance(points[i], points[first], points[last]);
      if (distance > farthestDistance) { farthest = i; farthestDistance = distance; }
    }
    if (farthest !== -1) {
      kept[farthest] = true;
      stack.push([first, farthest], [farthest, last]);
    }
  }
  return points.filter((_, i) => kept[i]);
}

/** Simplifie puis arrondit un anneau ; `null` si l'anneau devient dégénéré (moins de 4 points, non fermé). */
function ring(coordinates) {
  const rounded = simplify(coordinates, TOLERANCE).map(([x, y]) => [round(x), round(y)]);
  const deduped = rounded.filter((point, i) => i === 0 || point[0] !== rounded[i - 1][0] || point[1] !== rounded[i - 1][1]);
  return deduped.length >= 4 ? deduped : null;
}

function polygons(geometry) {
  const { type, coordinates } = geometry ?? {};
  const all = type === "Polygon" ? [coordinates] : type === "MultiPolygon" ? coordinates : [];
  return all.flatMap((rings) => {
    const done = rings.map(ring).filter(Boolean);
    return done.length ? [done] : [];
  });
}

for (const key of process.argv[2] ? [process.argv[2]] : Object.keys(FILES)) {
  const { name, codes } = FILES[key];
  const regions = [];
  for (const code of codes) {
    const response = await fetch(`${BASE}/${code}_micro-regions.geojson.json`);
    if (!response.ok) throw new Error(`${code} : ${response.status}`);
    const geojson = await response.json();
    for (const feature of geojson.features ?? []) {
      if (feature.properties?.end_date) continue; // micro-région retirée
      const id = feature.properties?.id;
      const rings = polygons(feature.geometry);
      if (id && rings.length) regions.push({ id, rings });
    }
    console.log(`${code} : ${geojson.features?.length ?? 0} micro-régions lues`);
  }

  const today = new Date().toISOString().slice(0, 10);
  const content = {
    source: `https://gitlab.com/eaws/eaws-regions (regions.avalanches.org/micro-regions/latest), copié le ${today.split("-").reverse().join("/")}`,
    licence: "CC0 1.0 Universal",
    copiedAt: today,
    regions,
  };
  const out = new URL(`../src/features/meteo-avalanches/avalanches/donnees/${name}`, import.meta.url);
  await writeFile(out, `${JSON.stringify(content)}\n`);
  console.log(`${name} : ${regions.length} micro-régions, ${(JSON.stringify(content).length / 1024).toFixed(1)} Ko`);
}
