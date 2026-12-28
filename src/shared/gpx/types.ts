import type { RouteSource } from "@/shared/validation/links";

/** Un point lu dans un fichier GPX. Une altitude ou une heure absente reste `null` : rien n'est inventé. */
export type TrackPoint = {
  lat: number;
  lon: number;
  ele: number | null;
  time: string | null;
  /** Présent quand `ele` vient du relief : l'altitude du fichier d'origine, gardée pour y revenir. */
  fileEle?: number | null;
};

/** Un segment continu. `route` : points planifiés, reliés en ligne droite (pas un chemin vérifié). */
export type TrackSegment = { source: "track" | "route"; name: string | null; points: TrackPoint[] };

export type Waypoint = { lat: number; lon: number; ele: number | null; name: string | null };

export type GpxWarningCode =
  | "invalid-points-skipped"
  | "route-straight-lines"
  | "sparse-points"
  | "no-elevation"
  | "partial-elevation";

export type GpxWarning = { code: GpxWarningCode; count?: number };

/** Une cotation recopiée avec le nom de son échelle. */
export type GradeEntry = { scale: string; value: string };

/** D'où vient un tracé copié depuis un site d'itinéraires, et ce qu'il faut garder pour le citer. */
export type RouteOrigin = {
  source: RouteSource;
  id: number;
  name: string;
  pageUrl: string;
  licence: { name: string; url: string; attributionUrl: string };
  /** Jour de la dernière modification de la fiche, « AAAA-MM-JJ », ou `null`. */
  modified: string | null;
  /** Jour de la copie, « AAAA-MM-JJ ». */
  copied: string;
  grades: GradeEntry[];
  /** Le tracé a été découpé sur la zone cherchée. */
  cut: boolean;
  /** Le tracé a des trous : les segments ne sont pas reliés. */
  gaps: boolean;
  /** Morceaux dont la source ne donne pas l’ordre. */
  unordered?: boolean;
  /** Contributeurs de la fiche camptocamp, à nommer (CC BY-SA) ; absent : non lus. */
  authors?: string[];
};

export type ParsedGpx = {
  name: string;
  segments: TrackSegment[];
  waypoints: Waypoint[];
  warnings: GpxWarning[];
  /** La personne a choisi les altitudes du relief à la place de celles du fichier. */
  altitudes?: "relief";
  /** Présent seulement pour un fichier écrit par AlpiSafe à partir d'un itinéraire en ligne. */
  origin?: RouteOrigin;
};
