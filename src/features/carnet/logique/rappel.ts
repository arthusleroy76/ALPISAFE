/**
 * Ce que la personne a retenu d'une sortie faite, rappelé quand elle repart de celle-ci ou prépare la même trace. Lu
 * sur l'appareil à chaque fois : rien n'est recopié dans la nouvelle sortie, donc rien ne part avec elle.
 */
import { doneDay } from "@/features/carnet/logique/classement";
import { trackKey } from "@/features/preparation-sorties/logique/parcours/terrain";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { dropReliefBlock } from "@/shared/gpx/relief-block";

export type Recall = { id: string; title: string; on: string; text: string };

const RECALLED_MAX = 3;
/** La même trace, quelles que soient les altitudes choisies. */
const positionsKey = (text: string) => trackKey(dropReliefBlock(text));

export function recall(outing: SavedOuting, all: SavedOuting[]): Recall[] {
  if (outing.status === "faite") return [];
  const track = outing.main && positionsKey(outing.main.text);
  return all
    .flatMap((other) => {
      if (other.id === outing.id || other.status !== "faite") return [];
      const text = other.done?.report?.remember?.trim() || other.done?.note.trim();
      if (!text || (other.id !== outing.from && !(track && other.main && positionsKey(other.main.text) === track))) return [];
      return [{ id: other.id, title: other.title, on: doneDay(other), text }];
    })
    .sort((a, b) => b.on.localeCompare(a.on))
    .slice(0, RECALLED_MAX);
}
