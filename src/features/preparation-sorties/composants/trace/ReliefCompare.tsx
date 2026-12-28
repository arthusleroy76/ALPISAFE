"use client";

import { useCallback, useEffect, useState } from "react";
import { elevateLines, type LinesReliefResult } from "@/features/carte/relief/terrain-sampler";
import { buildGpx } from "@/features/preparation-sorties/logique/sortie/export-gpx";
import { GPX_LIMITS } from "@/shared/gpx/parse";
import type { ParsedGpx } from "@/shared/gpx/types";
import { frRelief as t } from "@/shared/i18n/fr-relief";
import { providers } from "@/shared/providers";
import { compareAltitudes, withFileAltitudes, withReliefAltitudes } from "@/shared/trace/compare-relief";
import type { TrackStats } from "@/shared/trace/stats";
import { Segmented } from "@/ui/composants/Segmented";

type Read = { result: LinesReliefResult; day: string };

/** Chargé au premier clic sur « Comparer avec le relief ». `onApply` reçoit le GPX avec les altitudes choisies. */
export function ReliefCompare({ gpx, stats, onApply }: { gpx: ParsedGpx; stats: TrackStats; onApply: (text: string) => void }) {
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
  const usesRelief = gpx.altitudes === "relief";

  const choose = (choice: "fichier" | "relief") => {
    const next = choice === "fichier" ? withFileAltitudes(gpx) : withReliefAltitudes(gpx, elevations!);
    const text = buildGpx({ name: next.name, gpx: next, checkpoints: [] });
    const fits = new TextEncoder().encode(text).length <= GPX_LIMITS.maxBytes;
    setTooHeavy(!fits);
    if (fits) onApply(text);
  };
  const retry = (
    <button type="button" className="button" onClick={() => { setRead(null); load(); }}>{t.retry}</button>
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
      {comparison?.interval && <p>{t.interval(comparison.interval)}</p>}
      {relief && (
        <>
          {relief.climb && <p className="notice">{t.noRule}</p>}
          <p className="notice">{t.model(stats.ascentThresholdM)}</p>
          {relief.climb && <p className="notice">{t.notRoute}</p>}
          <p className="hint">{t.source(read!.day)} <a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">{t.attribution}</a></p>
        </>
      )}
      {(relief || usesRelief) && (
        <>
          <Segmented
            legend={t.choice} value={usesRelief ? "relief" : "fichier"} onChange={choose}
            options={[{ value: "fichier", label: t.fromFile }, { value: "relief", label: t.fromRelief, disabled: !relief && !usesRelief }]}
          />
          <p className="hint">{t.used(usesRelief)}</p>
        </>
      )}
      {tooHeavy && <p role="alert" className="notice notice-warn">{t.tooHeavy}</p>}
    </div>
  );
}
