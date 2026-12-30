"use client";

import { useEffect } from "react";
import { fr } from "@/shared/i18n/fr";

const t = fr.offline;

/**
 * Sans réseau, Next peut avoir la page demandée en mémoire sans le code qui la dessine. Recharger rend alors la page
 * de repli du service worker, avec la préparation. En ligne, ou sans service worker, on le dit sans boucler.
 */
export default function PreparerError() {
  useEffect(() => {
    if (!navigator.onLine && navigator.serviceWorker?.controller) location.reload();
  }, []);

  return (
    <div className="prep-page">
      <p role="alert" className="notice notice-warn">{t.pageFailed}</p>
      <p><button type="button" className="button" data-tone="moyen" onClick={() => location.reload()}>{t.reload}</button></p>
    </div>
  );
}
