"use client";

import { useEffect, useId, useRef, useState } from "react";
import { More } from "@/ui/composants/More";
import type { BulletinSource } from "@/features/meteo-avalanches/avalanches/logique/crossing";
import { MASSIFS } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { formatDistance } from "@/shared/trace/format";
import { frAvalanche } from "@/shared/i18n/fr-avalanche";
import type { TrackCrossing } from "@/features/meteo-avalanches/avalanches/donnees/bulletin-crossing";
import { loadFrenchSource, type FrenchSource } from "@/features/meteo-avalanches/avalanches/donnees/bra-crossing";
import { providers } from "@/shared/providers";
import type { LoadedTrack } from "@/features/preparation-sorties/composants/trace/GpxPanel";
import type { Avalanche, ItalyAran } from "./useAvalanche";

const t = frAvalanche.bulletinCrossing;
const SOURCES = ["SLF (Suisse)", "Euregio (Tyrol, Haut-Adige, Trentin) et Carinthie", "Météo-France"] as const;
const dayFormat = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
/** `publishedAt` manquant : la date de rédaction est dite pour ce qu'elle est, jamais confondue avec une date de diffusion. */
const publishedLabel = (publishedAt: number | null, writtenAt: number | null) =>
  publishedAt !== null ? t.published(dayFormat.format(publishedAt)) : writtenAt !== null ? t.written(dayFormat.format(writtenAt)) : t.publishedUnknown;

type Props = { track: LoadedTrack; avalanche: Avalanche; euregio: Avalanche; italyAran: ItalyAran; onPortions: (portions: Array<Array<[number, number]>>) => void };

