"use client";

import { useState } from "react";
import { LIVE_TRACK_FILE, LIVE_TRACK_NAME } from "@/features/partage-gps/logique/live";
import { fileSlug } from "@/features/preparation-sorties/logique/sortie/export-gpx";
import { formatDistance, formatElapsed } from "@/shared/trace/format";
import { frSuivi } from "@/shared/i18n/fr-suivi";
import { downloadFile } from "@/shared/stockage/files";
import type { LiveTrack } from "./useLiveTrack";

const t = frSuivi.liveTrack;

/** Ce que dit la zone de statut, toujours montée : un lecteur d'écran doit suivre l'enregistrement sans qu'elle apparaisse ou disparaisse. */
function statusText(live: LiveTrack): string {
  if (live.geoStatus === "requesting") return t.requesting;
  if (live.geoStatus === "denied") return t.denied;
  if (live.geoStatus === "unavailable") return t.unavailable;
  if (live.geoStatus === "unsupported") return t.unsupported;
  if (!live.track) return "";
  if (live.track.status === "stopped") return t.stoppedTitle;
  if (live.track.status === "paused" && live.geoStatus !== "watching") return t.paused;
  if (!live.position) return "";
  const accuracy = live.position.accuracyM === null ? t.accuracyUnknown : t.accuracy(live.position.accuracyM);
  const age = live.lastPointAgeMs === null ? "" : ` · ${t.age(live.lastPointAgeMs, formatElapsed(live.lastPointAgeMs))}${live.stale ? ` (${t.stale})` : ""}`;
  return `${accuracy}${age}`;
}

/** Suivi GPS : la géolocalisation n'est demandée qu'après « Enregistrer ma trace ». */
export function LiveTrackPanel({ live, hasOpenTrack, hasDraft, onOpenAsTrack }: {
  live: LiveTrack;
  /** Vrai quand une trace est déjà affichée dans l'onglet Trace : l'ouverture demande alors une confirmation. */
  hasOpenTrack: boolean;
  /** Un tracé à la main a des points : l'ouverture l'effacerait, elle demande aussi une confirmation. */
  hasDraft: boolean;
  onOpenAsTrack: (text: string, fileName: string) => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { track } = live;

  const openAsTrack = () => {
    const text = live.gpxText();
    if (text) onOpenAsTrack(text, LIVE_TRACK_FILE);
    setConfirmOpen(false);
  };
  const exportGpx = () => {
    const text = live.gpxText();
    if (text) downloadFile(new File([text], `alpisafe-${fileSlug(LIVE_TRACK_NAME)}.gpx`, { type: "application/gpx+xml" }));
  };
  const remove = () => {
    void live.discard();
    setConfirmOpen(false);
    setConfirmDelete(false);
  };

  // Reprise interrompue (pause, signal perdu ou page fermée) : rien ne redémarre seul, la personne choisit.
  const awaitingResume = !!track && track.status !== "stopped" && (track.status === "paused" || ["idle", "denied", "unsupported"].includes(live.geoStatus));
  const stats = (
    <dl className="stats">
      <div><dt>{t.distance}</dt><dd data-testid="live-distance">{live.stats ? formatDistance(live.stats.distanceM) : "—"}</dd></div>
      <div><dt>{t.duration}</dt><dd data-testid="live-duration">{live.stats ? formatElapsed(live.stats.durationMs) : "—"}</dd></div>
    </dl>
  );

  return (
    <>
      <p role="status" className="hint">{statusText(live)}</p>
      {live.storageStatus === "error" && <p role="alert" className="notice notice-warn">{t.unreadable}</p>}
      {live.storageStatus === "full" && <p role="alert" className="notice notice-warn">{t.full}</p>}

      {!track && (
        <>
          <p className="hint">{t.caution} {t.background}</p>
          <button type="button" className="button button-primary" data-tone="valide" disabled={live.storageStatus === "loading"} onClick={live.start}>{t.start}</button>
        </>
      )}

      {track && track.status !== "stopped" && (
        <>
          {stats}
          {awaitingResume ? (
            <>
              <p className="notice">{t.resumeTitle} {t.resumePrompt}</p>
              <div className="row">
                <button type="button" className="button button-primary" data-tone="valide" onClick={live.resume}>{t.resume}</button>
                <button type="button" className="button button-quiet" data-tone="danger" onClick={live.stop}>{t.stop}</button>
              </div>
            </>
          ) : (
            <div className="row">
              <button type="button" className="button" data-tone="moyen" onClick={live.pause}>{t.pause}</button>
              <button type="button" className="button button-quiet" data-tone="danger" onClick={live.stop}>{t.stop}</button>
            </div>
          )}
        </>
      )}

      {track && track.status === "stopped" && (
        <>
          {!live.hasPoints && <p className="notice notice-warn">{t.empty}</p>}
          {stats}
          <div className="row">
            <button type="button" className="button" onClick={exportGpx} disabled={!live.hasPoints}>{t.export}</button>
            {confirmOpen ? (
              <>
                <button type="button" className="button button-primary" data-tone="valide" onClick={openAsTrack}>{t.openAsTrack}</button>
                <button type="button" className="button button-quiet" data-tone="danger" onClick={() => setConfirmOpen(false)}>{t.cancel}</button>
              </>
            ) : (
              <button type="button" className="button" onClick={() => (hasOpenTrack || hasDraft ? setConfirmOpen(true) : openAsTrack())} disabled={!live.hasPoints}>{t.openAsTrack}</button>
            )}
          </div>
          {confirmOpen && (hasOpenTrack || hasDraft) && <p className="notice notice-warn">{hasDraft ? t.draftWarning : t.replaceWarning}</p>}
          {confirmDelete ? (
            <div className="row">
              <button type="button" className="button button-primary" data-tone="danger" onClick={remove}>{t.confirmDelete}</button>
              <button type="button" className="button button-quiet" data-tone="danger" onClick={() => setConfirmDelete(false)}>{t.cancel}</button>
            </div>
          ) : (
            <button type="button" className="button button-quiet" data-tone="danger" onClick={() => setConfirmDelete(true)}>{t.delete}</button>
          )}
        </>
      )}
    </>
  );
}
