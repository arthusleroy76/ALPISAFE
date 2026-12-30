"use client";

/** Chargé à la première ouverture du bloc : l'étape n'en porte pas le poids avant. */
import Link from "next/link";
import { useEffect, useEffectEvent } from "react";
import { SkiSection } from "@/features/domaines-skiables/composants/SkiSection";
import { useSki } from "@/features/domaines-skiables/composants/useSki";
import { skiPoint, type LngLat, type SkiArea } from "@/features/domaines-skiables/logique/areas";
import type { SearchFrom } from "@/features/parkings/logique/search-point";
import { frParkings } from "@/shared/i18n/fr-parkings";
import { frSki as t } from "@/shared/i18n/fr-ski";

export type SkiOnMap = {
  onShow: (area: SkiArea) => void;
  onShowPistes: () => void;
  /** Les pistes de la réponse affichée, `null` sans réponse. */
  onAnswer: (pistes: LngLat[][] | null) => void;
};

export default function SkiNearbyBody({ from, placeHref, onShow, onShowPistes, onAnswer }: SkiOnMap & {
  from: Exclude<SearchFrom, { kind: "waiting" }>;
  /** La page Lieu, recherche ouverte. */
  placeHref: string;
}) {
  const ski = useSki();
  const pistes = ski.search.step === "found" ? ski.pistes : null;
  const report = useEffectEvent(onAnswer);
  useEffect(() => report(pistes), [pistes]);
  return (
    <>
      {from.kind === "place" && from.unreadable && <p className="notice notice-warn">{frParkings.prep.unreadable}</p>}
      {from.kind === "place" && !from.unreadable && !from.massif && <p>{t.noTrack}</p>}
      {from.kind === "place" && from.massif && (
        <>
          <p>{t.massif}</p>
          <p className="prep-links"><Link href={placeHref}>{frParkings.prep.choosePlace}</Link></p>
        </>
      )}
      <SkiSection ski={ski} center={skiPoint(from.point)} origin={from.kind} onShow={onShow} onShowPistes={onShowPistes} />
    </>
  );
}
