/** Lecture des décisions prises à la main (`docs/refuges/decisions-*.json`). Une entrée douteuse arrête l'import. */
import type { Decision } from "@/features/refuges/logique/catalogue/duplicates";
import type { OfficialDecision } from "@/features/refuges/logique/catalogue/officiel";

const OSM_REF = /^(node|way|relation)\/\d+$/;
const KINDS = ["meme", "distincts", "annexe"];
const SOURCES = ["ign", "trente", "venetie", "swisstopo"];

function entries(json: unknown, file: string): Record<string, unknown>[] {
  if (!Array.isArray(json)) throw new Error(`${file} : une liste est attendue`);
  return json.map((entry) => (entry && typeof entry === "object" ? entry : {}));
}

const osmRef = (value: unknown) => typeof value === "string" && OSM_REF.test(value);

export function readDuplicateDecisions(json: unknown): Decision[] {
  const file = "decisions-doublons.json";
  const seen = new Set<string>();
  return entries(json, file).map((entry, n) => {
    const stop = (what: string) => new Error(`${file}, entrée ${n + 1} : ${what} (${JSON.stringify(entry)})`);
    if (!KINDS.includes(entry.decision as string)) throw stop("décision inconnue");
    if (!osmRef(entry.garder) || !osmRef(entry.autre) || entry.garder === entry.autre) throw stop("références OSM invalides");
    const pair = [entry.garder, entry.autre].sort().join(" ");
    if (seen.has(pair)) throw stop("paire en double");
    seen.add(pair);
    return entry as unknown as Decision;
  });
}

export function readOfficialDecisions(json: unknown): OfficialDecision[] {
  const file = "decisions-officiel.json";
  const seen = new Set<string>();
  return entries(json, file).map((entry, n) => {
    const stop = (what: string) => new Error(`${file}, entrée ${n + 1} : ${what} (${JSON.stringify(entry)})`);
    if (!SOURCES.includes(entry.source as string)) throw stop("source inconnue");
    if (typeof entry.ref !== "string" || !entry.ref) throw stop("référence de fiche absente");
    if (entry.structure !== null && !osmRef(entry.structure)) throw stop("structure invalide");
    const keys = [`fiche ${entry.source} ${entry.ref}`, ...(entry.structure ? [`structure ${entry.source} ${entry.structure}`] : [])];
    if (keys.some((key) => seen.has(key))) throw stop("paire en double");
    keys.forEach((key) => seen.add(key));
    return entry as unknown as OfficialDecision;
  });
}
