// Contours des départements de métropole, réduits pour relier un point à son département sur l'appareil.
// Source : IGN, ADMIN EXPRESS COG CARTO, Licence Ouverte 2.0 (géoplateforme, service WFS).
// Usage : node scripts/vigilance-departements.mjs [fichier.geojson déjà téléchargé] (sinon réseau requis)
import { readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";

const SOURCE = "https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ADMINEXPRESS-COG-CARTO.LATEST:departement&outputFormat=application/json&SRSNAME=CRS:84";
const OUTPUT = "src/features/vigilances/donnees/departements.json";
/** En degrés, environ 500 m : un point à moins de 2 km d'une limite est de toute façon lu dans les deux départements. */
const TOLERANCE = 0.005;
const round = (value) => Math.round(value * 1000) / 1000;

function distance([x, y], [ax, ay], [bx, by]) {
  const [dx, dy] = [bx - ax, by - ay];
  const t = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

/** Douglas-Peucker, sur une ligne ouverte. */
function simplify(points) {
  if (points.length < 3) return points;
  let farthest = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const found = distance(points[i], points[0], points[points.length - 1]);
    if (found > farthest) [farthest, index] = [found, i];
  }
  if (farthest <= TOLERANCE) return [points[0], points[points.length - 1]];
  return [...simplify(points.slice(0, index + 1)).slice(0, -1), ...simplify(points.slice(index))];
}

/** Un contour fermé se simplifie en deux moitiés ; un îlot réduit à rien est écarté. */
function ring(points) {
  const half = Math.floor(points.length / 2);
  const kept = [...simplify(points.slice(0, half + 1)).slice(0, -1), ...simplify(points.slice(half))].map(([x, y]) => [round(x), round(y)]);
  return kept.length >= 4 ? kept : null;
}

const raw = process.argv[2] ? await readFile(process.argv[2], "utf8") : await (await fetch(SOURCE)).text();
const departments = JSON.parse(raw).features
  .filter(({ properties }) => !properties.code_insee.startsWith("97"))
  .map(({ properties, geometry }) => {
    const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    return { code: properties.code_insee, name: properties.nom_officiel, rings: polygons.map((polygon) => ring(polygon[0])).filter(Boolean) };
  })
  .sort((a, b) => a.code.localeCompare(b.code));
if (departments.length !== 96) throw new Error(`96 départements attendus, ${departments.length} lus`);
const text = JSON.stringify({ source: "IGN, ADMIN EXPRESS COG CARTO, Licence Ouverte 2.0", date: new Date().toISOString().slice(0, 10), departments });
await writeFile(OUTPUT, `${text}\n`);
console.log(`${OUTPUT} : ${text.length} octets, ${gzipSync(text).length} compressés`);
