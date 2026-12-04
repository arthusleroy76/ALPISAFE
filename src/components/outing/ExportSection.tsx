"use client";

import { useState } from "react";
import type { LoadedTrack } from "@/components/map/GpxPanel";
import { buildGpx, fileSlug } from "@/domain/outing/export-gpx";
import { buildSheet } from "@/domain/outing/sheet";
import { fr } from "@/i18n/fr";
import { canShareFile, downloadFile } from "@/lib/files";
import type { Outing } from "./useOuting";

/** Date du jour sur l'appareil. */
const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

export function ExportSection({ track, outing }: { track: LoadedTrack; outing: Outing }) {
  const [includeNames, setIncludeNames] = useState(false);
  const [shareFailed, setShareFailed] = useState(false);
  const title = outing.title.trim() || track.gpx.name;
  const slug = fileSlug(title);

  const gpxFile = () => new File([buildGpx({ name: title, gpx: track.gpx, checkpoints: outing.checkpoints })], `alpisafe-${slug}.gpx`, { type: "application/gpx+xml" });
  const sheetFile = () => {
    const { checkpoints, timing, planB, rating, details, variant, checklist, pack, huts, nights, dayStarts } = outing;
    const html = buildSheet({ title, demo: track.demo, madeOn: today(), gpx: track.gpx, checkpoints, timing, planB, rating, details, variant, includeNames, checklist, pack, huts, nights, dayStarts });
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
        {canShare && <button type="button" className="button" onClick={() => void share()}>Partager la fiche</button>}
        <button type="button" className="button" onClick={() => downloadFile(gpxFile())}>Télécharger le GPX</button>
      </div>
      {shareFailed && <p role="alert" className="notice notice-warn">{fr.sheet.shareFailed}</p>}
      <p className="hint">{fr.sheet.gpxContent}</p>
      <p className="hint">{fr.sheet.where}{canShare ? ` ${fr.sheet.shareHint}` : ""}</p>
    </section>
  );
}
