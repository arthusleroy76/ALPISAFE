"use client";

import { useRef, useState } from "react";
import { SHARE_DURATIONS, shareUrl } from "@/features/partage-gps/logique/share";
import { frSuivi } from "@/shared/i18n/fr-suivi";
import { useLiveShare, type LiveShare, type ShareFormResult } from "./useLiveShare";
import type { LiveTrack } from "./useLiveTrack";

const t = frSuivi.partage;

const errorText = (result: Extract<ShareFormResult, { ok: false }>): string => {
  if (result.error === "invalid-link") return result.field === "livetrack" ? t.livetrackInvalid : t.mapshareInvalid;
  if (result.error === "limite") return t.limit;
  if (result.error === "frequence") return t.frequency;
  if (result.error === "refuse" || result.error === "invalid-duration") return t.refused;
  if (result.error === "session") return t.sessionLost;
  return t.failure;
};

const when = (time: number) => new Date(time).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

/** Partage de la trace en direct : visible seulement avec un compte connecté, jamais un bouton factice sans compte. */
export function SharePanel({ live, sharing, hidden }: { live: LiveTrack; sharing: LiveShare; hidden?: boolean }) {
  const [open, setOpen] = useState(false);
  const [durationId, setDurationId] = useState("12h");
  const [livetrack, setLivetrack] = useState("");
  const [mapshare, setMapshare] = useState("");
  const [error, setError] = useState<ShareFormResult | null>(null);
  const [actionError, setActionError] = useState(false);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const linkInput = useRef<HTMLInputElement>(null);
  const { share } = sharing;

  if (!sharing.available) return null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = await sharing.create({ durationId, livetrack, mapshare });
    setError(result);
    if (result.ok) {
      setOpen(false);
      setLivetrack("");
      setMapshare("");
    }
  };
  const act = async (action: () => Promise<boolean>) => setActionError(!(await action()));
  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("yes");
    } catch {
      linkInput.current?.select();
      setCopied("no");
    }
  };
  const failure = error && !error.ok ? error : null;

  return (
    <section aria-labelledby="share-title" className="stack" hidden={hidden}>
      <h2 id="share-title">{t.title}</h2>

      {!share && !open && (
        <>
          <p className="hint">{t.intro}</p>
          <button type="button" className="button" data-tone="valide" onClick={() => { setOpen(true); setError(null); }}>{t.start}</button>
        </>
      )}

      {!share && open && (
        <form className="stack" onSubmit={(event) => void submit(event)} noValidate>
          <p className="hint">{t.intro}</p>
          <fieldset className="field share-durations">
            <legend>{t.duration}</legend>
            {SHARE_DURATIONS.map((duration) => (
              <label key={duration.id} className="share-duration">
                <input type="radio" name="share-duration" value={duration.id} checked={durationId === duration.id} onChange={() => setDurationId(duration.id)} />
                {t.durations[duration.id]}
              </label>
            ))}
          </fieldset>
          <div className="field">
            <label>
              {t.livetrackLabel}
              <input type="url" inputMode="url" autoComplete="off" value={livetrack} onChange={(event) => setLivetrack(event.target.value)} placeholder="https://livetrack.garmin.com/…"
                aria-invalid={failure?.field === "livetrack"} aria-describedby={failure?.field === "livetrack" ? "share-error" : undefined} />
            </label>
          </div>
          <div className="field">
            <label>
              {t.mapshareLabel}
              <input type="url" inputMode="url" autoComplete="off" value={mapshare} onChange={(event) => setMapshare(event.target.value)} placeholder="https://share.garmin.com/…"
                aria-invalid={failure?.field === "mapshare"} aria-describedby={failure?.field === "mapshare" ? "share-error" : undefined} />
            </label>
          </div>
          <p className="hint">{t.garminHint}</p>
          {failure && <p id="share-error" role="alert" className="field-error">{errorText(failure)}</p>}
          <div className="row">
            <button type="submit" className="button button-primary" data-tone="valide" disabled={sharing.busy}>{sharing.busy ? t.creating : t.create}</button>
            <button type="button" className="button button-quiet" data-tone="danger" onClick={() => setOpen(false)}>{t.cancel}</button>
          </div>
        </form>
      )}

      {share && (
        <>
          <p role="status" className="notice">
            {sharing.expired ? t.expiredStatus : share.state === "pause" ? t.pausedStatus : t.activeStatus(when(share.expiresAt))}
          </p>
          {!sharing.expired && (
            <>
              <p>{t.ready} {t.forwarded}</p>
              <div className="field">
                <label>
                  {t.linkLabel}
                  <input ref={linkInput} type="text" readOnly value={shareUrl(window.location.origin, share.token)} onFocus={(event) => event.currentTarget.select()} />
                </label>
              </div>
              <div className="row">
                <button type="button" className="button" onClick={() => void copy(shareUrl(window.location.origin, share.token))}>{t.copy}</button>
                {share.state === "actif"
                  ? <button type="button" className="button" data-tone="moyen" disabled={sharing.busy} onClick={() => void act(sharing.pause)}>{t.pause}</button>
                  : <button type="button" className="button button-primary" data-tone="valide" disabled={sharing.busy} onClick={() => void act(sharing.resume)}>{t.resume}</button>}
              </div>
              <p role="status" className="hint">{copied === "yes" ? t.copied : copied === "no" ? t.copyFailed : ""}</p>
              {share.state === "actif" && !live.track && <p className="notice notice-warn">{t.noTrack}</p>}
              {share.state === "actif" && live.track?.status === "stopped" && <p className="notice notice-warn">{t.trackStopped}</p>}
              {sharing.sendFailing && <p role="alert" className="notice notice-warn">{t.sendFailing}</p>}
            </>
          )}
          <div className="row">
            {!sharing.expired && <button type="button" className="button button-quiet" data-tone="danger" disabled={sharing.busy} onClick={() => void act(sharing.stop)}>{t.stop}</button>}
            <button type="button" className="button button-quiet" data-tone="danger" disabled={sharing.busy} onClick={() => void act(sharing.expired ? sharing.stop : sharing.revoke)}>{sharing.expired ? t.remove : t.revoke}</button>
          </div>
          <p className="hint">{t.stopHint}</p>
          {actionError && <p role="alert" className="notice notice-warn">{t.actionFailed}</p>}
        </>
      )}
    </section>
  );
}

/**
 * Toujours monté (quand les comptes sont allumés) : l'envoi des points continue même si l'onglet Trace est fermé.
 * Le panneau ne s'affiche que sur l'onglet Trace, avec le suivi GPS déplié ; un lien ouvert ne se replie jamais.
 */
export function ShareSection({ live, visible, unfolded }: { live: LiveTrack; visible: boolean; unfolded: boolean }) {
  const sharing = useLiveShare(live);
  return visible ? <SharePanel live={live} sharing={sharing} hidden={!unfolded && !sharing.share} /> : null;
}
