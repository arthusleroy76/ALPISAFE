import { isInIgnCoverage } from "./basemap";

/** En vue large, les traces se superposent en une nappe bleue illisible. */
export const TRACES_MIN_ZOOM = 10;
/** Le détail du LiDAR (barres, ravines) ne se lit qu'en vue rapprochée, et ses images sont lourdes. */
export const RELIEF_MIN_ZOOM = 12;

export type LayerNotice = "outside-coverage" | "zoom" | "incomplete";

/** Pourquoi une surcouche IGN allumée ne montre pas tout : un vide ne doit pas passer pour une information. */
export function layerNotice({ on, center, zoom, minZoom, failed }: { on: boolean; center: { lng: number; lat: number }; zoom: number; minZoom: number; failed: boolean }): LayerNotice | null {
  if (!on) return null;
  if (!isInIgnCoverage(center.lng, center.lat)) return "outside-coverage";
  if (zoom < minZoom) return "zoom";
  return failed ? "incomplete" : null;
}
