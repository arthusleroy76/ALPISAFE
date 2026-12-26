/** Lecture et remplacement du dossier du catalogue : un arrêt ne doit jamais en laisser une partie seulement. */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Structure } from "../../src/features/refuges/logique/catalogue/structure";

const CELL_FILE = /^[NS]\d{2}[EW]\d{3}\.json$/;

/** Structures du catalogue précédent. Un catalogue incomplet arrête tout : le relire ferait perdre des identifiants. */
export function readPrevious(out: string): Structure[] {
  if (!existsSync(out) && existsSync(`${out}.ancien`)) renameSync(`${out}.ancien`, out);
  if (!existsSync(out)) return [];
  const read = (file: string) => JSON.parse(readFileSync(join(out, file), "utf8"));
  const files = readdirSync(out).filter((file) => CELL_FILE.test(file));
  if (!existsSync(join(out, "index.json"))) {
    if (files.length) throw new Error(`${out} : index.json manque. Restaure le dossier (git restore) avant d'importer.`);
    return [];
  }
  const cells: Record<string, number> = read("index.json").cells;
  const missing = Object.entries(cells).filter(([cell, count]) => count && !files.includes(`${cell}.json`)).map(([cell]) => `${cell}.json`);
  if (missing.length) throw new Error(`${out} : cases annoncées par index.json mais absentes (${missing.join(", ")}). Restaure le dossier (git restore) avant d'importer.`);
  return files.flatMap((file) => read(file).structures);
}

/** Anciennes adresses écrites par l'import précédent. À lire après `readPrevious`, qui remet le dossier en place. */
export function readMoved(out: string): Record<string, string> {
  const path = join(out, "index.json");
  if (!existsSync(path)) return {};
  const { moved = {} } = JSON.parse(readFileSync(path, "utf8"));
  if (!moved || typeof moved !== "object" || Array.isArray(moved) || Object.values(moved).some((to) => typeof to !== "string")) {
    throw new Error(`${path} : « moved » illisible. Restaure le dossier (git restore) avant d'importer.`);
  }
  return moved;
}

/** Tout est écrit à côté, puis mis en place par renommage. */
export function replaceFolder(out: string, files: Record<string, string>) {
  const [next, old] = [`${out}.nouveau`, `${out}.ancien`];
  rmSync(next, { recursive: true, force: true });
  mkdirSync(next, { recursive: true });
  for (const [name, body] of Object.entries(files)) writeFileSync(join(next, name), body);
  rmSync(old, { recursive: true, force: true });
  if (existsSync(out)) renameSync(out, old);
  renameSync(next, out);
  rmSync(old, { recursive: true, force: true });
}
