/** Recherche d'un lieu par son nom, pour le désigner : le nom exact ne doit pas se perdre derrière ses voisins. */
import { applyFilters, NO_FILTER } from "./filters";
import type { Point } from "./points";

const flat = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Tous les lieux trouvés : nom exact, puis nom qui commence par la saisie, puis le reste dans l'ordre du catalogue. */
export function searchByName(points: Point[], query: string, today: string): Point[] {
  const wanted = flat(query);
  if (!wanted) return [];
  const rank = (point: Point) => {
    const names = [point.name ?? "", ...point.aliases].map(flat);
    if (flat(point.name ?? "") === wanted) return 0;
    return names.some((name) => name.startsWith(wanted)) ? 1 : 2;
  };
  return applyFilters(points, { ...NO_FILTER, query }, today)
    .map((point) => ({ point, rank: rank(point) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ point }) => point);
}
