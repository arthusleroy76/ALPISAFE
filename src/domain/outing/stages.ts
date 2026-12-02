import type { Checkpoint, RoadbookRow } from "./checkpoints";

/** Une journée entre deux points : cumul de la feuille de route, jamais deviné quand une donnée manque. */
export type Stage = {
  day: number;
  from: string;
  to: string;
  distanceM: number;
  ascentM: number | null;
  descentM: number | null;
  minutes: number | null;
};

const gap = (now: number | null, before: number | null) => (now === null || before === null ? null : now - before);

/** Les nuits sont des points de passage choisis ; les étapes suivent l'ordre du parcours, pas celui du choix. */
export function buildStages(rows: RoadbookRow[], nights: string[]): Stage[] {
  if (rows.length < 2) return [];
  const middle = rows.slice(1, -1).filter((row) => nights.includes(row.key));
  const bounds = [rows[0], ...middle, rows[rows.length - 1]];
  return bounds.slice(1).map((end, i) => {
    const start = bounds[i];
    return {
      day: i + 1,
      from: start.name,
      to: end.name,
      distanceM: end.distanceM - start.distanceM,
      ascentM: gap(end.ascentM, start.ascentM),
      descentM: gap(end.descentM, start.descentM),
      minutes: gap(end.minutes, start.minutes),
    };
  });
}

/** Au plus « jours moins un » nuits : au-delà, la liste ne change pas. */
export function toggleNight(nights: string[], id: string, days: number): string[] {
  if (nights.includes(id)) return nights.filter((night) => night !== id);
  return nights.length >= days - 1 ? nights : [...nights, id];
}

/** Relit des nuits venues du stockage : seuls les points de passage existants restent, une fois chacun. */
export function readNights(value: unknown, checkpoints: Checkpoint[]): string[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set(checkpoints.map((c) => c.id));
  return value.filter((id, i): id is string => typeof id === "string" && ids.has(id) && value.indexOf(id) === i);
}
