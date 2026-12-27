/** Ce que la personne dit d'une sortie depuis son carnet. Rien n'est déduit, et aucune note n'est effacée. */
import { openInPrep, resume, withOutcome } from "@/features/preparation-sorties/logique/parcours/draft";
import { NOTE_MAX } from "@/features/preparation-sorties/logique/parcours/prep";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { datesOf } from "./classement";

export { resume };

/** Le jour à retenir sans le demander : la date de la sortie, si elle n'est pas à venir. Sinon vide. */
export function dayFor(outing: SavedOuting, today: string): string {
  const { first } = datesOf(outing);
  return outing.details.date && first && first <= today ? first : "";
}

export const markDone = (outing: SavedOuting, on: string): SavedOuting => ({ ...outing, status: "faite", done: { on, note: outing.done?.note ?? "" } });

export const withDoneNote = (outing: SavedOuting, note: string): SavedOuting =>
  outing.done ? { ...outing, done: { ...outing.done, note: note.slice(0, NOTE_MAX) } } : outing;

/** Comme « Reporter sans date » dans la préparation. */
export const postpone = (outing: SavedOuting): SavedOuting => withOutcome(openInPrep(outing), "no-date");

export const cancel = (outing: SavedOuting): SavedOuting => ({ ...outing, status: "annulee" });
