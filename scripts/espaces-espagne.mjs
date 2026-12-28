/**
 * Fabrique `public/zones/pyrenees-espagne.json`. Deux fichiers à télécharger à la main dans un dossier hors du dépôt :
 * - MITECO, « Espacios Naturales Protegidos » (`Enp2025_geojson.zip`, 66 Mo, CC BY 4.0, Crawl-delay de 10 s),
 *   dont on extrait `Enp2025_p.json` ;
 * - IDENA, réserves naturelles de Navarre (CC BY 4.0) : GetFeature de `IDENA:BIODIV_Pol_ReservasNat` en EPSG:4326.
 * Licences et dates de lecture : `docs/sources-et-licences.md`.
 *
 *   node scripts/espaces-espagne.mjs <Enp2025_p.json> <reserves-navarre.json>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildFile } from "./lib/espaces-espagne.mjs";

const [enp, navarre] = process.argv.slice(2);
if (!enp || !navarre) {
  console.error("Usage : node scripts/espaces-espagne.mjs <Enp2025_p.json> <reserves-navarre.json>");
  process.exit(1);
}
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const source = read(enp);
if (source.crs?.properties?.name !== "EPSG:25830") throw new Error("Système de coordonnées inattendu : EPSG:25830 attendu.");

const file = buildFile({
  features: source.features, reserves: read(navarre).features, dataDate: "décembre 2025", prepared: new Date().toISOString().slice(0, 10),
});
const out = new URL("../public/zones/", import.meta.url);
mkdirSync(out, { recursive: true });
const json = JSON.stringify(file);
writeFileSync(new URL("pyrenees-espagne.json", out), json);
console.log(`${file.zones.length} espaces, ${file.zones.filter((zone) => zone.declared).length} avec texte de déclaration, ${Math.round(json.length / 1024)} Ko`);
