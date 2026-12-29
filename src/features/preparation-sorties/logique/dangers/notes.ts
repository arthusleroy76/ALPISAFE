/** La note libre par danger, champ facultatif de la préparation. Lecture défensive, sans la table : ce fichier part avec `prep.ts`. */
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

export const DANGER_NOTE_MAX = 600;
export type DangerNotes = Record<string, string>;

export function readDangerNotes(value: unknown): DangerNotes | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const kept = Object.entries(value)
    .filter((entry): entry is [string, string] => /^[a-z-]{1,30}$/.test(entry[0]) && typeof entry[1] === "string" && !!entry[1].trim())
    .slice(0, 20)
    .map(([id, note]) => [id, note.slice(0, DANGER_NOTE_MAX)]);
  return kept.length ? Object.fromEntries(kept) : undefined;
}

/** À étaler dans un `Prep` : sans note, le champ n'existe pas. */
export function dangerNotesField(value: unknown): { dangerNotes?: DangerNotes } {
  const dangerNotes = readDangerNotes(value);
  return dangerNotes ? { dangerNotes } : {};
}

export function withDangerNote(outing: SavedOuting, id: string, note: string): SavedOuting {
  if (!outing.prep) return outing;
  const { dangerNotes, ...prep } = outing.prep;
  const next = { ...dangerNotes, [id]: note.slice(0, DANGER_NOTE_MAX) };
  if (!note) delete next[id];
  return { ...outing, prep: { ...prep, ...(Object.keys(next).length > 0 && { dangerNotes: next }) } };
}
