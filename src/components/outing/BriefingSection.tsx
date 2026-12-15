"use client";

import type { LoadedTrack } from "@/components/map/GpxPanel";
import type { GlacierData } from "@/domain/climat/glacier-changes";
import { buildBriefing } from "@/domain/outing/briefing";
import { fr } from "@/i18n/fr";
import { today } from "./useGlaciers";
import type { Outing } from "./useOuting";

/** La relecture finale, à l'écran : les mêmes rubriques et le même texte que la fiche imprimable. */
export function BriefingSection({ track, outing, glaciers, loading }: { track: LoadedTrack; outing: Outing; glaciers: GlacierData | null; loading: boolean }) {
  const { changes, toVerify } = buildBriefing({ gpx: track.gpx, rating: outing.rating, details: outing.details, planB: outing.planB, madeOn: today(), glaciers });

  return (
    <section aria-labelledby="briefing-title" className="stack" data-testid="briefing">
      <h2 id="briefing-title">Briefing</h2>
      <h3>{fr.sheet.glaciers.title}</h3>
      {loading && changes.kind === "unread" ? (
        <p className="hint">{fr.sheet.glaciers.loading}</p>
      ) : changes.kind === "comparisons" ? (
        <>
          <ul>{changes.lines.map((line) => <li key={line}>{line}</li>)}</ul>
          <p className="hint">{fr.sheet.glaciers.source}</p>
          <p className="notice">{fr.sheet.glaciers.caution}</p>
        </>
      ) : (
        <p>{changes.kind === "outside" ? fr.sheet.glaciers.outside : changes.kind === "unread" ? fr.sheet.glaciers.unread : fr.sheet.glaciers.noneNearby}</p>
      )}
      <h3>{fr.sheet.verify.title}</h3>
      {toVerify.length > 0 && <ul>{toVerify.map((item) => <li key={item}>{item}</li>)}</ul>}
      <p className="hint">{fr.sheet.verify.footer}</p>
    </section>
  );
}
