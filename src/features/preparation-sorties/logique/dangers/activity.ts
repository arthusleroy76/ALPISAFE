/** L'activité de la sortie au choix du lieu : celle que la source donne, et ce qu'un changement retire. */
import { C2C_ACTIVITIES } from "@/features/itineraires/logique/c2c";
import { ACTIVITIES, scaleOf, withActivity, type ActivityId } from "@/features/preparation-sorties/logique/sortie/rating";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { findScale } from "@/features/preparation-sorties/logique/sortie/scales";

export function activityOfRoute(sourceActivities: readonly string[]): ActivityId | "" {
  const found = ACTIVITIES.filter(({ id }) => C2C_ACTIVITIES[id].some((known) => sourceActivities.includes(known)));
  return found.length === 1 ? found[0].id : "";
}

/** Les référentiels qui ne valent pas pour l'activité choisie : ils sont retirés, la cotation écrite reste. */
export function droppedScales({ rating, variant }: SavedOuting, activity: ActivityId | ""): { label: string; grade: string }[] {
  return [rating, variant?.rating].flatMap((found) => {
    const scale = found?.scale && !scaleOf(activity, found.scale) ? findScale(found.scale) : null;
    return scale ? [{ label: scale.label, grade: found!.grade.trim() }] : [];
  });
}

/**
 * L'activité suit l'itinéraire gardé, tant qu'elle n'a pas été choisie par la personne.
 * `changed` à `null` : rien n'a bougé ; `""` : l'activité reprise de l'ancien itinéraire est retirée.
 */
export function fromRoute(outing: SavedOuting, activities: readonly string[]) {
  const current = outing.rating.activity;
  const found = activityOfRoute(activities);
  const same = { outing, changed: null as ActivityId | "" | null, dropped: [] as ReturnType<typeof droppedScales> };
  if (!outing.prep || found === current || (current && outing.prep.activityFromRoute !== current)) return same;
  // Plusieurs activités, dont la sienne : elle vaut encore.
  if (!found && current && C2C_ACTIVITIES[current].some((known) => activities.includes(known))) return same;
  const prep = { ...outing.prep };
  delete prep.activityFromRoute;
  const next: SavedOuting = { ...outing, rating: withActivity(outing.rating, found), prep: { ...prep, ...(found && { activityFromRoute: found }) } };
  return { outing: next, changed: found, dropped: droppedScales(outing, found) };
}
