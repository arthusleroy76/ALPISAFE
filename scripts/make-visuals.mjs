// Génère deux fichiers versionnés à partir du modèle de terrain Mapterhorn (© Mapterhorn et sources, voir
// docs/sources-et-licences.md) : les courbes de niveau de l'accueil et la trace de démonstration FICTIVE.
// Usage : node scripts/make-visuals.mjs
import { writeFile } from "node:fs/promises";
import { contours } from "d3-contour";
import sharp from "sharp";

const TILE = 512;
const URL_TILE = (z, x, y) => `https://tiles.mapterhorn.com/${z}/${x}/${y}.webp`;
const today = new Date().toISOString().slice(0, 10);
const cache = new Map();

async function tile(z, x, y) {
  const key = `${z}/${x}/${y}`;
  if (!cache.has(key)) {
    const response = await fetch(URL_TILE(z, x, y), { headers: { "User-Agent": "generic-dev-client" } });
    if (!response.ok) throw new Error(`${key}: ${response.status}`);
    const { data, info } = await sharp(Buffer.from(await response.arrayBuffer())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.width !== TILE || info.channels !== 3) throw new Error(`tuile inattendue ${info.width}x${info.channels}`);
    cache.set(key, data);
  }
  return cache.get(key);
}

const world = (lon, lat, z) => {
  const n = 2 ** z * TILE;
  return [((lon + 180) / 360) * n, ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n];
};
async function elevationAt(px, py, z) {
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  const data = await tile(z, tx, ty);
  const i = (Math.floor(py - ty * TILE) * TILE + Math.floor(px - tx * TILE)) * 3;
  return data[i] * 256 + data[i + 1] + data[i + 2] / 256 - 32768;
}

// 1. Courbes de niveau autour de la Barre des Écrins (illustration, pas une carte de navigation).
{
  const z = 12;
  const [cx, cy] = world(6.36, 44.93, z);
  const width = 960;
  const height = 600;
  const step = 4;
  const cols = width / step + 1;
  const rows = height / step + 1;
  const grid = new Array(cols * rows);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) grid[r * cols + c] = await elevationAt(cx - width / 2 + c * step, cy - height / 2 + r * step, z);
  }
  // Lissage léger (moyenne 3×3) pour des courbes lisibles à cette échelle.
  const smooth = grid.map((_, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    let sum = 0;
    let n = 0;
    for (let dr = -1; dr <= 1; dr += 1) for (let dc = -1; dc <= 1; dc += 1) {
      if (r + dr >= 0 && r + dr < rows && c + dc >= 0 && c + dc < cols) { sum += grid[(r + dr) * cols + c + dc]; n += 1; }
    }
    return sum / n;
  });
  const min = Math.ceil(Math.min(...smooth) / 120) * 120;
  const max = Math.max(...smooth);
  const thresholds = [];
  for (let ele = min; ele < max; ele += 120) thresholds.push(ele);
  const round = (v) => Math.round(v * step * 10) / 10;
  const levels = contours().size([cols, rows]).thresholds(thresholds)(smooth).map((shape) => {
    let d = "";
    for (const polygon of shape.coordinates) for (const ring of polygon) {
      // On coupe les portions qui longent le bord de l'image.
      let pen = false;
      let last = null;
      for (const [x, y] of ring) {
        const edge = x <= 0.6 || y <= 0.6 || x >= cols - 0.6 || y >= rows - 0.6;
        if (edge) { pen = false; continue; }
        const px = round(x - 0.5);
        const py = round(y - 0.5);
        if (pen && last && Math.hypot(px - last[0], py - last[1]) < 3) continue;
        d += `${pen ? "L" : "M"}${px} ${py}`;
        pen = true;
        last = [px, py];
      }
    }
    return { ele: shape.value, major: shape.value % 600 === 0, d };
  }).filter((level) => level.d.length > 0);
  const out = { width, height, interval: 120, place: "autour de la Barre des Écrins", source: "Modèle de terrain Mapterhorn", generated: today, levels };
  await writeFile("src/design/hero-contours.json", JSON.stringify(out));
  console.log("courbes:", levels.length, "niveaux,", Math.round(JSON.stringify(out).length / 1024), "Ko");
}

// 2. Boucle géométrique FICTIVE (deux arcs avec une coupure), altitudes lues dans le modèle de terrain.
{
  const z = 13;
  const [lon0, lat0] = [6.405, 45.035];
  const radius = 1200;
  const point = async (deg) => {
    const rad = (deg * Math.PI) / 180;
    const lat = lat0 + (radius * Math.cos(rad)) / 111_195;
    const lon = lon0 + (radius * Math.sin(rad)) / (111_195 * Math.cos((lat0 * Math.PI) / 180));
    const [px, py] = world(lon, lat, z);
    const ele = await elevationAt(px, py, z);
    return `      <trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><ele>${ele.toFixed(1)}</ele></trkpt>`;
  };
  const arc = async (from, to) => {
    const lines = [];
    for (let deg = from; deg <= to; deg += 2.5) lines.push(await point(deg));
    return `    <trkseg>\n${lines.join("\n")}\n    </trkseg>`;
  };
  const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<!-- DONNÉES FICTIVES : figure géométrique sans chemin. Ne pas utiliser pour une sortie.
     Altitudes lues le ${today} dans le modèle de terrain Mapterhorn (https://mapterhorn.com/attribution). -->
<gpx version="1.1" creator="AlpiSafe (démo fictive)" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>DÉMO FICTIVE : boucle géométrique (ne pas suivre)</name></metadata>
  <trk>
    <name>Boucle fictive</name>
${await arc(0, 250)}
${await arc(270, 360)}
  </trk>
</gpx>
`;
  await writeFile("public/demo/boucle-fictive.gpx", gpx);
  console.log("trace fictive:", gpx.split("<trkpt").length - 1, "points");
}
