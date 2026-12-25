// Cuit la trace illustrative de l'accueil (moindre coût sur le relief déjà cuit). Aucun réseau.
// Usage : node scripts/make-trace.mjs (l'avertissement MODULE_TYPELESS_PACKAGE_JSON de Node est sans effet)
import { readFile, writeFile } from "node:fs/promises";
import { decodeRelief } from "../src/features/accueil/logique/relief.ts";
import { findTrail, TRAIL_WAYPOINTS } from "../src/features/accueil/logique/trail.ts";

const design = new URL("../src/features/accueil/logique/", import.meta.url);
const relief = decodeRelief(JSON.parse(await readFile(new URL("relief-ecrins.json", design), "utf8")));
const cells = findTrail(relief, TRAIL_WAYPOINTS).map(([u, v]) => Math.round(v * (relief.rows - 1)) * relief.cols + Math.round(u * (relief.cols - 1)));
await writeFile(new URL("trace-ecrins.json", design), `${JSON.stringify({ cols: relief.cols, rows: relief.rows, cells })}\n`);
console.log(`trace cuite : ${cells.length} cases`);
