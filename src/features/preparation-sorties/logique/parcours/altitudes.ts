/** Changer les altitudes d'une trace jointe. À part de `draft.ts` : la page des sorties n'en charge pas le code. */
import { moveArea } from "@/features/preparation-sorties/logique/secours/area";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { dropReliefBlock } from "@/shared/gpx/relief-block";
import { decisionId, moveDecisions } from "./decisions";
import { anchor, sweep } from "./draft";
import { trackStamp } from "./prep";

/** Les heures comparées après la sortie sont rangées par point de passage, sous l'empreinte de la trace. */
function moveTimes(outing: SavedOuting, from: string, to: string): SavedOuting {
  const report = outing.done?.report;
  if (!report?.times) return outing;
  const prefix = decisionId(from, 0).slice(0, -1);
  const times = Object.fromEntries(Object.entries(report.times).map(([key, time]) =>
    [key.startsWith(prefix) ? `${to}:${key.slice(prefix.length)}` : key, time]));
  return { ...outing, done: { ...outing.done!, report: { ...report, times } } };
}

/**
 * Le même tracé avec d'autres altitudes : `text` remplace `compared`, et tout ce qui désignait ses points ou ses
 * positions est gardé. Ce qui dépend des altitudes redemande à être relu. Trace changée entre-temps : rien.
 */
export function withAltitudes(outing: SavedOuting, compared: string, text: string): SavedOuting {
  const { main } = outing;
  if (!main || main.text === text) return outing;
  const track = dropReliefBlock(main.text);
  if (dropReliefBlock(compared) !== track || dropReliefBlock(text) !== track) return outing;
  const before = anchor(outing);
  const from = trackStamp(main.text);
  const to = trackStamp(text);
  const next = moveDecisions({ ...before, main: { ...main, text } }, from, to);
  return sweep(moveArea(before, moveTimes(next, from, to)));
}
