"use client";

import { fr } from "@/i18n/fr";
import { useParcours } from "./PrepContext";

const clock = (iso: string) => {
  const date = new Date(iso);
  return `${date.getHours()} h ${String(date.getMinutes()).padStart(2, "0")}`;
};

/** Où la préparation est gardée ; un échec se dit sans rien effacer. L'heure ne s'écrit que si l'écriture est à jour. */
export function SavedLine() {
  const { outing, savedAt, failed } = useParcours();
  if (failed) return <p role="alert" className="field-error">{fr.prepare.saveFailed}</p>;
  return savedAt ? <p className="prep-saved">{savedAt === outing?.savedAt ? fr.prepare.savedAt(clock(savedAt)) : ""}</p> : null;
}
