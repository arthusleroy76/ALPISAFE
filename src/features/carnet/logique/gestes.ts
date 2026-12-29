/** Ce que la personne dit d'une sortie depuis son carnet. Rien n'est déduit, et aucune note n'est effacée. */
import { openInPrep, resume, withOutcome } from "@/features/preparation-sorties/logique/parcours/draft";
import { NOTE_MAX } from "@/features/preparation-sorties/logique/parcours/prep";
import { readReport, type Report } from "@/features/preparation-sorties/logique/sortie/report";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { datesOf } from "./classement";

export { resume };

/** Le jour à retenir sans le demander : la date de la sortie, si elle n'est pas à venir. Sinon vide. */
export function dayFor(outing: SavedOuting, today: string): string {
  const { first } = datesOf(outing);
  return outing.details.date && first && first <= today ? first : "";
}

export const markDone = (outing: SavedOuting, on: string): SavedOuting => ({ ...outing, status: "faite", done: { ...outing.done, on, note: outing.done?.note ?? "" } });

export const withDoneNote = (outing: SavedOuting, note: string): SavedOuting =>
  outing.done ? { ...outing, done: { ...outing.done, note: note.slice(0, NOTE_MAX) } } : outing;

/** Les seuls champs changés : les autres, et la note, restent tels quels. Un champ vidé disparaît. */
export function withReport(outing: SavedOuting, patch: Report): SavedOuting {
  if (!outing.done) return outing;
  const { report: before, ...done } = outing.done;
  const report = readReport(mergeReport(before ?? {}, patch));
  return { ...outing, done: { ...done, ...(report && { report }) } };
}

/** Deux saisies à la suite : la dernière l'emporte champ par champ, et heure par heure. */
export const mergeReport = (before: Report, patch: Report): Report => ({ ...before, ...patch, times: { ...before.times, ...patch.times } });

/** Comme « Reporter sans date » dans la préparation. */
export const postpone = (outing: SavedOuting): SavedOuting => withOutcome(openInPrep(outing), "no-date");

export const cancel = (outing: SavedOuting): SavedOuting => ({ ...outing, status: "annulee" });
