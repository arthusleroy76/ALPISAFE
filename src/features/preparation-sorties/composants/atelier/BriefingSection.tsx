"use client";

import type { LoadedTrack } from "@/features/preparation-sorties/composants/trace/GpxPanel";
import { describeGlacierChanges, type GlacierData } from "@/features/climat-glaciers/glacier-changes";
import { buildBriefing, glacierSources } from "@/features/preparation-sorties/logique/sortie/briefing";
import { fr } from "@/shared/i18n/fr";
import { today } from "@/features/climat-glaciers/useGlaciers";
import type { Outing } from "./useOuting";

/** À l'écran, les plus proches du tracé d'abord ; la fiche imprimable garde toute la liste. */
const SHOWN_GLACIERS = 3;

/** La relecture finale, à l'écran : les rubriques et le texte de la fiche imprimable, ce qui reste à vérifier en premier. */
export function BriefingSection({ track, outing, glaciers, loading }: { track: LoadedTrack; outing: Outing; glaciers: GlacierData[] | null; loading: boolean }) {
  const { changes, toVerify } = buildBriefing({ gpx: track.gpx, rating: outing.rating, details: outing.details, planB: outing.planB, madeOn: today(), changes: describeGlacierChanges(track.gpx, glaciers) });

  return (
    <section aria-labelledby="briefing-title" className="stack" data-testid="briefing">
      <h2 id="briefing-title">Briefing</h2>
      <h3>{fr.sheet.verify.title}</h3>
      {toVerify.length > 0 && <ul>{toVerify.map((item) => <li key={item}>{item}</li>)}</ul>}
      <p className="hint">{fr.sheet.verify.footer}</p>
      <h3 id="briefing-changes">{fr.sheet.glaciers.title}</h3>
      {loading && changes.kind === "unread" ? (
        <p className="hint">{fr.sheet.glaciers.loading}</p>
      ) : changes.kind === "comparisons" ? (
        <>
          <ul aria-labelledby="briefing-changes">{changes.lines.slice(0, SHOWN_GLACIERS).map((line) => <li key={line}>{line}</li>)}</ul>
          {changes.lines.length > SHOWN_GLACIERS && (
            <details className="more">
              <summary className="button button-quiet button-petit">{fr.sheet.glaciers.more(changes.lines.length - SHOWN_GLACIERS)}</summary>
              <ul aria-label={fr.sheet.glaciers.moreList}>{changes.lines.slice(SHOWN_GLACIERS).map((line) => <li key={line}>{line}</li>)}</ul>
            </details>
          )}
          {glacierSources(changes.inventories).map((source) => <p className="hint" key={source}>{source}</p>)}
          <p className="hint">{fr.sheet.glaciers.coverage}</p>
          <p className="notice">{fr.sheet.glaciers.caution}</p>
        </>
      ) : (
        <p>{changes.kind === "outside" ? fr.sheet.glaciers.outside : changes.kind === "unread" ? fr.sheet.glaciers.unread : fr.sheet.glaciers.noneNearby}</p>
      )}
    </section>
  );
}
