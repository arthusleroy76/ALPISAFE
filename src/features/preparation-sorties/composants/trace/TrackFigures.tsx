import { frAtelier } from "@/shared/i18n/fr-atelier";
import type { ParsedGpx } from "@/shared/gpx/types";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import type { TrackStats } from "@/shared/trace/stats";
import { More } from "@/ui/composants/More";

/** Les quatre chiffres d'une trace, chacun avec sa provenance. Une altitude absente se dit, sans valeur de remplacement. */
export function TrackNumbers({ stats, source }: { stats: TrackStats; source: string }) {
  return (
    <dl className="stats">
      <div><dt>Distance <small className="pill">calculée</small></dt><dd data-testid="stat-distance">{formatDistance(stats.distanceM)}</dd></div>
      <div><dt>Montée <small className="pill">calculée</small></dt><dd data-testid="stat-ascent">{stats.ascentM === null ? "Inconnue" : `+ ${formatElevation(stats.ascentM)}`}</dd></div>
      <div><dt>Descente <small className="pill">calculée</small></dt><dd data-testid="stat-descent">{stats.descentM === null ? "Inconnue" : `− ${formatElevation(stats.descentM)}`}</dd></div>
      <div><dt>Point haut <small className="pill">{source}</small></dt><dd data-testid="stat-high">{stats.maxEleM === null ? "Inconnu" : formatElevation(stats.maxEleM)}</dd></div>
    </dl>
  );
}

/** Ce que la trace contient, le seuil du dénivelé et les avertissements du fichier. */
export function TrackNotes({ gpx, stats }: { gpx: ParsedGpx; stats: TrackStats }) {
  return (
    <>
      <p className="hint">
        {stats.pointCount.toLocaleString("fr-FR")} points, {stats.segmentCount} segment{stats.segmentCount > 1 ? "s" : ""}.
        {" "}<More label="Calcul du dénivelé">Le dénivelé compte les variations d’au moins {stats.ascentThresholdM} m.</More>
      </p>
      {gpx.warnings.length > 0 && (
        <ul className="warnings" aria-label="À savoir sur ce fichier">
          {gpx.warnings.map((warning) => (
            <li key={warning.code}>{frAtelier.gpxWarnings[warning.code]}{warning.count ? ` (${warning.count})` : ""}</li>
          ))}
        </ul>
      )}
    </>
  );
}
