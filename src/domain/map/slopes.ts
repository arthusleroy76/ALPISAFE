import { isInIgnCoverage } from "./basemap";

/**
 * Carte des pentes de l'IGN. En dessous de ce zoom, les images moyennées font pâlir les petites pentes raides
 * (relevé le 30/11/2026) : on ne les montre pas. Les vues « massif » françaises sont au-dessus.
 */
export const SLOPES_MIN_ZOOM = 10.5;

/**
 * Classes de la légende publiée par l'IGN. `swatch` : couleur relevée dans les tuiles le 30/11/2026 ;
 * le rouge y diffère de celui de l'image de légende (#e3035b).
 */
export const SLOPE_CLASSES = [
  { from: 30, to: 35, label: "30 à 35°", colour: "jaune", swatch: "#f1e70b" },
  { from: 35, to: 40, label: "35 à 40°", colour: "orange", swatch: "#f86f21" },
  { from: 40, to: 45, label: "40 à 45°", colour: "rouge", swatch: "#f80000" },
  { from: 45, to: null, label: "plus de 45°", colour: "mauve", swatch: "#cb87ba" },
] as const;

export type SlopesNotice = "outside-coverage" | "zoom" | "incomplete";

/** Pourquoi la couche allumée ne montre pas tout : sans ce message, une carte sans couleur passerait pour douce. */
export function slopesNotice({ on, center, zoom, failed }: { on: boolean; center: { lng: number; lat: number }; zoom: number; failed: boolean }): SlopesNotice | null {
  if (!on) return null;
  if (!isInIgnCoverage(center.lng, center.lat)) return "outside-coverage";
  if (zoom < SLOPES_MIN_ZOOM) return "zoom";
  return failed ? "incomplete" : null;
}
