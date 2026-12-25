// Cuit le relief 3D de l'accueil (secteur de la Barre des Écrins) à partir du modèle de terrain Mapterhorn
// (© Mapterhorn et sources, voir docs/sources-et-licences.md). Aucune tuile n'est demandée par le visiteur.
// Usage : node scripts/make-relief.mjs (l'avertissement MODULE_TYPELESS_PACKAGE_JSON de Node est sans effet)
import { writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { encodeHeights } from "../src/features/accueil/logique/relief.ts";
import { terrariumSampler } from "./lib/terrarium.mjs";

const ZOOM = 11; // environ 27 m par pixel à cette latitude
const [west, south, east, north] = [6.19, 44.83, 6.53, 45.05];
const cols = 256;
const widthKm = (east - west) * 111.195 * Math.cos((((south + north) / 2) * Math.PI) / 180);
const depthKm = (north - south) * 111.195;
const rows = Math.round(depthKm / (widthKm / (cols - 1))) + 1;
const { world, elevationAt, downloaded } = terrariumSampler();

const [left, top] = world(west, north, ZOOM);
const [right, bottom] = world(east, south, ZOOM);
const cell = (right - left) / (cols - 1);
const heights = [];
for (let r = 0; r < rows; r += 1) {
  // Latitude régulière : chaque ligne est reprojetée.
  const [, py] = world(west, north - (r / (rows - 1)) * (north - south), ZOOM);
  for (let c = 0; c < cols; c += 1) {
    const px = left + c * cell;
    // Quatre lectures par point : évite le crénelage des arêtes sans raboter les sommets.
    let sum = 0;
    for (const dx of [-0.2, 0.2]) for (const dy of [-0.2, 0.2]) sum += await elevationAt(px + dx * cell, py + dy * cell, ZOOM);
    heights.push(sum / 4);
  }
}
if (!(bottom > top)) throw new Error("emprise invalide");

const data = {
  cols,
  rows,
  bounds: [west, south, east, north],
  ...encodeHeights(heights, cols),
  place: "secteur de la Barre des Écrins",
  source: "Modèle de terrain Mapterhorn (https://mapterhorn.com/attribution)",
  generated: new Date().toISOString().slice(0, 10),
};
const text = JSON.stringify(data);
await writeFile("src/features/accueil/logique/relief-ecrins.json", text);

const index = heights.indexOf(Math.max(...heights));
console.log(`grille ${cols}×${rows} (${Math.round(widthKm * 10) / 10} × ${Math.round(depthKm * 10) / 10} km)`);
console.log(`altitudes ${Math.round(Math.min(...heights))}–${Math.round(heights[index])} m, sommet à ${(west + ((index % cols) / (cols - 1)) * (east - west)).toFixed(4)} E ${(north - (Math.floor(index / cols) / (rows - 1)) * (north - south)).toFixed(4)} N`);
console.log(`fichier ${Math.round(text.length / 1024)} Ko, ${Math.round(gzipSync(text).length / 1024)} Ko compressé ; ${downloaded().tiles} tuiles lues (${downloaded().kilobytes} Ko)`);
