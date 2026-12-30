/** Une nouvelle préparation à partir d'une sortie : l'itinéraire reste, ce qui ne valait que pour ce jour-là part. */
import { EMPTY_PREP, type Prep } from "@/features/preparation-sorties/logique/parcours/prep";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

function blankPrep({ place, access, night, triggers }: Prep): Prep {
  return { ...EMPTY_PREP, place, access, triggers, night: { ...EMPTY_PREP.night, planned: night.planned, hut: night.hut, ...(night.hutId && { hutId: night.hutId }) } };
}

export function startAgain(outing: SavedOuting, id: string, now: Date): SavedOuting {
  const { details, checklist, prep } = outing;
  // Un brouillon neuf : ni la date de modification ni l'enregistrement de l'autre.
  const kept = { ...outing };
  delete kept.editedAt;
  delete kept.recordedAt;
  return {
    ...kept,
    id,
    ...(outing.done && { from: outing.id }),
    savedAt: now.toISOString(),
    status: "preparation",
    done: null,
    details: { ...details, date: "", participants: [], checks: {} },
    checklist: checklist.map(({ label }) => ({ label, done: false })),
    prep: prep && blankPrep(prep),
  };
}
