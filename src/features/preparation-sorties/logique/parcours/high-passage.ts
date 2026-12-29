/** L'heure de passage au point haut de la trace, d'après l'horaire estimé. Rien sans heure de départ ni altitude. */
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { estimate, passageRange, passageTime, roundToStep } from "@/features/preparation-sorties/logique/sortie/schedule";
import { parseGpx } from "@/shared/gpx/parse";
import { buildProfile } from "@/shared/trace/profile";

export type TopPassage = {
  when: string;
  start: string;
  days: number[];
  /** Minutes après le départ jusqu'à la borne tardive du passage, au pas de l'horaire. */
  late: number;
  /** Minutes du départ au bout de la trace. Absentes d'une durée illisible. */
  back?: number;
};
type Planned = Pick<SavedOuting, "main" | "timing" | "rating" | "details">;

/* La dernière réponse est gardée : `topStale` la demande à chaque rendu, et la trace peut peser lourd. */
let last: { key: string; text: string; answer: TopPassage | null } | null = null;

export const severalDays = (days: string) => (parseDays(days) ?? 1) !== 1;

export function highPassage(outing: Planned): TopPassage | null {
  const { main, timing, rating, details } = outing;
  // L'horaire estimé ne découpe pas une sortie de plusieurs jours : aucune heure de passage.
  if (!main || !timing.start || severalDays(details.days)) return null;
  const key = JSON.stringify([timing, rating.activity, details.days]);
  if (last?.key !== key || last.text !== main.text) last = { key, text: main.text, answer: compute(outing) };
  return last.answer;
}

/** L'indice du point le plus haut ; `null` sans altitude. */
export function highSample(samples: ReadonlyArray<{ ele: number | null }>): number | null {
  let high = -1;
  samples.forEach(({ ele }, i) => {
    if (ele !== null && (high < 0 || ele > samples[high].ele!)) high = i;
  });
  return high < 0 ? null : high;
}

function compute({ main, timing, rating, details }: Planned): TopPassage | null {
  if (!main) return null;
  try {
    const { segments } = parseGpx(main.text);
    const result = estimate(segments, timing, rating.activity);
    if (result.status !== "ok") return null;
    const high = highSample(buildProfile(segments));
    if (high === null) return null;
    const [early, late] = [result.schedule.lowMinutesAt(high), result.schedule.minutesAt(high)];
    const range = passageRange(timing.start, early, late);
    if (!range) return null;
    return {
      when: range.nextDays ? `${range.text} (${range.nextDays} j après le départ)` : range.text,
      start: timing.start.replace(":", " h "),
      days: [passageTime(timing.start, early)!.nextDays, range.nextDays],
      late: roundToStep(late),
      ...(parseDays(details.days) === 1 ? { back: roundToStep(result.schedule.totalMinutes) } : {}),
    };
  } catch {
    return null;
  }
}
