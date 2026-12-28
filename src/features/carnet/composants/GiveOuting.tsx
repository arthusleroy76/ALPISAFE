"use client";

import { useState } from "react";
import { AgendaAdd } from "@/features/agenda/composants/AgendaAdd";
import { agendaOf, writeGiven } from "@/features/carnet/logique/donner";
import { newOutingId } from "@/features/preparation-sorties/donnees/outing-store";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frDonner as t } from "@/shared/i18n/fr-donner";
import { canShareFile, downloadFile } from "@/shared/stockage/files";

/** La sortie vers quelqu'un (un fichier) et vers l'agenda. Chargé à la demande. */
export default function GiveOuting({ outing }: { outing: SavedOuting }) {
  const [said, setSaid] = useState<"given" | "failed" | null>(null);
  const event = agendaOf(outing, localDay(new Date()), window.location.origin);

  const give = async () => {
    setSaid(null);
    try {
      const { name, text } = writeGiven(outing, newOutingId(), new Date());
      const file = new File([text], name, { type: "application/json" });
      if (canShareFile(file)) await navigator.share({ title: outing.title, files: [file] });
      else {
        downloadFile(file);
        setSaid("given");
      }
    } catch (error) {
      // Fermer le menu de partage n'est pas un échec.
      if ((error as Error).name === "AbortError") return;
      console.warn("Préparation non donnée", error);
      setSaid("failed");
    }
  };

  return (
    <div className="stack">
      <p><button type="button" className="button" onClick={() => void give()} aria-label={t.giveFor(outing.title)}>{t.give}</button></p>
      <p className="hint">{t.holds}</p>
      <p role="status" className={said === "given" ? "hint" : "sr-only"}>{said === "given" ? t.given : ""}</p>
      {said === "failed" && <p role="alert" className="notice notice-warn">{t.failed}</p>}
      {event && <AgendaAdd event={event} />}
    </div>
  );
}