/** Croisement à la demande : le code de calcul n'est chargé qu'au clic. Aucune couleur de danger, aucun score. */
export function BulletinCrossing({ track, avalanche, euregio, italyAran, onPortions }: Props) {
  const [step, setStep] = useState<"idle" | "working">("idle");
  const [done, setDone] = useState<TrackCrossing | null>(null);
  const [massif, setMassif] = useState<number | null>(null);
  const [french, setFrench] = useState<FrenchSource | null>(null);
  // Une source sans réponse n'est pas une source sans bulletin : elles restent nommées à part.
  const [answered, setAnswered] = useState<{ read: string[]; silent: string[] }>({ read: [], silent: [] });
  const massifHintId = useId();

  // Sans ce panneau (autre onglet, autre trace), la surbrillance ne reste pas affichée sur un résultat qu'on ne lit plus.
  // La trace lue par ce panneau ; `null` une fois démonté : un croisement qui finit après ne dessine rien.
  const live = useRef<typeof track.gpx | null>(null);
  useEffect(() => {
    live.current = track.gpx;
    return () => {
      live.current = null;
      onPortions([]);
    };
  }, [track.gpx, onPortions]);

  const run = async () => {
    const gpx = track.gpx;
    setStep("working");
    // `undefined` : source coupée sur ce serveur, pas demandée. `null` : demandée, sans réponse.
    const [ch, eu, france, south] = await Promise.all([
      providers.avalanche.enabled ? (avalanche.shown ?? avalanche.ask()) : undefined,
      providers.euregio.enabled ? (euregio.shown ?? euregio.ask()) : undefined,
      massif === null ? null : loadFrenchSource(massif),
      import("@/features/meteo-avalanches/avalanches/donnees/italy-aran-crossing").then(({ loadItalyAranSources }) =>
        loadItalyAranSources(track.gpx, async (region) => italyAran(region).shown ?? italyAran(region).ask(), { aineva: providers.aineva.enabled, aran: providers.aran.enabled })),
    ]);
    setFrench(france);
    const states = [ch, eu, france?.status === "failed" ? null : france?.status === "ok" ? france : undefined];
    setAnswered({ read: [...SOURCES.filter((_, i) => states[i]), ...south.read], silent: [...SOURCES.filter((_, i) => states[i] === null), ...south.silent] });
    // Une source sans réponse n'entre pas ici : elle ne serait pas « sans bulletin ».
    const sources: BulletinSource[] = [
      ...(ch ? [{ name: SOURCES[0], bulletins: ch.bulletins }] : []), ...(eu ? [{ name: SOURCES[1], bulletins: eu.bulletins }] : []),
      ...south.sources, ...(france?.status === "ok" ? [france.source] : []),
    ];
    const { crossTrackWithBulletins } = await import("@/features/meteo-avalanches/avalanches/donnees/bulletin-crossing");
    const answer = await crossTrackWithBulletins(gpx, track.stats.distanceM, sources, providers.terrain);
    if (live.current !== gpx) return;
    // Le SLF et l'Euregio sont demandés quelle que soit la trace : seules les sources appelées parce qu'elle y passe sont dites sans bulletin.
    setDone({ ...answer, idle: answer.idle.filter((name) => south.read.includes(name)) });
    onPortions(answer.result.status === "ok" ? answer.result.portions.map((portion) => portion.points) : []);
    setStep("idle");
  };
  const clear = () => {
    setDone(null);
    setFrench(null);
    setAnswered({ read: [], silent: [] });
    onPortions([]);
  };

  const result = done?.result;
  return (
    <div className="stack" data-testid="bulletin-crossing">
      <p className="hint">{t.hint} <More label="Bulletins croisés">{t.how}</More></p>
      <div className="field">
        <label>
          <span>{t.massifLabel}</span>
          <select value={massif ?? ""} aria-describedby={massifHintId} onChange={(event) => setMassif(event.target.value ? Number(event.target.value) : null)}>
            <option value="">{t.massifNone}</option>
            {MASSIFS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
      </div>
      <p id={massifHintId} className="hint">{t.massifHint} <More>{t.massifSent}</More></p>
      <div className="row">
        <button type="button" className="button" disabled={step === "working"} onClick={() => void run()}>{done ? t.again : t.button}</button>
        {done && <button type="button" className="button button-quiet" data-tone="danger" onClick={clear}>{t.clear}</button>}
      </div>
      <p role="status" className="hint">{step === "working" ? t.working : ""}</p>
      {(french?.status === "none" || french?.status === "expired") && <p role="status" className="notice notice-warn">{french.status === "none" ? t.frenchNone : t.frenchExpired}</p>}
      {answered.silent.length > 0 && (
        <div className="stack">
          <p role="status" className="notice notice-warn">{t.silent(answered.silent.join(", "))} {t.read(answered.read.join(", "))} {t.incomplete}</p>
          <div className="row">
            <button type="button" className="button button-quiet" data-tone="moyen" disabled={step === "working"} onClick={() => void run()}>{t.retry}</button>
          </div>
        </div>
      )}
      {done && done.idle.length > 0 && <p role="status" className="notice notice-warn">{t.idle(done.idle.join(", "))}</p>}
      {result?.status === "failed" && <p role="alert" className="notice notice-warn">{t.failed}</p>}
      {result?.status === "no-bulletin" && <p role="status" className="notice notice-warn">{answered.silent.length > 0 ? t.nothingShown : t.noBulletin}</p>}
      {result?.status === "no-aspect" && <p role="status" className="notice notice-warn">{t.noAspect}</p>}
      {result?.status === "unreadable" && <p role="alert" className="notice notice-warn">{t.unreadable}</p>}
      {result?.status === "ok" && done && "resolutionM" in done && (
        <div className="stack">
          {result.used.map((used) => (
            <p key={`${used.source}-${used.id}`}><strong>{t.cited(publishedLabel(used.publishedAt, used.writtenAt), used.source)}</strong>{used.regions.length > 0 && <small> · {used.regions.join(", ")}</small>}</p>
          ))}
          {result.portions.length === 0
            ? <p role="status" className="notice">{t.noneFound}</p>
            : (
              <>
                <p role="status">{t.portions(result.portions.length)}</p>
                <ul>
                  {result.portions.map((portion, i) => (
                    <li key={i}>{t.portion(formatDistance(portion.fromM), formatDistance(portion.toM))} : {portion.problems.join(", ")}</li>
                  ))}
                </ul>
              </>
            )}
          {result.treelineHit && <p className="notice notice-warn">{t.treeline}</p>}
          {result.altitudeMissing && <p className="notice notice-warn">{t.altitudeMissing}</p>}
          <p className="notice notice-warn">{t.limit(done.resolutionM)}</p>
          <p className="hint">{t.notDanger}</p>
        </div>
      )}
    </div>
  );
}
