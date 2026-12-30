/** Changer les altitudes d'une trace jointe. À part de `draft.ts` : la page des sorties n'en charge pas le code. */
import { areaKey } from "@/features/preparation-sorties/logique/secours/area";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { dropReliefBlock } from "@/shared/gpx/relief-block";
import { anchor, sweep } from "./draft";
import { restamp } from "./restamp";

/** Les zones des numéros de secours ne dépendent que des positions : elles suivent la trace. */
function moveArea(before: SavedOuting, after: SavedOuting): SavedOuting {
  const rescue = after.prep?.rescue;
  // Une clé d'un ancien calcul (sans « 2| ») garde sa forme : les zones seront calculées de nouveau.
  const stale = areaKey(before).slice(2) === rescue?.area?.key;
  if (!rescue?.area || (!stale && rescue.area.key !== areaKey(before))) return after;
  const key = stale ? areaKey(after).slice(2) : areaKey(after);
  return { ...after, prep: { ...after.prep!, rescue: { ...rescue, area: { ...rescue.area, key } } } };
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
  return sweep(moveArea(before, restamp(before, text)));
}
