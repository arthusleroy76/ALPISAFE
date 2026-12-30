/**
 * La même trace avec un autre texte (seules ses altitudes changent) : décisions et heures comparées la suivent. À part
 * de `altitudes.ts`, et sans autre dépendance : la fusion entre deux fenêtres s'en sert, jusque sur la page hors ligne.
 */
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { trackStamp } from "./prep";

/** Gardées telles quelles dans la sortie : une valeur abîmée se déplace sans être lue. */
type Rows = Record<string, unknown>;

/**
 * Les clés `empreinte:rang` de `from` passent à `to`. Une entrée qui occupait la place d'une déplacée prend
 * l'ancienne empreinte : rien n'est écrasé, elle reste visible comme sans point.
 */
function swapped(rows: Rows, from: string, to: string): Rows {
  return Object.fromEntries(Object.entries(rows).map(([key, row]) => {
    const [stamp, index] = key.split(":");
    const next = stamp === from ? to : stamp === to && `${from}:${index}` in rows ? from : null;
    return next === null ? [key, row] : [`${next}:${index}`, row && typeof row === "object" && "track" in row ? { ...row, track: next } : row];
  }));
}

export function restamp(outing: SavedOuting, text: string): SavedOuting {
  const { main, prep, done } = outing;
  if (!main || main.text === text) return outing;
  const from = trackStamp(main.text);
  const to = trackStamp(text);
  const next: SavedOuting = { ...outing, main: { ...main, text } };
  if (prep?.decisions) next.prep = { ...prep, decisions: swapped(prep.decisions as Rows, from, to) };
  const report = done?.report;
  if (report?.times) next.done = { ...done!, report: { ...report, times: swapped(report.times, from, to) as typeof report.times } };
  return next;
}
