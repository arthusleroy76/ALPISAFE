"use client";

import type { ParsedGpx } from "@/domain/gpx/types";
import type { SavedOuting } from "@/domain/outing/saved";
import { confirmStep, withoutTrack } from "@/domain/prepare/draft";
import { prepStates } from "@/domain/prepare/states";
import { ROUTES_WARNING } from "@/domain/routes/warning";
import { fr } from "@/i18n/fr";
import { useParcours } from "./PrepContext";
import { RouteRatings } from "./RouteRatings";

const t = fr.prepare.place;

/** « Aucun tracé fourni » et « tracé contributif, à vérifier » restent deux états distincts. */
export function TrackStatus({ outing, track }: { outing: SavedOuting; track: ParsedGpx | null }) {
  const { update } = useParcours();
  const { main } = outing;
  if (!main) return outing.prep?.place?.kind === "itineraire" ? <p className="prep-track">{t.noTrack}</p> : null;
  const origin = track?.origin;
  const { reasons } = prepStates(outing).lieu;

  return (
    <div className="prep-track stack">
      {origin ? (
        <>
          <p className="prep-track-state"><span className="prep-track-line" aria-hidden="true" />{t.contributed}</p>
          <p className="hint">{ROUTES_WARNING}</p>
          <RouteRatings outing={outing} />
          <p className="hint prep-links">
            <a href={origin.source === "c2c" ? origin.licence.attributionUrl : origin.pageUrl} target="_blank" rel="noopener">{fr.routes.attribution[origin.source]}</a>
            <a href={origin.pageUrl} target="_blank" rel="noopener">{fr.routes.page[origin.source]}</a>
          </p>
        </>
      ) : (
        <p className="prep-track-state"><span className="prep-track-line" aria-hidden="true" />{t.fileTrack(main.fileName)}</p>
      )}
      {reasons.length > 0 && (
        <>
          <p className="notice notice-warn">{reasons.join(" ")}</p>
          <button type="button" className="button" onClick={() => update((now) => confirmStep(now, "lieu"))}>{t.keepTrack}</button>
        </>
      )}
      <button type="button" className="prep-link" onClick={() => window.confirm(t.dropConfirm) && update(withoutTrack)}>{t.dropTrack}</button>
    </div>
  );
}
