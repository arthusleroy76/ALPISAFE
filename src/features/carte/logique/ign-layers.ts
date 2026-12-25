import { isInIgnCoverage } from "./basemap";

/** En vue large, les traces se superposent en une nappe bleue illisible (vu au zoom 10 le 25/12/2026). */
export const TRACES_MIN_ZOOM = 11;
/** Le détail du LiDAR (barres, ravines) ne se lit qu'en vue rapprochée, et ses images sont lourdes. */
export const RELIEF_MIN_ZOOM = 12;

/** Itinéraires à ski et à raquettes suisses : même seuil que les traces françaises. */
export const SWISS_ROUTES_MIN_ZOOM = 11;

export type LayerNotice = "outside-coverage" | "zoom" | "incomplete";

/** Pourquoi une surcouche d’un pays allumée ne montre pas tout : un vide ne doit pas passer pour une information. */
export function layerNotice({ on, center, zoom, minZoom, failed, covers = isInIgnCoverage }: { on: boolean; center: { lng: number; lat: number }; zoom: number; minZoom: number; failed: boolean; covers?: (lon: number, lat: number) => boolean }): LayerNotice | null {
  if (!on) return null;
  if (!covers(center.lng, center.lat)) return "outside-coverage";
  if (zoom < minZoom) return "zoom";
  return failed ? "incomplete" : null;
}
