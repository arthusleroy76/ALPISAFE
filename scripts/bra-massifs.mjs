// Télécharge les contours des massifs du bulletin d'avalanche (Météo-France, Licence Ouverte 2.0),
// les arrondit à 4 décimales sans les simplifier (les voisins partagent leurs sommets : ni trou ni recouvrement),
// puis les écrit dans `src/features/meteo-avalanches/avalanches/donnees/bra-massifs.json`.
// Usage : node scripts/bra-massifs.mjs (réseau requis ; à relancer si la liste des massifs change)
import { writeFile } from "node:fs/promises";

const URL_GEOJSON = "https://static.data.gouv.fr/resources/archive-des-bulletins-avalanches/20261126-144928/liste-massifs-2026.geojson";
const PUBLISHED_ON = "2026-11-26";
const ROUND = 1e4;

const round = (value) => Math.round(value * ROUND) / ROUND;
const same = (a, b) => !!a && !!b && a[0] === b[0] && a[1] === b[1];

/** L'arrondi replie les lamelles étroites en allers-retours sans surface : ils sont retirés. */
function ring(coordinates) {
  const kept = [];
  for (const [x, y] of coordinates) {
    const point = [round(x), round(y)];
    if (same(point, kept.at(-1))) continue;
    if (same(point, kept.at(-2))) kept.pop();
    else kept.push(point);
  }
  return kept;
}

const response = await fetch(URL_GEOJSON);
if (!response.ok) throw new Error(`${response.status}`);
const { features } = await response.json();
const massifs = features.map(({ properties, geometry }) => {
  if (geometry.type !== "MultiPolygon") throw new Error(`massif ${properties.code} : ${geometry.type} inattendu`);
  return { id: properties.code, polygons: geometry.coordinates.map((rings) => rings.map(ring)) };
}).sort((a, b) => a.id - b.id);

const content = {
  source: `Météo-France, liste des massifs du bulletin d'avalanche, ${URL_GEOJSON}`,
  licence: "Licence Ouverte 2.0",
  publishedOn: PUBLISHED_ON,
  copiedAt: new Date().toISOString().slice(0, 10),
  massifs,
};
const written = `${JSON.stringify(content)}\n`;
await writeFile(new URL("../src/features/meteo-avalanches/avalanches/donnees/bra-massifs.json", import.meta.url), written);
console.log(`bra-massifs.json : ${massifs.length} massifs, ${(written.length / 1024).toFixed(1)} Ko`);
