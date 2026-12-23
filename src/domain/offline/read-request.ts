/** Ce que la page de repli doit relire, d'après l'adresse que la personne demandait quand le réseau a manqué. */
import { PREP_STEPS, type PrepStepId } from "../prepare/prep";
import { momentText } from "../prepare/states";

export type AskedPreparation = { id: string; step: PrepStepId | null };

export function askedPreparation(pathname: string, search: string): AskedPreparation | null {
  const id = new URLSearchParams(search).get("sortie");
  const [, path, segment] = /^\/fr\/(preparer|hors-ligne)(?:\/([^/]*))?$/.exec(pathname) ?? [];
  if (!id || !path) return null;
  if (path === "hors-ligne") return { id, step: null };
  return { id, step: segment ? PREP_STEPS.find((item) => item.id === segment)?.id ?? null : "lieu" };
}

/** « le 23 décembre à 14 h 05 », ou `null` quand le stockage a gardé une date illisible. */
export function keptAt(savedAt: string): string | null {
  const at = Date.parse(savedAt);
  return Number.isNaN(at) ? null : momentText(at);
}
