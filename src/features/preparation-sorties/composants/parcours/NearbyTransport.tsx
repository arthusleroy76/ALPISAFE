"use client";

/** Chargé à la première ouverture du bloc : l'étape n'en porte pas le poids avant. */
import Link from "next/link";
import ParkingsSection from "@/features/parkings/composants/ParkingsSection";
import { useParkings } from "@/features/parkings/composants/useParkings";
import type { SearchFrom } from "@/features/parkings/logique/search-point";
import { frParkings } from "@/shared/i18n/fr-parkings";
import { frStops } from "@/shared/i18n/fr-arrets";
import type { MapMark } from "./usePrepMap";

const t = frParkings.prep;

export default function NearbyTransport({ from, placeHref, outingDate, onMark }: {
  from: Exclude<SearchFrom, { kind: "waiting" }>;
  /** La page Lieu, recherche ouverte. */
  placeHref: string;
  outingDate: string;
  onMark: (mark: MapMark) => void;
}) {
  const parkings = useParkings();
  const show = (fallback: string) => ({ lat, lng, name }: { lat: number; lng: number; name: string | null }) => onMark({ lat, lng, name: name ?? fallback });
  return (
    <>
      {from.kind === "place" && from.unreadable && <p className="notice notice-warn">{t.unreadable}</p>}
      {from.kind === "place" && from.massif && (
        <>
          <p>{t.massif}</p>
          <p className="prep-links"><Link className="link-action" href={placeHref}>{t.choosePlace}</Link></p>
        </>
      )}
      <ParkingsSection parkings={parkings} origin={from.kind} point={from.point} outingDate={outingDate} onShow={show(frParkings.unnamed)} onShowStop={show(frStops.unnamed)} />
    </>
  );
}
