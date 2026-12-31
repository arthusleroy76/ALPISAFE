"use client";

import type { ReactNode } from "react";
import type { ParsedGpx } from "@/shared/gpx/types";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { confirmStep, withoutTrack } from "@/features/preparation-sorties/logique/parcours/draft";
import { isDrawn, isDrawnText } from "@/features/preparation-sorties/logique/sortie/drawn";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { routeWarning, trackOrderNotice } from "@/features/itineraires/logique/warning";
import { setOf } from "@/features/itineraires/logique/official-sets";
import { modifiedLabel, sourceDay } from "@/features/itineraires/logique/routes";
import { isRouteSource } from "@/shared/validation/links";
import { fr } from "@/shared/i18n/fr";
import { placeTexts } from "@/shared/i18n/fr-lieu-date";
import { useParcours } from "./PrepContext";
import { RouteCredit } from "./RouteCredit";

const t = placeTexts;

/** « Aucun tracé fourni » et « tracé contributif, à vérifier » restent deux états distincts. */
/** `children` : les gestes propres à cette trace, avant celui qui la retire. */
export function TrackStatus({ outing, track, children }: { outing: SavedOuting; track: ParsedGpx | null; children?: ReactNode }) {
  const { update } = useParcours();
  const { main } = outing;
  const place = outing.prep?.place;
  if (!main) {
    if (place?.kind !== "itineraire") return null;
    // La fiche source reste à un clic, avec son crédit, même sans tracé à montrer.
    const source = isRouteSource(place.source) ? place.source : null;
    return (
      <div className="prep-track stack">
        <p>{t.noTrack}</p>
        {source && place.url && (
          <p className="hint prep-links">
            <span>{fr.routes.attribution[source]}</span>
            <a href={place.url} target="_blank" rel="noopener">{fr.routes.page[source]}</a>
          </p>
        )}
      </div>
    );
  }
  const origin = track?.origin;
  const { reasons } = prepStates(outing).lieu;

  return (
    <div className="prep-track stack">
      {origin ? (
        <>
          <p className="prep-track-state"><span className="prep-track-line" aria-hidden="true" />{origin.source === "ch" ? t.official : origin.source === "off" ? t.published : t.contributed}</p>
          <p className="hint">{routeWarning(origin.source)}</p>
          {trackOrderNotice(origin.source, origin.unordered) && <p className="notice notice-warn">{trackOrderNotice(origin.source, origin.unordered)}</p>}
          {origin.source === "off" && sourceDay(origin.modified) && <p className="hint">{modifiedLabel("off", origin.id, sourceDay(origin.modified)!)}. {setOf(origin.id)?.dateNote}</p>}
          <p className="hint prep-links">
            <a href={origin.source === "c2c" ? origin.licence.attributionUrl : origin.pageUrl} target="_blank" rel="noopener">{origin.source === "off" ? origin.licence.name : fr.routes.attribution[origin.source]}</a>
            <a href={origin.pageUrl} target="_blank" rel="noopener">{fr.routes.page[origin.source]}</a>
            {origin.source === "off" && <a href={origin.licence.url} target="_blank" rel="noopener">{fr.routes.licenceTextOfficial}</a>}
          </p>
          {origin.source === "c2c" && <RouteCredit origin={origin} />}
        </>
      ) : (
        <p className="prep-track-state"><span className="prep-track-line" aria-hidden="true" />{isDrawn(main.fileName, track) || isDrawnText(main.text) ? t.drawnTrack : t.fileTrack(main.fileName)}</p>
      )}
      {reasons.length > 0 && (
        <>
          <p className="notice notice-warn">{reasons.join(" ")}</p>
          <button type="button" className="button" data-tone="valide" onClick={() => update((now) => confirmStep(now, "lieu"))}>{t.keepTrack}</button>
        </>
      )}
      {children}
      <button type="button" className="button button-quiet button-petit" data-tone="danger" onClick={() => window.confirm(t.dropConfirm) && update(withoutTrack)}>{t.dropTrack}</button>
    </div>
  );
}
