"use client";

/** Poser un itinéraire trouvé en ligne à côté de la trace jointe, à l'étape Lieu et date. */
import Link from "next/link";
import { routeToGpx } from "@/features/itineraires/logique/route-gpx";
import { variantHasWork } from "@/features/preparation-sorties/logique/parcours/variant";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { variantTexts as t } from "@/shared/i18n/fr-variante";
import { providers } from "@/shared/providers";
import { routeFileName } from "@/shared/validation/links";
import { Segmented } from "@/ui/composants/Segmented";

type Details = Parameters<typeof routeToGpx>[0];
/** `name` à `null` : rien n'a été posé, `said` dit pourquoi ou reste vide. */
export type Posed = { said: string; name: string | null };

export function VariantChoice({ value, onChange, posed, id }: { value: boolean; onChange: (asVariant: boolean) => void; posed: Posed | null; id: string }) {
  return (
    <div className="stack">
      <p className="hint" aria-hidden="true">{t.asLegend}</p>
      <Segmented<"main" | "variant">
        legend={t.asLegend} value={value ? "variant" : "main"}
        options={[{ value: "main", label: t.asMain }, { value: "variant", label: t.asVariant }]} onChange={(next) => onChange(next === "variant")}
      />
      <p role="status" className={posed?.said ? "notice" : "sr-only"}>{posed?.said}</p>
      {posed?.name && <p><Link className="link-action" href={prepHref("organisation", id)}>{t.compare}</Link></p>}
    </div>
  );
}

/**
 * `current` relit la sortie telle qu'elle est ; `wanted` dit que la demande vaut encore. Rien n'est posé si la trace
 * ou la sortie a changé pendant la lecture, ni sans tracé.
 */
export async function poseVariant(details: Details, { current, wanted, update }: {
  current: () => SavedOuting | null;
  wanted: () => boolean;
  update: (edit: (now: SavedOuting) => SavedOuting) => void;
}): Promise<Posed> {
  if (details.segments.every((line) => line.length < 2)) return { said: t.noTrack, name: null };
  const main = current()?.main?.text;
  const { elevateLines } = await import("@/features/carte/relief/terrain-sampler");
  const relief = await elevateLines(details.segments, providers.terrain);
  const text = routeToGpx(details, localDay(new Date()), relief.status === "ok" || relief.status === "incomplete" ? relief.elevations : undefined);
  const now = current();
  if (!wanted() || !main || now?.main?.text !== main) return { said: t.changed, name: null };
  if (now.variant && variantHasWork(now.variant) && !window.confirm(t.replaceConfirm)) return { said: "", name: null };
  update((latest) => (latest.main?.text === main ? { ...latest, variant: { fileName: routeFileName(details.source, details.id), text } } : latest));
  return { said: t.posed(details.name), name: details.name };
}
