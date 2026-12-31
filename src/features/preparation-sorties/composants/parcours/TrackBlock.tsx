"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { isDrawn } from "@/features/preparation-sorties/logique/sortie/drawn";
import { fromRelief } from "@/features/preparation-sorties/logique/sortie/altitude-source";
import { ElevationProfile } from "@/features/preparation-sorties/composants/trace/ElevationProfile";
import { TrackNotes, TrackNumbers } from "@/features/preparation-sorties/composants/trace/TrackFigures";
import type { ParsedGpx } from "@/shared/gpx/types";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";
import { formatElevation } from "@/shared/trace/format";
import type { ProfileSample } from "@/shared/trace/profile";
import { computeStats } from "@/shared/trace/stats";
import { Fold } from "@/ui/composants/Fold";

export { RouteRatings } from "./RouteRatings";

const sourceOf = (relief: boolean) => (relief ? "du relief" : "du fichier");

/** Sous la trace jointe : ses chiffres et ce qu'il faut savoir du fichier. Chargé quand une trace existe. */
export function TrackSummary({ gpx, main }: { gpx: ParsedGpx; main: SavedOuting["main"] }) {
  const stats = useMemo(() => computeStats(gpx.segments), [gpx]);
  return (
    <div className="stack prep-figures">
      {main?.demo && <p className="notice notice-warn">{frAtelier.demoNotice}</p>}
      <TrackNumbers stats={stats} source={sourceOf(fromRelief(gpx, stats))} />
      {/* Un tracé dessiné dit déjà, au-dessus, qu'il est fait de lignes droites. */}
      <TrackNotes gpx={main && isDrawn(main.fileName, gpx) ? { ...gpx, warnings: gpx.warnings.filter((warning) => warning.code !== "route-straight-lines") } : gpx} stats={stats} />
    </div>
  );
}

/** Le profil, lié à la carte de la page ; la légende de raideur et le tableau sont repliés. */
export function TrackProfile({ gpx, samples, cursor, onCursor }: {
  gpx: ParsedGpx;
  samples: ProfileSample[];
  cursor: number | null;
  onCursor: (index: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const stats = useMemo(() => computeStats(gpx.segments), [gpx]);
  if (stats.elevation === "absent") return null;
  const relief = fromRelief(gpx, stats);
  const detail = (content: ReactNode) => (
    <Fold title={frExplorateur.traceStart.detail} open={open} onToggle={() => setOpen(!open)}>
      <dl className="stats">
        <div className="stats-wide"><dt>Altitudes <small className="pill">{sourceOf(relief)}</small></dt><dd>{formatElevation(stats.minEleM)} à {formatElevation(stats.maxEleM)}</dd></div>
      </dl>
      {content}
    </Fold>
  );
  return (
    <div className="prep-figures">
      <ElevationProfile samples={samples} cursor={cursor} onCursor={onCursor} relief={relief} detail={detail} />
    </div>
  );
}
