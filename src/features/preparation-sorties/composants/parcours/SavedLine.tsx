"use client";

import { fr } from "@/shared/i18n/fr";
import { useParcours } from "./PrepContext";

const clock = (iso: string) => {
  const date = new Date(iso);
  return `${date.getHours()} h ${String(date.getMinutes()).padStart(2, "0")}`;
};

/** Où la préparation est gardée ; un échec se dit sans rien effacer. L'heure ne s'écrit que si l'écriture est à jour. */
export function SavedLine() {
  const { outing, savedAt, failed } = useParcours();
  if (failed) return <p role="alert" className="field-error">{fr.prepare.saveFailed}</p>;
  // La ligne tient sa place avant d'être écrite : sinon la page glisse sous le doigt à l'enregistrement.
  return outing ? <p className="prep-saved">{savedAt && savedAt === outing.savedAt ? fr.prepare.savedAt(clock(savedAt)) : ""}</p> : null;
}
