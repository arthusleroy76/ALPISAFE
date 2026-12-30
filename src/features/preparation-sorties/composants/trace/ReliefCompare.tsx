"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { elevateLines, type LinesReliefResult } from "@/features/carte/relief/terrain-sampler";
import { ACCOUNT_OUTING_MAX_BYTES } from "@/features/comptes/logique/outings";
import { GPX_LIMITS } from "@/shared/gpx/parse";
import { dropReliefBlock, readReliefBlock, withReliefBlock } from "@/shared/gpx/relief-block";
import type { ParsedGpx } from "@/shared/gpx/types";
import { frRelief as t } from "@/shared/i18n/fr-relief";
import { providers } from "@/shared/providers";
import { compareAltitudes } from "@/shared/trace/compare-relief";
import type { TrackStats } from "@/shared/trace/stats";
import { Segmented } from "@/ui/composants/Segmented";

type Read = { result: LinesReliefResult; day: string };

/** Ce que le reste d'une sortie (préparation, listes) pèse au plus dans les cas courants. */
const OUTING_REST_BYTES = 50_000;
const bytesOf = (text: string) => new TextEncoder().encode(text).length;

type Props = {
  gpx: ParsedGpx;
  stats: TrackStats;
  /** Le GPX gardé avec la sortie, et celui de sa variante. */
  text: string;
  variantText?: string;
  onApply: (text: string) => void;
  /** Dans « Préparer », qui enregistre tout seul et a une étape Repli. */
  inPrep?: boolean;
};

/** Chargé au premier clic sur « Comparer avec le relief ». `onApply` reçoit le GPX avec les altitudes choisies. */
export function ReliefCompare({ gpx, stats, text, variantText = "", onApply, inPrep = false }: Props) {
  const [read, setRead] = useState<Read | null>(null);
  const [tooHeavy, setTooHeavy] = useState(false);
  // Les points ne changent pas quand on change d'altitudes : la lecture reste la même.
  const [lines] = useState(() => gpx.segments.map((segment) => segment.points));
  const load = useCallback(() => {
    void elevateLines(lines, providers.terrain).then((result) => setRead({ result, day: new Date().toLocaleDateString("fr-FR") }));
  }, [lines]);
  useEffect(load, [load]);

  const elevations = read && "elevations" in read.result ? read.result.elevations : null;
  const comparison = elevations && compareAltitudes(gpx.segments, elevations);
  const relief = comparison?.relief.status === "read" ? comparison.relief : null;
  // Lu dans le texte : une grosse trace est relue hors du fil principal, `gpx` a un temps de retard.
  const usesRelief = useMemo(() => readReliefBlock(text, gpx.segments) !== null, [text, gpx]);

  const reliefText = elevations && relief ? withReliefBlock(text, gpx.segments, elevations) : null;
  // La taille compte en JSON, comme dans le compte ; dite avant le choix.
  const tooBigForAccount = bytesOf(JSON.stringify([reliefText ?? text, variantText])) + OUTING_REST_BYTES > ACCOUNT_OUTING_MAX_BYTES;

  const choose = (choice: "fichier" | "relief") => {
    const next = choice === "fichier" ? dropReliefBlock(text) : reliefText!;
    const fits = bytesOf(next) <= GPX_LIMITS.maxBytes;
    setTooHeavy(!fits);
    if (fits) onApply(next);
  };
  const retry = (
    <button type="button" className="button" data-tone="moyen" onClick={() => { setRead(null); load(); }}>{t.retry}</button>
  );

  return (
    <div className="stack" role="region" aria-label={t.region}>
      {!read && <p role="status" className="hint">{t.loading}</p>}
      {read?.result.status === "too-wide" && <p role="alert" className="notice notice-warn">{t.tooWide}</p>}
      {(read?.result.status === "failed" || (comparison?.relief.status === "unread" && comparison.relief.missing === comparison.points)) && (
        <><p role="alert" className="notice notice-warn">{t.offline}</p>{retry}</>
      )}
      {comparison?.relief.status === "unread" && comparison.relief.missing < comparison.points && (
        <><p role="alert" className="notice notice-warn">{t.unread(comparison.relief.missing, comparison.points)}</p>{retry}</>
      )}
      {comparison && relief && (
        <>
          {comparison.file === "absent" && <p className="notice">{t.absent}</p>}
          {comparison.file === "zeros" && <p className="notice">{t.zeros}</p>}
          {comparison.file === "partial" && <p className="notice">{t.partial(comparison.missingFile, comparison.points)}</p>}
          {relief.climb ? (
            <>
              <p>{t.climb("positif", relief.climb.file.ascentM, relief.climb.relief.ascentM)}</p>
              <p>{t.climb("négatif", relief.climb.file.descentM, relief.climb.relief.descentM)}</p>
            </>
          ) : <p>{t.reliefOnly(relief.all.ascentM, relief.all.descentM)}</p>}
          {relief.maxGap && <p>{t.maxGap(relief.maxGap)}</p>}
        </>
      )}
      {comparison?.interval && <p>{t.interval(comparison.interval)}{gpx.segments.length > 1 && ` ${t.cuts}`}</p>}
      {relief && (
        <>
          {relief.climb && <p className="notice">{t.noRule}</p>}
          <p className="notice">{t.model(stats.ascentThresholdM)}</p>
          {comparison!.file === "absent" && <p className="notice">{t.sparse}</p>}
          {relief.climb && <p className="notice">{t.notRoute}</p>}
          <p className="hint">{t.source(read!.day)} <a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">{t.attribution}</a></p>
        </>
      )}
      {(relief || usesRelief) && (
        <>
          {tooBigForAccount && <p className="notice notice-warn">{t.accountTooBig}</p>}
          <Segmented
            legend={t.choice} value={usesRelief ? "relief" : "fichier"} onChange={choose}
            options={[{ value: "fichier", label: t.fromFile }, { value: "relief", label: t.fromRelief, disabled: !relief && !usesRelief }]}
          />
          <p className="hint">{comparison?.file === "absent" && !usesRelief ? t.absentKept : t.used(usesRelief, inPrep)}</p>
        </>
      )}
      {tooHeavy && <p role="alert" className="notice notice-warn">{t.tooHeavy}</p>}
    </div>
  );
}
