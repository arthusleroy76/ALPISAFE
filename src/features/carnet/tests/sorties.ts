/** Sorties fictives pour les tests du carnet. */
import { newDraft } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

export const PLACE: PrepPlace = { kind: "massif", name: "Vanoise", where: "France", lat: 45.38, lng: 6.83, zoom: 10.8, source: "alpisafe", url: null };

export function sortie(id: string, patch: Partial<SavedOuting> & { date?: string; days?: string } = {}): SavedOuting {
  const { date = "", days = "", ...rest } = patch;
  const base = newDraft(PLACE, new Date("2027-01-01T10:00:00Z"), id);
  return { ...base, title: id, details: { ...base.details, date, days }, ...rest };
}
