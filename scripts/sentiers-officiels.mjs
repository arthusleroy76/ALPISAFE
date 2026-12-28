// Prépare public/data/sentiers-officiels/navarre-gr11.json depuis le WFS IDENA (CC BY 4.0), lancé à la main.
// Fichier préparé parce que le service a mis près d'une minute à répondre le 28/12/2026.
// Usage : node scripts/sentiers-officiels.mjs [fichier.json déjà téléchargé]
import { readFile, writeFile } from "node:fs/promises";

const URL_GR11 = "https://idena.navarra.es/ogc/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=IDENA:DOTACI_Lin_GR11&outputFormat=application/json&srsName=EPSG:4326";
const KEPT = ["TRAMO", "URL", "GEOM_LONG", "BEGINLIFE"];

const source = process.argv[2];
const data = JSON.parse(source ? await readFile(source, "utf8") : await (await fetch(URL_GR11)).text());
/** 5 décimales : environ 1 m. */
const round = (value) => Math.round(value * 1e5) / 1e5;
const features = data.features.map(({ properties, geometry }) => ({
  type: "Feature",
  properties: Object.fromEntries(KEPT.map((key) => [key, properties[key]])),
  geometry: { type: geometry.type, coordinates: geometry.coordinates.map((line) => line.map(([lon, lat]) => [round(lon), round(lat)])) },
}));
if (!features.length) throw new Error("Aucune étape reçue : le fichier n’est pas réécrit.");
await writeFile(new URL("../public/data/sentiers-officiels/navarre-gr11.json", import.meta.url), JSON.stringify({ type: "FeatureCollection", features }));
console.log(`${features.length} étapes écrites.`);
