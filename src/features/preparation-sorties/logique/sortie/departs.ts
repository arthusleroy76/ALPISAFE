/** À part et sans calcul : l'étape Organisation et la page hors ligne n'ont besoin que de ceci. */
import { parseDays } from "./details";
import type { SavedOuting } from "./saved";

type Departing = Pick<SavedOuting, "details" | "dayStarts" | "timing">;

/** Le départ du jour 1. Sur plusieurs jours, celui noté pour le jour passe avant celui du parcours. */
export const departure = (outing: Departing) => ((parseDays(outing.details.days) ?? 1) > 1 && outing.dayStarts[0]) || outing.timing.start;

export const shownStarts = (outing: Departing) => [departure(outing), ...outing.dayStarts.slice(1)];

export const shiftDay = (day: string, offset: number) => new Date(Date.parse(`${day}T00:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);
