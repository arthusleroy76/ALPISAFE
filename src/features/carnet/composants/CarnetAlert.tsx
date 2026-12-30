"use client";

import { useRouter } from "next/navigation";
import { AlertDetail } from "@/features/alertes/composants/AlertDetail";
import { keepKeyboard } from "@/features/alertes/composants/follow-focus";
import { setFollow, stopFollow, useFollows } from "@/features/alertes/donnees/follow-store";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

/** Ce qui a changé, sous la sortie suivie. */
export function CarnetAlert({ outing }: { outing: SavedOuting }) {
  const router = useRouter();
  const entry = useFollows()[outing.id];
  // Le suivi s'arrête de lui-même pour une sortie faite ou annulée.
  if (outing.status === "faite" || outing.status === "annulee" || !entry?.alert) return null;
  return (
    <div id={`suivi-${outing.id}`} className="carnet-follow" tabIndex={-1}>
      <AlertDetail
        entry={entry} onOpen={() => router.push(prepHref(outing.prep?.step ?? "lieu", outing.id))}
        onDismiss={() => keepKeyboard(outing.id, () => setFollow(outing.id, { ...entry, alert: null }))}
        onStop={() => keepKeyboard(outing.id, () => stopFollow(outing.id))}
      />
    </div>
  );
}
