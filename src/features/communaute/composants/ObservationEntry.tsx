"use client";

/** Point d'entrée posé sur d'autres écrans : un lien. Le rappel n'est chargé que si le carnet n'est pas vide. */
import dynamic from "next/dynamic";
import Link from "next/link";
import type { RecallProps } from "./Recall";
import { CARNET_WITNESS, observationHref } from "@/features/communaute/logique/entree";
import { observationEntryTexts } from "@/shared/i18n/fr-observations-entree";
import { useStoredValue } from "@/shared/stockage/browser-store";

const Recall = dynamic(() => import("./Recall"), { ssr: false, loading: () => null });
const counted = (raw: string | null) => Number(raw) || 0;

export function ObservationEntry({ point, recall }: { point?: { lat: number; lng: number } | null; recall?: RecallProps | null }) {
  const [kept] = useStoredValue(CARNET_WITNESS, counted);
  return (
    <>
      {recall && kept > 0 && <Recall {...recall} />}
      {/* Sans préchargement : un visiteur qui n'y va pas ne télécharge rien. */}
      <p><Link className="button button-quiet" data-tone="valide" href={observationHref(point)} prefetch={false}>{observationEntryTexts.add}</Link></p>
    </>
  );
}
