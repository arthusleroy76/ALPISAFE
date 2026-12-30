"use client";

import { resume } from "@/features/preparation-sorties/logique/parcours/draft";
import { fr } from "@/shared/i18n/fr";
import { useParcours } from "./PrepContext";
import { focusShown } from "./Reasons";

const t = fr.prepare.status;

/** Une sortie reportée, annulée ou faite le dit en haut de chaque page. */
export function StatusBanner() {
  const { outing, update } = useParcours();
  const status = outing && outing.status !== "preparation" ? outing.status : null;
  const takeUp = () => {
    update(resume);
    focusShown(".prep-head h1");
  };
  // La zone reste dans la page, même vide : ce qui y arrive est annoncé.
  return (
    <div role="status" tabIndex={-1} className={status ? "prep-status" : "sr-only"}>
      {status && (
        <>
          <p>{t[status]}</p>
          <button type="button" className="button" data-tone={status === "faite" ? "moyen" : "valide"} onClick={takeUp}>{status === "faite" ? t.notDone : t.resume}</button>
        </>
      )}
    </div>
  );
}
