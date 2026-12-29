/**
 * Les inventaires de glaciers et ce que la fiche peut dire sans lire leurs contours. À part de la comparaison
 * (`glacier-changes.ts`) : la page hors ligne met en cache tout ce qu'elle importe et ne lit jamais les contours.
 */
import type { ParsedGpx } from "@/shared/gpx/types";

export type InventoryId = "suisse" | "haut-adige";
export type Bbox = { minLon: number; maxLon: number; minLat: number; maxLat: number };
/** Un jeu de contours à deux dates, avec le rectangle (degrés WGS84) hors duquel ses fichiers ne sont pas lus. */
export type Inventory = { id: InventoryId; oldYear: number; newYear: number; bbox: Bbox };

/** Rectangle couvert par les deux fichiers GLAMOS de Suisse, en degrés WGS84. */
export const SWISS_GLACIER_BBOX = { minLon: 6.78, maxLon: 10.48, minLat: 45.83, maxLat: 47.28 };
export const SWISS_INVENTORY: Inventory = { id: "suisse", oldYear: 1973, newYear: 2023, bbox: SWISS_GLACIER_BBOX };
/** Rectangle : étendue des contours versionnés 1997 et 2017, élargie d'au moins 0,03°. Les relevés « 2017 » datent de 2016 et 2017. */
export const SOUTH_TYROL_INVENTORY: Inventory = { id: "haut-adige", oldYear: 1997, newYear: 2017, bbox: { minLon: 10.38, maxLon: 12.28, minLat: 46.41, maxLat: 47.11 } };
const INVENTORIES = [SWISS_INVENTORY, SOUTH_TYROL_INVENTORY];
function trackBbox(gpx: ParsedGpx): Bbox | null {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const segment of gpx.segments) {
    for (const { lat, lon } of segment.points) {
      minLon = Math.min(minLon, lon);
      maxLon = Math.max(maxLon, lon);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    }
  }
  return Number.isFinite(minLon) ? { minLon, maxLon, minLat, maxLat } : null;
}

export const bboxesOverlap = (a: Bbox, b: Bbox) => a.minLon <= b.maxLon && a.maxLon >= b.minLon && a.minLat <= b.maxLat && a.maxLat >= b.minLat;

/** Les inventaires dont le rectangle est touché par l'emprise de la trace : condition posée avant de lire leurs fichiers. */
export function inventoriesForTrack(gpx: ParsedGpx): Inventory[] {
  const bbox = trackBbox(gpx);
  return bbox ? INVENTORIES.filter((inventory) => bboxesOverlap(bbox, inventory.bbox)) : [];
}

export type GlacierChanges =
  | { kind: "outside" }
  | { kind: "no-glacier-nearby" }
  | { kind: "unread" }
  | { kind: "comparisons"; lines: string[]; inventories: InventoryId[] };

/** La réponse quand aucun contour n'a été lu : jamais « aucun glacier ». */
export const unreadChanges = (gpx: ParsedGpx): GlacierChanges => ({ kind: inventoriesForTrack(gpx).length ? "unread" : "outside" });
