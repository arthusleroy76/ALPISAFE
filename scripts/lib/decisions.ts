/** Lecture des décisions prises à la main (`docs/refuges/decisions-*.json`). Une entrée douteuse arrête l'import. */
import type { Exclusion } from "@/features/refuges/logique/catalogue/build";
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

export function readExclusions(json: unknown, decisions: Decision[]): Exclusion[] {
  const file = "decisions-exclusions.json";
  const seen = new Set<string>();
  const paired = new Set(decisions.flatMap(({ garder, autre }) => [garder, autre]));
  const written = (value: unknown) => typeof value === "string" && value.trim() !== "";
  return entries(json, file).map((entry, n) => {
    const stop = (what: string) => new Error(`${file}, entrée ${n + 1} : ${what} (${JSON.stringify(entry)})`);
    if (!osmRef(entry.ref)) throw stop("référence OSM invalide");
    if (![entry.nom, entry.raison, entry.preuve].every(written)) throw stop("nom, raison ou preuve absent");
    if (seen.has(entry.ref as string)) throw stop("référence en double");
    if (paired.has(entry.ref as string)) throw stop("référence citée aussi dans decisions-doublons.json");
    seen.add(entry.ref as string);
    return entry as unknown as Exclusion;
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
    // Une fiche peut réunir deux lieux voisins, mais pas être reliée et « jamais reliée ».
    const fiche = `fiche ${entry.source} ${entry.ref}`;
    const target = entry.structure === null ? `jamais ${fiche}` : `structure ${entry.source} ${entry.structure}`;
    if (seen.has(target) || seen.has(entry.structure === null ? fiche : `jamais ${fiche}`)) throw stop("paire en double");
    seen.add(fiche).add(target);
    return entry as unknown as OfficialDecision;
  });
}
