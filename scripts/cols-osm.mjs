// Prépare les restrictions saisonnières des cols et des routes (OpenStreetMap, ODbL) pour les Alpes hors de France,
// les Pyrénées espagnoles et l'Andorre, puis écrit `public/data/cols/cols-osm.json`.
// Une requête à la fois, au moins 5 s d'écart, chaque carreau repris deux fois au plus : s'il en manque un, rien n'est écrit.
// Usage : node scripts/cols-osm.mjs [--cache=dossier]   (le dossier garde les réponses, pour ne pas les redemander)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { gzipSync } from "node:zlib";
import "./lib/ts-loader.mjs";

const { buildCols, TILES, tileQuery } = await import("@/features/routes-et-cols/logique/cols-build");
const boundaries = JSON.parse(readFileSync(new URL("../src/features/preparation-sorties/donnees/limites-administratives.json", import.meta.url), "utf8"));

/** Une instance à la fois ; la seconde ne sert qu'aux reprises. `overpass-api.de` est écartée : usage par une application déconseillé. */
const INSTANCES = ["https://ovp.dresel.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
const PAUSE_MS = 10_000;
const TIMEOUT_MS = 600_000;
const MAX_REQUESTS = 60;
const MAX_BYTES = 300 * 1024;
const OUTPUT = new URL("../public/data/cols/cols-osm.json", import.meta.url);

const cache = process.argv.find((arg) => arg.startsWith("--cache="))?.slice("--cache=".length);
if (cache) mkdirSync(cache, { recursive: true });
let requests = 0;

/** `null` : réponse refusée, coupée ou illisible. */
async function ask(instance, query) {
  if (requests >= MAX_REQUESTS) throw new Error(`${MAX_REQUESTS} requêtes atteintes : rien n'est écrit.`);
  if (requests) await sleep(PAUSE_MS);
  requests += 1;
  try {
    const response = await fetch(instance, {
      method: "POST",
      headers: { "user-agent": "cols-osm-script", accept: "*/*" },
      body: new URLSearchParams({ data: query }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const json = response.ok ? await response.json() : null;
    if (json && !json.remark && json.osm3s?.timestamp_osm_base && Array.isArray(json.elements)) return json;
    console.warn(`  refusé : HTTP ${response.status} ${json?.remark ?? ""}`);
  } catch (error) {
    console.warn(`  échec : ${error.name}`);
  }
  return null;
}

async function tile(index) {
  const box = TILES[index];
  const file = cache && path.join(cache, `${box.join("_")}.json`);
  if (file && existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  for (let attempt = 0; attempt < 3; attempt += 1) {
    console.log(`carreau ${index + 1}/${TILES.length} [${box.join(", ")}], essai ${attempt + 1}`);
    const json = await ask(INSTANCES[attempt % INSTANCES.length], tileQuery(box));
    if (json) {
      console.log(`  ${json.elements.length} éléments, base ${json.osm3s.timestamp_osm_base}`);
      if (file) writeFileSync(file, JSON.stringify(json));
      return json;
    }
  }
  return null;
}

const responses = [];
for (let index = 0; index < TILES.length; index += 1) {
  const json = await tile(index);
  if (!json) throw new Error(`Carreau ${index + 1} manquant après trois essais (${requests} requêtes) : rien n'est écrit.`);
  responses.push(json);
}

const built = buildCols(responses, boundaries, new Date().toISOString().slice(0, 10));
if (!built) throw new Error("Réponses illisibles : rien n'est écrit.");
const written = `${JSON.stringify({
  source: "OpenStreetMap, lu par Overpass",
  licence: "ODbL 1.0, © les contributeurs d'OpenStreetMap, https://www.openstreetmap.org/copyright",
  ...built,
})}\n`;
const bytes = Buffer.byteLength(written);
if (bytes >= MAX_BYTES) throw new Error(`Fichier de ${(bytes / 1024).toFixed(0)} Ko, au-dessus de 300 Ko : rien n'est écrit.`);
mkdirSync(new URL(".", OUTPUT), { recursive: true });
writeFileSync(OUTPUT, written);
console.log(`cols-osm.json : ${built.entries.length} entrées, ${(bytes / 1024).toFixed(1)} Ko, ${(gzipSync(written).length / 1024).toFixed(1)} Ko gzip, ${requests} requêtes`);
