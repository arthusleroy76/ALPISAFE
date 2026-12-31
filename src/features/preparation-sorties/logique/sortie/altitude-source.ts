import type { ParsedGpx } from "@/shared/gpx/types";
import type { TrackStats } from "@/shared/trace/stats";
import { ELEVATED_NAME } from "./drawn";

/**
 * Vrai quand les altitudes d'une trace jointe viennent du modèle de relief : le fichier le dit, le tracé fait à la
 * main a été complété, ou l'itinéraire en ligne (dont la source ne donne pas d'altitude) les a reçues à sa copie.
 */
export function fromRelief(gpx: ParsedGpx, stats: TrackStats): boolean {
  return gpx.altitudes === "relief" || gpx.segments[0]?.name === ELEVATED_NAME || (!!gpx.origin && stats.elevation !== "absent");
}
