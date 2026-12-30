"use client";

/** Chargé à la première ouverture du bloc : l'étape n'en porte pas le poids avant. */
import Link from "next/link";
import { useState } from "react";
import ZonesSection from "@/features/zones-protegees/composants/ZonesSection";
import { useZones } from "@/features/zones-protegees/composants/useZones";
import type { Segments } from "@/features/zones-protegees/logique/geometry";
import { organisationTexts } from "@/shared/i18n/fr-organisation";
import { frZones } from "@/shared/i18n/fr-zones";
import type { MapMark } from "./usePrepMap";

export default function ZonesNearbyBody({ segments, unreadable, placeHref, onMark }: {
  /** `null` : pas de trace lisible. */
  segments: Segments | null;
  unreadable: boolean;
  placeHref: string;
  onMark: (mark: MapMark) => void;
}) {
  const zones = useZones();
  // La réponse est liée à ce tableau : une relecture de la même trace ne doit pas l'effacer.
  const [kept] = useState(segments);
  if (!kept) {
    return (
      <>
        <p>{unreadable ? frZones.prep.unreadable : frZones.prep.none}</p>
        <p className="prep-links"><Link href={placeHref}>{organisationTexts.attachTrack}</Link></p>
      </>
    );
  }
  return <ZonesSection zones={zones} segments={kept} onShow={({ at: [lng, lat], name }) => onMark({ lat, lng, name: name ?? frZones.unnamed })} />;
}
