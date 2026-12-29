/**
 * Une seule couche de pentes à la fois, sans que la personne ait à connaître la différence : celle de l'IGN quand
 * tout l'écran est en France, le calcul sur le relief ailleurs. Utilisé par la carte de « Préparer ».
 */
import { COMPUTED_SLOPES_MIN_ZOOM } from "@/features/carte/relief/slope";
import { isInIgnCoverage } from "./basemap";
import { layerNotice, type LayerNotice } from "./ign-layers";
import { SLOPES_MIN_ZOOM } from "./slopes";

export type SlopesLayer = "slopes" | "computedSlopes";
/** `bounds` : [ouest, sud, est, nord] de la partie visible, donnée par la carte. */
type View = { lng: number; lat: number; zoom?: number; bounds?: [number, number, number, number] };

/** Coins et milieux des bords de l'écran ; le centre tant que la carte n'a pas donné ses bords. */
function inFrance({ lng, lat, bounds }: View): boolean[] {
  if (!bounds) return [isInIgnCoverage(lng, lat)];
  const [west, south, east, north] = bounds;
  const xs = [west, (west + east) / 2, east];
  const ys = [south, (south + north) / 2, north];
  return xs.flatMap((x, i) => ys.flatMap((y, j) => (i === 1 && j === 1 ? [] : [isInIgnCoverage(x, y)])));
}

/** `has` : les sources branchées. `null` : aucune, donc aucun bouton. */
export function slopesLayer(view: View, has: { ign: boolean; relief: boolean }): SlopesLayer | null {
  if (!has.ign) return has.relief ? "computedSlopes" : null;
  if (!has.relief) return "slopes";
  const seen = inFrance(view);
  if (seen.every(Boolean)) return "slopes";
  // À cheval sur la frontière, sous le zoom du calcul : l'IGN vaut mieux que rien.
  return seen.some(Boolean) && (view.zoom ?? 0) < COMPUTED_SLOPES_MIN_ZOOM ? "slopes" : "computedSlopes";
}

/** Pourquoi la couche allumée ne montre pas tout. Aux zooms « zoom » et « outside-coverage », elle ne montre rien. */
export function slopesShown({ layer, center, zoom, failed }: { layer: SlopesLayer; center: View; zoom: number; failed: boolean }): LayerNotice | null {
  const ign = layer === "slopes";
  return layerNotice({ on: true, center, zoom, failed, minZoom: ign ? SLOPES_MIN_ZOOM : COMPUTED_SLOPES_MIN_ZOOM, covers: ign ? () => inFrance(center).some(Boolean) : () => true });
}
