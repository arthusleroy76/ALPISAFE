/** Un point lu dans un fichier GPX. Une altitude ou une heure absente reste `null` : rien n'est inventé. */
export type TrackPoint = { lat: number; lon: number; ele: number | null; time: string | null };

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

export type ParsedGpx = {
  name: string;
  segments: TrackSegment[];
  waypoints: Waypoint[];
  warnings: GpxWarning[];
};
