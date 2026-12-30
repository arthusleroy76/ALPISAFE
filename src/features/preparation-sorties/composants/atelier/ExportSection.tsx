"use client";

import { useState } from "react";
import type { LoadedTrack } from "@/features/preparation-sorties/composants/trace/GpxPanel";
import { describeGlacierChanges, type GlacierData } from "@/features/climat-glaciers/glacier-changes";
import { buildGpx, fileSlug } from "@/features/preparation-sorties/logique/sortie/export-gpx";
import { buildSheet } from "@/features/preparation-sorties/logique/sortie/sheet";
import { synthesisHtml } from "@/features/preparation-sorties/logique/sortie/sheet-synthesis";
import type { Synthesis } from "@/features/preparation-sorties/logique/sortie/synthesis";
import { fr } from "@/shared/i18n/fr";
import { canShareFile, downloadFile } from "@/shared/stockage/files";
import { today } from "@/features/climat-glaciers/useGlaciers";
import type { Outing } from "./useOuting";

export function ExportSection({ track, outing, glaciers, synthesis }: { track: LoadedTrack; outing: Outing; glaciers: GlacierData[] | null; synthesis: Synthesis | null }) {
  const [includeNames, setIncludeNames] = useState(false);
  const [shareFailed, setShareFailed] = useState(false);
  const title = outing.title.trim() || track.gpx.name;
  const slug = fileSlug(title);

  const gpxFile = () => new File([buildGpx({ name: title, gpx: track.gpx, checkpoints: outing.checkpoints })], `alpisafe-${slug}.gpx`, { type: "application/gpx+xml" });
  const sheetFile = () => {
    const { checkpoints, timing, planB, rating, details, variant, checklist, pack, huts, nights, dayStarts } = outing;
    const html = buildSheet({ title, demo: track.demo, madeOn: today(), gpx: track.gpx, checkpoints, timing, planB, rating, details, status: outing.status, variant, includeNames, checklist, pack, huts, nights, dayStarts, glacierChanges: describeGlacierChanges(track.gpx, glaciers), synthesisSection: synthesis ? synthesisHtml(synthesis) : "" });
    return new File([html], `alpisafe-fiche-${slug}.html`, { type: "text/html" });
  };
  const canShare = canShareFile();
  const share = async () => {
    setShareFailed(false);
    try {
      await navigator.share({ title, files: [sheetFile()] });
    } catch (error) {
      // Fermer le menu de partage n'est pas un échec.
      if ((error as Error).name !== "AbortError") setShareFailed(true);
    }
  };

  return (
    <section aria-labelledby="export-title" className="stack">
      <h2 id="export-title">Emporter la sortie</h2>
      {outing.details.participants.length > 0 && (
        <div className="checks">
          <label>
            <input type="checkbox" checked={includeNames} onChange={(event) => setIncludeNames(event.target.checked)} />
            <span>{fr.sheet.names}</span>
          </label>
        </div>
      )}
      <div className="row">
        <button type="button" className="button" onClick={() => downloadFile(sheetFile())}>Télécharger la fiche</button>
        {canShare && <button type="button" className="button" data-tone="valide" onClick={() => void share()}>Partager la fiche</button>}
        <button type="button" className="button" onClick={() => downloadFile(gpxFile())}>Télécharger le GPX</button>
      </div>
      {shareFailed && <p role="alert" className="notice notice-warn">{fr.sheet.shareFailed}</p>}
      <p className="hint">{fr.sheet.gpxContent}</p>
      <p className="hint">{fr.sheet.where}{canShare ? ` ${fr.sheet.shareHint}` : ""}</p>
    </section>
  );
}
