import { parseGpx } from "../gpx/parse";
import { buildSheet, type SheetInput } from "./sheet";
import type { SavedOuting } from "./saved";

export type SheetFromSaved = { status: "ok"; html: string } | { status: "unreadable" };

/**
 * Rejoue la fiche d'une sortie gardée sur l'appareil, sans réseau : tout vient d'IndexedDB (`outing-store.ts`),
 * rien n'est demandé à un fournisseur. `glaciers` reste `null` : « Ce qui a changé » n'a jamais été calculé
 * hors ligne, il le dit déjà lui-même (voir `buildSheet`).
 */
export function sheetFromSaved(outing: SavedOuting, { includeNames }: { includeNames: boolean }): SheetFromSaved {
  try {
    const gpx = parseGpx(outing.main.text);
    const variant = outing.variant ? { gpx: parseGpx(outing.variant.text), rating: outing.variant.rating, prep: outing.variant.prep } : null;
    const input: SheetInput = {
      title: outing.title,
      demo: outing.main.demo,
      // Jour où la sortie a été gardée sur l'appareil : seule date sûre sans réseau.
      madeOn: outing.savedAt.slice(0, 10),
      gpx,
      checkpoints: outing.checkpoints,
      timing: outing.timing,
      planB: outing.planB,
      rating: outing.rating,
      details: outing.details,
      variant,
      includeNames,
      checklist: outing.checklist,
      pack: outing.pack,
      huts: outing.huts,
      nights: outing.nights,
      dayStarts: outing.dayStarts,
      glaciers: null,
    };
    return { status: "ok", html: buildSheet(input) };
  } catch {
    return { status: "unreadable" };
  }
}
