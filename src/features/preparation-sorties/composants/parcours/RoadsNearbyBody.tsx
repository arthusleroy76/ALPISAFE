"use client";

/** Chargé à la première ouverture du bloc : l'étape n'en porte pas le poids avant. */
import Link from "next/link";
import RoutesSection from "@/features/routes-et-cols/composants/RoutesSection";
import { useRoads } from "@/features/routes-et-cols/composants/useRoads";
import type { SearchFrom } from "@/features/parkings/logique/search-point";
import { frParkings } from "@/shared/i18n/fr-parkings";
import { frRoutesPrep as t } from "@/shared/i18n/fr-routes";

export default function RoadsNearbyBody({ from, placeHref }: {
  from: Exclude<SearchFrom, { kind: "waiting" }>;
  /** La page Lieu, recherche ouverte. */
  placeHref: string;
}) {
  const roads = useRoads();
  return (
    <>
      {from.kind === "place" && (from.unreadable
        ? <><p className="notice notice-warn">{frParkings.prep.unreadable}</p><p>{t.otherSide}</p></>
        : <p>{t.noTrack} {t.otherSide}</p>)}
      {from.kind === "place" && from.massif && (
        <>
          <p>{t.massif}</p>
          <p className="prep-links"><Link href={placeHref}>{frParkings.prep.choosePlace}</Link></p>
        </>
      )}
      <RoutesSection roads={roads} point={from.point} origin={from.kind} />
    </>
  );
}
