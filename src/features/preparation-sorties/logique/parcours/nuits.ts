/** Les nuits et le départ de chaque jour, changés depuis le parcours. */
import { departure } from "@/features/preparation-sorties/logique/sortie/departs";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { setStart, toggleNight } from "@/features/preparation-sorties/logique/sortie/stages";
import { removePoint } from "./decisions";
import { uncheckStep, withContent } from "./draft";

/**
 * Nuits et départs n'entrent ni dans l'empreinte de la coche ni dans celle de la décision finale : les ajouter ferait
 * tomber celles des sorties déjà enregistrées. Seul un geste les redemande.
 */
function toReview(outing: SavedOuting): SavedOuting {
  const next = uncheckStep(outing, "repli");
  const { decision } = next.prep!;
  return decision ? { ...next, prep: { ...next.prep!, decision: { ...decision, seen: "" } } } : next;
}

export function withNight(outing: SavedOuting, id: string): SavedOuting {
  const nights = toggleNight(outing.nights, id, parseDays(outing.details.days) ?? 1);
  return nights === outing.nights ? outing : toReview({ ...outing, nights });
}

/** Le jour 1 a deux champs : celui du parcours et celui des jours. Les écrire les met d'accord. */
export function withDeparture(outing: SavedOuting, value: string): SavedOuting {
  if (value === departure(outing) && value === outing.timing.start) return outing;
  const several = (parseDays(outing.details.days) ?? 1) > 1;
  const [first, ...rest] = outing.dayStarts;
  const written = withContent(several || first ? { ...outing, dayStarts: [value, ...rest] } : outing, "organisation", { timing: { start: value } });
  // Ancienne sortie aux deux heures différentes : l'heure affichée peut changer sans que l'empreinte bouge.
  const next = value === departure(outing) ? written : uncheckStep(written, "organisation");
  return several ? toReview(next) : next;
}

export function withDayStart(outing: SavedOuting, dayIndex: number, value: string): SavedOuting {
  if (dayIndex === 0) return withDeparture(outing, value);
  const dayStarts = setStart(outing.dayStarts, dayIndex, value);
  return dayStarts === outing.dayStarts ? outing : toReview({ ...outing, dayStarts });
}

/** La nuit part avec son point. */
export function withoutPoint(outing: SavedOuting, pointId: string): SavedOuting {
  const next = withContent(removePoint(outing, pointId), "repli", {});
  return outing.nights.includes(pointId) ? toReview(next) : next;
}
