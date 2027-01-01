import { parseGpx } from "@/shared/gpx/parse";
import { buildSheet, type SheetInput } from "./sheet";
import type { SavedOuting } from "./saved";

export type SheetFromSaved = { status: "ok"; html: string } | { status: "unreadable" };

/** Jour local de l'appareil pour un instant ISO (comme `today()` dans `DetailsSection.tsx`), pas le jour UTC. */
function localDateOf(iso: string): string {
  const at = new Date(iso);
  return new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/**
 * Rejoue la fiche d'une sortie gardée sur l'appareil, sans réseau : tout vient d'IndexedDB (`outing-store.ts`),
 * rien n'est demandé à un fournisseur. Sans `glacierChanges` : « Ce qui a changé » n'est pas calculé
 * hors ligne, il le dit déjà lui-même (voir `buildSheet`).
 */
export function sheetFromSaved(outing: SavedOuting, { includeNames }: { includeNames: boolean }): SheetFromSaved {
  const { main } = outing;
  if (!main) return { status: "unreadable" };
  try {
    const gpx = parseGpx(main.text);
    const variant = outing.variant ? { gpx: parseGpx(outing.variant.text), rating: outing.variant.rating, prep: outing.variant.prep } : null;
    const input: SheetInput = {
      title: outing.title,
      demo: main.demo,
      // Jour où la sortie a été gardée sur l'appareil, en heure locale (pas le jour UTC) : seule date
      // sûre sans réseau.
      madeOn: localDateOf(outing.savedAt),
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
      // La fiche ne lit ces heures que sur plusieurs jours, où le départ du parcours vaut pour le premier.
      dayStarts: [outing.dayStarts[0] || outing.timing.start, ...outing.dayStarts.slice(1)],
    };
    return { status: "ok", html: buildSheet(input) };
  } catch {
    return { status: "unreadable" };
  }
}
