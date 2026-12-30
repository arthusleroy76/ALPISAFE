"use client";

import { useState } from "react";
import { useParcours } from "@/features/preparation-sorties/composants/parcours/PrepContext";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frProgramme } from "@/shared/i18n/fr-programme";
import { downloadFile } from "@/shared/stockage/files";
import { backBeforeStart, buildProgramme, CONTACT_NAME_MAX, encodeProgramme, lastDay, LONG_LINK, PHONE_MAX, programmeText } from "../logique/programme";

const t = frProgramme.share;

/** Retour, personne à prévenir et cases restent dans l'écran : le téléphone d'un tiers n'entre pas dans la sortie. */
export function ShareProgramme({ outing }: { outing: SavedOuting }) {
  const { now } = useParcours();
  const [backDay, setBackDay] = useState<string | null>(null);
  const [backTime, setBackTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [withPeople, setWithPeople] = useState(false);
  const [withKit, setWithKit] = useState(true);
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState("");

  const day = backDay ?? lastDay(outing.details.date, parseDays(outing.details.days) ?? 1);
  const programmeAt = (madeAt: number) => buildProgramme(outing, { madeAt, back: { day, time: backTime }, contact: { name, phone }, withPeople, withKit });
  const linkAt = (madeAt: number) => `${window.location.origin}/fr/programme#${encodeProgramme(programmeAt(madeAt))}`;
  const link = linkAt(now);
  const early = backBeforeStart(programmeAt(now));
  const canShare = typeof navigator.share === "function";

  const say = (said: string, toCopy = "") => {
    setMessage(said);
    setManual(toCopy);
  };
  const copy = async (value: string, done: string) => {
    try {
      await navigator.clipboard.writeText(value);
      say(done);
    } catch {
      say(t.copyFailed, value);
    }
  };
  const send = async () => {
    const url = linkAt(Date.now());
    if (!canShare) return copy(url, t.linkCopied);
    say("");
    try {
      await navigator.share({ title: outing.title, url });
    } catch (error) {
      // Menu refermé par la personne : rien à dire.
      if ((error as Error).name !== "AbortError") await copy(url, t.linkCopied);
    }
  };
  const gpx = async () => {
    say("");
    try {
      const [{ buildGpx, fileSlug }, { readGpxOffThread }, { makeGpxWorker }] = await Promise.all([
        import("@/features/preparation-sorties/logique/sortie/export-gpx"),
        import("@/shared/gpx/off-thread"),
        import("@/shared/gpx/gpx-worker"),
      ]);
      const track = await readGpxOffThread(outing.main!.text, makeGpxWorker);
      const content = buildGpx({ name: outing.title, gpx: track, checkpoints: outing.checkpoints });
      downloadFile(new File([content], `alpisafe-${fileSlug(outing.title)}.gpx`, { type: "application/gpx+xml" }));
    } catch (error) {
      console.warn("GPX impossible", error);
      say(t.gpxFailed);
    }
  };

  return (
    <section className="prep-share" aria-labelledby="prep-share">
      <h2 id="prep-share">{t.title}</h2>
      <div className="prep-share-fields" onChange={() => say("")}>
        <div className="field"><label>{t.backDay}<input type="date" value={day} onChange={(event) => setBackDay(event.target.value)} /></label></div>
        <div className="field"><label>{t.backTime}<input type="time" value={backTime} onChange={(event) => setBackTime(event.target.value)} /></label></div>
        <div className="field"><label>{t.contactName}<input type="text" autoComplete="off" maxLength={CONTACT_NAME_MAX} value={name} onChange={(event) => setName(event.target.value)} /></label></div>
        <div className="field"><label>{t.contactPhone}<input type="tel" autoComplete="off" maxLength={PHONE_MAX} value={phone} onChange={(event) => setPhone(event.target.value)} /></label></div>
        <ul className="prep-checks">
          {outing.details.participants.length > 0 && (
            <li><label><input type="checkbox" checked={withPeople} onChange={(event) => setWithPeople(event.target.checked)} /><span>{t.withPeople}</span></label></li>
          )}
          {outing.checklist.length > 0 && (
            <li><label><input type="checkbox" checked={withKit} onChange={(event) => setWithKit(event.target.checked)} /><span>{t.withKit}</span></label></li>
          )}
        </ul>
      </div>
      <p className="hint">{t.notice}</p>
      <p className="hint">{t.back}</p>
      {early && <p className="notice notice-warn">{t.early[early]}</p>}
      {link.length > LONG_LINK && <p className="notice notice-warn">{t.long}</p>}
      <div className="prep-share-actions">
        <button type="button" className="button button-primary" data-tone={canShare ? "valide" : undefined} onClick={() => void send()}>{canShare ? t.send : t.copyLink}</button>
        <button type="button" className="button" onClick={() => void copy(programmeText(programmeAt(Date.now())), t.textCopied)}>{t.copyText}</button>
        <a className="button" href={link} target="_blank" rel="noopener">{t.see}</a>
        {outing.main && <button type="button" className="button" onClick={() => void gpx()}>{t.gpx}</button>}
      </div>
      <p role="status" className="hint">{message}</p>
      {manual && <div className="field"><label>{t.manual}<textarea readOnly rows={6} autoFocus value={manual} onFocus={(event) => event.target.select()} /></label></div>}
    </section>
  );
}
