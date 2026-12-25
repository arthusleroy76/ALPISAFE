"use client";

import { useEffect, useState, type ComponentType } from "react";
import { FOLLOW_KEY } from "@/features/alertes/donnees/follow-store";

/**
 * Charge le code des alertes seulement quand l'appareil suit au moins une sortie : sinon la page ne paie rien.
 * Aucune demande réseau tant que rien n'est suivi.
 */
export function FollowAlertsLoader() {
  const [Alerts, setAlerts] = useState<ComponentType | null>(null);
  useEffect(() => {
    let followed = false;
    try {
      followed = !!localStorage.getItem(FOLLOW_KEY);
    } catch {
      return;
    }
    if (followed) void import("./FollowAlerts").then((module) => setAlerts(() => module.default));
  }, []);
  return Alerts ? <Alerts /> : null;
}
