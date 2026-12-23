"use client";

import { resume } from "@/domain/prepare/draft";
import { fr } from "@/i18n/fr";
import { useParcours } from "./PrepContext";

const t = fr.prepare.status;

/** Une sortie reportée ou annulée le dit en haut de chaque page. */
export function StatusBanner() {
  const { outing, update } = useParcours();
  if (!outing || outing.status === "preparation") return null;
  return (
    <div className="prep-status">
      <p>{t[outing.status]}</p>
      <button type="button" className="button" onClick={() => update(resume)}>{t.resume}</button>
    </div>
  );
}
