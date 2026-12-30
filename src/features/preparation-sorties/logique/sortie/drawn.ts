/** Reconnaître un tracé fait à la main, sans charger ce qui le construit (`draw.ts`). */
import type { ParsedGpx } from "@/shared/gpx/types";

export const DRAFT_MAX = 300;
export const DRAWN_NAME = "Tracé à la main";
/** Le même tracé avec les altitudes du modèle de relief : il n'est plus repris point par point. */
export const ELEVATED_NAME = "Tracé à la main, altitudes du relief";
/** Nom de fichier qui désigne un tracé fait ici, et qu'on peut donc reprendre. */
export const DRAWN_FILE = "trace-a-la-main.gpx";

/** Fait à la main, altitudes ajoutées comprises, y compris exporté puis réimporté sous un autre nom. */
export const isDrawn = (fileName: string, gpx: ParsedGpx | null) =>
  fileName === DRAWN_FILE || gpx?.segments[0]?.name === DRAWN_NAME || gpx?.segments[0]?.name === ELEVATED_NAME;

/** Une route d'un seul tenant, sans altitude ajoutée : ses points sont ceux que la personne a posés. */
export function isResumable(gpx: ParsedGpx): boolean {
  const [segment, ...others] = gpx.segments;
  return !!segment && !others.length && segment.source === "route" && segment.name === DRAWN_NAME && segment.points.length <= DRAFT_MAX;
}
