/**
 * Une seule couche de pentes à la fois, sans que la personne ait à connaître la différence : celle de l'IGN, plus fine,
 * là où son centre de carte est en France ; le calcul sur le relief ailleurs. Utilisé par la carte de « Préparer ».
 */
import { COMPUTED_SLOPES_MIN_ZOOM } from "@/features/carte/relief/slope";
import { isInIgnCoverage } from "./basemap";
import { layerNotice, type LayerNotice } from "./ign-layers";
import { SLOPES_MIN_ZOOM } from "./slopes";

export type SlopesLayer = "slopes" | "computedSlopes";
type Point = { lng: number; lat: number };

/** `has` : les sources branchées. `null` : aucune, donc aucun bouton. */
export function slopesLayer(center: Point, has: { ign: boolean; relief: boolean }): SlopesLayer | null {
  if (has.ign && (!has.relief || isInIgnCoverage(center.lng, center.lat))) return "slopes";
  return has.relief ? "computedSlopes" : null;
}

/** Pourquoi la couche allumée ne montre pas tout. Aux zooms « zoom » et « outside-coverage », elle ne montre rien. */
export function slopesShown({ layer, center, zoom, failed }: { layer: SlopesLayer; center: Point; zoom: number; failed: boolean }): LayerNotice | null {
  const ign = layer === "slopes";
  return layerNotice({ on: true, center, zoom, failed, minZoom: ign ? SLOPES_MIN_ZOOM : COMPUTED_SLOPES_MIN_ZOOM, covers: ign ? isInIgnCoverage : () => true });
}
