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

/** Un tracé dessiné et les attributs de son premier point, lus dans le texte, même remis en forme par un autre outil. */
const DRAWN_ROUTE = /<(?:rte|trk)>\s*<name>\s*Tracé à la main(?:, altitudes du relief)?\s*<\/name>[\s\S]*?<(?:rtept|trkpt)\s([^>]*)>/;

export const isDrawnText = (text: string) => DRAWN_ROUTE.test(text);

/** Vrai quand le lieu de la sortie n'est pas le premier point du tracé dessiné : ce qui suit le lieu ne suit pas le tracé. */
export function drawnAway({ main, prep }: { main: { text: string } | null; prep?: { place?: { lat: number; lng: number } | null } | null }): boolean {
  const start = main && DRAWN_ROUTE.exec(main.text);
  const place = prep?.place;
  if (!start || !place) return false;
  const value = (name: string) => Number(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)`).exec(start[1])?.[1]);
  return value("lat") !== place.lat || value("lon") !== place.lng;
}

/** Une route d'un seul tenant, sans altitude ajoutée : ses points sont ceux que la personne a posés. */
export function isResumable(gpx: ParsedGpx): boolean {
  const [segment, ...others] = gpx.segments;
  return !!segment && !others.length && segment.source === "route" && segment.name === DRAWN_NAME && segment.points.length <= DRAFT_MAX;
}
