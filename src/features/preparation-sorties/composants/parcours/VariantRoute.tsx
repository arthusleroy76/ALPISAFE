"use client";

/** Poser un itinéraire trouvé en ligne à côté de la trace jointe, à l'étape Lieu et date. */
import { useEffect, useRef } from "react";
import Link from "next/link";
import { routeToGpx } from "@/features/itineraires/logique/route-gpx";
import { stillBeside, variantLosses } from "@/features/preparation-sorties/logique/parcours/variant";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { variantTexts as t } from "@/shared/i18n/fr-variante";
import type { TrackSegment } from "@/shared/gpx/types";
import { providers } from "@/shared/providers";
import { trackBounds, type Bounds } from "@/shared/trace/stats";
import { routeFileName } from "@/shared/validation/links";
import { Segmented } from "@/ui/composants/Segmented";

type Details = Parameters<typeof routeToGpx>[0];
/** `name` à `null` : rien n'a été posé, `said` dit pourquoi ou reste vide. */
export type Posed = { said: string; name: string | null; /** Les deux traces, à montrer une fois. */ bounds?: Bounds };

/** La dernière réponse amenée à l'écran : le choix change de place selon la liste, sans la ramener à nouveau. */
let shown: Posed | null = null;

export function VariantChoice({ value, onChange, posed, id }: { value: boolean; onChange: (asVariant: boolean) => void; posed: Posed | null; id: string }) {
  const status = useRef<HTMLParagraphElement>(null);
  // La ligne touchée peut être loin sous la réponse.
  useEffect(() => {
    if (!posed?.said || posed === shown) return;
    shown = posed;
    status.current?.focus({ preventScroll: true });
    status.current?.scrollIntoView({ block: "center" });
  }, [posed]);
  return (
    <div className="stack">
      <p className="hint" aria-hidden="true">{t.asLegend}</p>
      <Segmented<"main" | "variant">
        legend={t.asLegend} value={value ? "variant" : "main"}
        options={[{ value: "main", label: t.asMain }, { value: "variant", label: t.asVariant }]} onChange={(next) => onChange(next === "variant")}
      />
      <p ref={status} role="status" tabIndex={-1} className={posed?.said ? "notice" : "sr-only"}>{posed?.said}</p>
      {posed?.name && <p><Link className="link-action" href={prepHref("organisation", id)}>{t.compare}</Link></p>}
    </div>
  );
}

/**
 * `asked` est la sortie du clic et `main` les segments de sa trace ; `current` la relit telle qu'elle est ; `wanted`
 * dit que la demande vaut encore. Rien n'est posé si la trace ou la sortie a changé pendant la lecture, ni sans tracé.
 */
export async function poseVariant(details: Details, { asked, main, current, wanted, update }: {
  asked: SavedOuting;
  main: TrackSegment[];
  current: () => SavedOuting | null;
  wanted: () => boolean;
  update: (edit: (now: SavedOuting) => SavedOuting) => void;
}): Promise<Posed> {
  if (details.segments.every((line) => line.length < 2)) return { said: t.noTrack, name: null };
  const { elevateLines } = await import("@/features/carte/relief/terrain-sampler");
  const relief = await elevateLines(details.segments, providers.terrain);
  const text = routeToGpx(details, localDay(new Date()), relief.status === "ok" || relief.status === "incomplete" ? relief.elevations : undefined);
  const now = current();
  if (!wanted() || !stillBeside(asked, now)) return { said: t.changed, name: null };
  const losses = variantLosses(now);
  if (losses.length && !window.confirm(t.replaceConfirm(losses))) return { said: "", name: null };
  update((latest) => (stillBeside(asked, latest) ? { ...latest, variant: { fileName: routeFileName(details.source, details.id), text } } : latest));
  const beside = details.segments.map((points) => ({ source: "track" as const, name: null, points: points.map((point) => ({ ...point, ele: null, time: null })) }));
  return { said: t.posed(details.name), name: details.name, bounds: trackBounds([...main, ...beside]) ?? undefined };
}
