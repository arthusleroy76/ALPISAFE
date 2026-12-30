/** Deux dates d'une préparation : son dernier changement de contenu, et son enregistrement par la personne. */
import { openInPrep } from "@/features/preparation-sorties/logique/parcours/draft";
import { sameContent } from "./merge";
import type { SavedOuting } from "./saved";

export const modifiedAt = (outing: SavedOuting) => outing.editedAt ?? outing.savedAt;

/** Ce que la personne a préparé, sans ce que l'ouverture et le passage d'une étape à l'autre écrivent. */
function work(outing: SavedOuting): SavedOuting {
  const { prep, ...rest } = openInPrep(outing);
  return { ...rest, recordedAt: undefined, prep: prep && { ...prep, step: "lieu", visited: [], later: [] } };
}

/** La version à écrire. `stored` : celle de l'appareil, `null` s'il n'en a pas ; `mine` : celle que l'écran envoie. */
export function stampEdit(stored: SavedOuting | null, mine: SavedOuting, written: SavedOuting): SavedOuting {
  if (!stored) return { ...written, editedAt: modifiedAt(mine) };
  // Un écran qui n'a pas la marque ne la retire pas.
  const recordedAt = written.recordedAt ?? stored.recordedAt;
  const next = { ...written, ...(recordedAt && { recordedAt }) };
  if (sameContent(work(stored), work(next))) return { ...next, editedAt: modifiedAt(stored) };
  // La saisie partie avec l'enregistrement en fait partie.
  return { ...next, editedAt: recordedAt !== stored.recordedAt ? recordedAt : written.savedAt };
}

export type Recording = "jamais" | "a-jour" | "modifiee";

export function recording(outing: SavedOuting): Recording {
  if (!outing.recordedAt) return "jamais";
  return modifiedAt(outing) > outing.recordedAt ? "modifiee" : "a-jour";
}
