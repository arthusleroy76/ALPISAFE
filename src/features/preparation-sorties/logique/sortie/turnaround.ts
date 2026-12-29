import { roundToStep } from "./schedule";

/** Plan B noté par la personne : un point de demi-tour, une heure limite et ce qu'elle fera. */
export type PlanB = { checkpoint: string; limit: string; note: string };
export const EMPTY_PLAN_B: PlanB = { checkpoint: "", limit: "", note: "" };
export const PLAN_B_NOTE_MAX = 600;

const minutesOfDay = (clock: string) => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(clock);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

/**
 * Compare le passage estimé à l'heure limite. Il n'existe que des alertes : quand l'estimation tombe avant
 * la limite, rien n'est annoncé, pour ne jamais donner de feu vert.
 */
export function checkTurnaround(limit: string, start: string, minutes: number | null): { status: "late" | "before-start" | "nothing" } {
  const end = minutesOfDay(limit);
  const begin = minutesOfDay(start);
  if (end === null || begin === null || minutes === null) return { status: "nothing" };
  const available = (end - begin + 1440) % 1440;
  // Au-delà de dix-huit heures d'écart, c'est une limite posée avant le départ. En deçà, une longue journée (départ à 2 h,
  // limite à 15 h) garde son alerte de dépassement.
  if (available > 1080) return { status: "before-start" };
  return { status: roundToStep(begin + minutes) - begin >= available ? "late" : "nothing" };
}
