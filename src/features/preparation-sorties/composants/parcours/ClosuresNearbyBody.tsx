"use client";

/** Chargé à la première ouverture du bloc : l'étape n'en porte pas le poids avant. */
import Link from "next/link";
import { useState } from "react";
import SwissClosures from "@/features/itineraires/composants/SwissClosures";
import { useClosures } from "@/features/itineraires/composants/useClosures";
import type { ParsedGpx } from "@/shared/gpx/types";
import { organisationTexts } from "@/shared/i18n/fr-organisation";
import { frClosures } from "@/shared/i18n/fr-traces";

export default function ClosuresNearbyBody({ track, unreadable, placeHref }: {
  /** `null` : pas de trace lisible. */
  track: ParsedGpx | null;
  unreadable: boolean;
  placeHref: string;
}) {
  const closures = useClosures();
  // La réponse est liée à ce tableau : une relecture de la même trace ne doit pas l'effacer.
  const [kept] = useState(track);
  if (!kept) {
    return (
      <>
        <p>{unreadable ? frClosures.prep.unreadable : frClosures.prep.none}</p>
        <p className="prep-links"><Link href={placeHref}>{organisationTexts.attachTrack}</Link></p>
      </>
    );
  }
  return (
    <SwissClosures
      closures={closures} search={kept.segments} lines={kept.segments.map((segment) => segment.points)}
      partial={!!(kept.origin?.cut || kept.origin?.gaps)} title="h3"
    />
  );
}
