"use client";

import { useEffect, useState, type ComponentType } from "react";
import { useFollows } from "@/features/alertes/donnees/follow-store";

/**
 * Charge le code des alertes seulement quand l'appareil suit au moins une sortie : sinon la page ne paie rien.
 * Aucune demande réseau tant que rien n'est suivi.
 */
export function FollowAlertsLoader() {
  const [Alerts, setAlerts] = useState<ComponentType | null>(null);
  // Le premier suivi noté sur la page le charge aussi : une sortie modifiée ensuite repart sans recharger.
  const followed = Object.keys(useFollows()).length > 0;
  useEffect(() => {
    if (followed) void import("./FollowAlerts").then((module) => setAlerts(() => module.default));
  }, [followed]);
  return Alerts ? <Alerts /> : null;
}
