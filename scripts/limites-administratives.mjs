// Télécharge les unités administratives de Natural Earth 1:10m (domaine public), ne garde que les pays et les
// unités que le registre des sites utilise, et n'écrit que leurs limites : un segment partagé par deux zones n'est
// stocké et simplifié qu'une fois, sans vide ni recouvrement entre voisins.
// Usage : node scripts/limites-administratives.mjs [fichier.geojson déjà téléchargé] (sinon réseau requis)
import { readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";

const VERSION = "v5.1.2";
const URL_GEOJSON = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${VERSION}/geojson/ne_10m_admin_1_states_provinces.geojson`;
const ROUND = 1000;
/** Écart toléré à la simplification : bien moins que les 2 km de marge appliqués à la lecture. */
const TOLERANCE_KM = 0.1;
/** Les îles plus petites que cela (diagonale) ne portent aucun site de montagne. */
const SMALLEST_RING_KM = 8;
/** Ouest, sud, est, nord : écarte l'outre-mer. */
const EUROPE = [-6, 35, 19, 52];

const country = (code) => (p) => p.adm0_a3 === code;
const named = (code, name) => (p) => p.adm0_a3 === code && p.name === name;
const region = (code, value) => (p) => p.adm0_a3 === code && p.region === value;
const SPAIN = ["Foral de Navarra", "Aragón", "Cataluña"];

/** Les clés sont celles de `ZONES` dans le registre des sites. */
const ZONES = {
  france: country("FRA"),
  suisse: country("CHE"),
  italie: country("ITA"),
  autriche: country("AUT"),
  andorre: country("AND"),
  espagne: (p) => p.adm0_a3 === "ESP" && SPAIN.includes(p.region),
  navarre: region("ESP", "Foral de Navarra"),
  aragon: region("ESP", "Aragón"),
  catalogne: region("ESP", "Cataluña"),
  savoie: named("FRA", "Savoie"),
  "haute-savoie": named("FRA", "Haute-Savoie"),
  isere: named("FRA", "Isère"),
  "hautes-alpes": named("FRA", "Hautes-Alpes"),
  "alpes-hp": named("FRA", "Alpes-de-Haute-Provence"),
  "alpes-maritimes": named("FRA", "Alpes-Maritimes"),
  "pyrenees-atlantiques": named("FRA", "Pyrénées-Atlantiques"),
  "hautes-pyrenees": named("FRA", "Hautes-Pyrénées"),
  "haute-garonne": named("FRA", "Haute-Garonne"),
  ariege: named("FRA", "Ariège"),
  "pyrenees-orientales": named("FRA", "Pyrénées-Orientales"),
  "region-sud": region("FRA", "Provence-Alpes-Côte-d'Azur"),
  occitanie: region("FRA", "Occitanie"),
  "val-aoste": region("ITA", "Valle d'Aosta"),
  piemont: region("ITA", "Piemonte"),
  lombardie: region("ITA", "Lombardia"),
  venetie: region("ITA", "Veneto"),
  "sud-tyrol": named("ITA", "Bozen"),
  trentin: named("ITA", "Trento"),
  tyrol: named("AUT", "Tirol"),
  vorarlberg: named("AUT", "Vorarlberg"),
  salzbourg: named("AUT", "Salzburg"),
  "haute-autriche": named("AUT", "Oberösterreich"),
  styrie: named("AUT", "Steiermark"),
  "basse-autriche": named("AUT", "Niederösterreich"),
  carinthie: named("AUT", "Kärnten"),
};

const [west, south, east, north] = EUROPE;
const inEurope = (ring) => ring.some(([x, y]) => x >= west && x <= east && y >= south && y <= north);
const km = ([ax, ay], [bx, by]) => Math.hypot((ax - bx) * 111.2 * Math.cos((ay / ROUND) * (Math.PI / 180)), (ay - by) * 111.2) / ROUND;

function distanceToLine(point, from, to) {
  const scale = Math.cos((point[1] / ROUND) * (Math.PI / 180));
  const dx = (to[0] - from[0]) * scale;
  const dy = to[1] - from[1];
  const px = (point[0] - from[0]) * scale;
  const py = point[1] - from[1];
  const t = dx || dy ? Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy))) : 0;
  return (Math.hypot(px - t * dx, py - t * dy) * 111.2) / ROUND;
}

/** Douglas-Peucker ; les extrémités restent, pour que les arcs se raccordent. */
function simplify(line) {
  if (line.length < 3) return line;
  let far = 0;
  let distance = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const d = distanceToLine(line[i], line[0], line.at(-1));
    if (d > distance) [far, distance] = [i, d];
  }
  if (distance <= TOLERANCE_KM) return [line[0], line.at(-1)];
  return [...simplify(line.slice(0, far + 1)).slice(0, -1), ...simplify(line.slice(far))];
}

const file = process.argv[2];
let geojson;
if (file) geojson = JSON.parse(await readFile(file, "utf8"));
else {
  const response = await fetch(URL_GEOJSON);
  if (!response.ok) throw new Error(`${response.status}`);
  geojson = await response.json();
}

/** Segment (deux sommets) → zones dont il est le bord : partagé par deux unités d'une zone, il lui est intérieur. */
const edges = new Map();
const points = new Map();
const found = new Set();
for (const { properties, geometry } of geojson.features) {
  const zones = Object.keys(ZONES).filter((id) => ZONES[id](properties));
  if (!zones.length) continue;
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  for (const polygon of polygons) {
    if (!inEurope(polygon[0])) continue;
    for (const coordinates of polygon) {
      const ring = [];
      for (const [x, y] of coordinates) {
        const point = [Math.round(x * ROUND), Math.round(y * ROUND)];
        const key = point.join();
        if (ring.at(-1) === key) continue;
        ring.push(key);
        points.set(key, point);
      }
      for (let i = 1; i < ring.length; i++) {
        const edge = [ring[i - 1], ring[i]].sort().join(";");
        const owners = edges.get(edge) ?? new Set();
        for (const zone of zones) {
          found.add(zone);
          if (!owners.delete(zone)) owners.add(zone);
        }
        edges.set(edge, owners);
      }
    }
  }
}
const missing = Object.keys(ZONES).filter((id) => !found.has(id));
if (missing.length) throw new Error(`zones introuvables : ${missing.join(", ")}`);

/** Chaînes de segments de mêmes zones, coupées à chaque carrefour. */
const links = new Map();
const signature = new Map();
for (const [edge, owners] of edges) {
  if (!owners.size) continue;
  signature.set(edge, [...owners].sort().join());
  for (const [a, b] of [edge.split(";"), edge.split(";").reverse()]) links.set(a, [...(links.get(a) ?? []), b]);
}
const edgeId = (a, b) => [a, b].sort().join(";");
const through = (node) => {
  const next = links.get(node);
  return next.length === 2 && signature.get(edgeId(node, next[0])) === signature.get(edgeId(node, next[1]));
};
const used = new Set();
const chains = [];
function walk(start, first) {
  const nodes = [start, first];
  used.add(edgeId(start, first));
  while (through(nodes.at(-1))) {
    const here = nodes.at(-1);
    const next = links.get(here).find((node) => !used.has(edgeId(here, node)));
    if (!next) break;
    used.add(edgeId(here, next));
    nodes.push(next);
  }
  chains.push({ zones: signature.get(edgeId(start, first)).split(","), line: nodes.map((key) => points.get(key)) });
}
for (const [node, next] of links) if (!through(node)) for (const to of next) if (!used.has(edgeId(node, to))) walk(node, to);
for (const [node, next] of links) for (const to of next) if (!used.has(edgeId(node, to))) walk(node, to);

const arcs = [];
const zones = Object.fromEntries(Object.keys(ZONES).map((id) => [id, []]));
for (const { zones: owners, line } of chains) {
  const closed = line[0].join() === line.at(-1).join();
  if (closed && Math.max(...line.map((point) => km(line[0], point))) < SMALLEST_RING_KM) continue;
  const half = Math.floor(line.length / 2);
  const kept = closed ? [...simplify(line.slice(0, half + 1)).slice(0, -1), ...simplify(line.slice(half))] : simplify(line);
  // Le premier sommet en absolu, les suivants en écarts : le fichier pèse moitié moins.
  arcs.push(kept.flatMap(([x, y], i) => (i ? [x - kept[i - 1][0], y - kept[i - 1][1]] : [x, y])));
  for (const zone of owners) zones[zone].push(arcs.length - 1);
}

const written = `${JSON.stringify({
  source: `Natural Earth 1:10m, ne_10m_admin_1_states_provinces ${VERSION}, ${URL_GEOJSON}`,
  licence: "Domaine public",
  copiedAt: new Date().toISOString().slice(0, 10),
  arcs,
  zones,
})}\n`;
await writeFile(new URL("../src/features/preparation-sorties/donnees/limites-administratives.json", import.meta.url), written);
console.log(`limites-administratives.json : ${arcs.length} arcs, ${(written.length / 1024).toFixed(1)} Ko, ${(gzipSync(written, { level: 9 }).length / 1024).toFixed(1)} Ko gzip`);
