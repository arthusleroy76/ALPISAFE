// Fige la liste des stations automatiques de MétéoSuisse (collection ch.meteoschweiz.ogd-smn) qui mesurent
// aujourd'hui l'air ou le vent, dans `src/features/meteo-avalanches/meteo/donnees/meteosuisse-stations.json`.
// Source: MeteoSwiss (CC BY 4.0). Usage : node scripts/meteosuisse-stations.mjs (réseau requis ; à relancer si le réseau change)
import { writeFile } from "node:fs/promises";

const BASE = "https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn";

async function table(name) {
  const response = await fetch(`${BASE}/ogd-smn_meta_${name}.csv`);
  if (!response.ok) throw new Error(`${name} : réponse ${response.status}`);
  // Les fichiers sont encodés en Windows-1252.
  const [header, ...lines] = new TextDecoder("windows-1252").decode(await response.arrayBuffer()).split(/\r?\n/).filter(Boolean);
  const columns = header.split(";");
  return lines.map((line) => Object.fromEntries(line.split(";").map((cell, index) => [columns[index], cell])));
}

const [stations, inventory] = await Promise.all([table("stations"), table("datainventory")]);
/** Stations où le paramètre est encore mesuré (pas de date de fin). */
const measuring = (parameter) =>
  new Set(inventory.filter((row) => row.parameter_shortname === parameter && !row.data_till).map((row) => row.station_abbr));
const air = measuring("tre200s0");
const wind = measuring("fu3010z0");
const snow = measuring("htoauts0");

const list = stations
  .filter((row) => air.has(row.station_abbr) || wind.has(row.station_abbr))
  .map((row) => ({
    code: row.station_abbr,
    label: row.station_name,
    lat: Number(row.station_coordinates_wgs84_lat),
    lng: Number(row.station_coordinates_wgs84_lon),
    elevation: Math.round(Number(row.station_height_masl)),
    ...(snow.has(row.station_abbr) ? { snow: true } : {}),
  }));
const broken = list.filter((s) => !/^[A-Z0-9]{3}$/.test(s.code) || !s.label || !Number.isFinite(s.lat) || !Number.isFinite(s.lng) || !(s.elevation > 0));
if (list.length < 100 || broken.length) throw new Error(`Liste inattendue : ${list.length} stations, ${broken.length} illisibles`);

const generated = new Date().toISOString().slice(0, 10);
await writeFile(
  new URL("../src/features/meteo-avalanches/meteo/donnees/meteosuisse-stations.json", import.meta.url),
  `{"source":"MeteoSwiss","generated":"${generated}","stations":[\n${list.map((s) => JSON.stringify(s)).join(",\n")}\n]}\n`,
);
console.log(`${list.length} stations, dont ${list.filter((s) => s.snow).length} avec la hauteur de neige (${generated})`);
