import { useEffect, useState } from "react";

/**
 * L'heure de l'appareil, relue chaque minute par défaut : une information vieillit pendant qu'on la regarde.
 * Valeur fixe (0) côté serveur (rendu prérendu, sans `window`) : `Date.now()` n'y est jamais lu.
 */
export function useNow(periodMs = 60_000) {
  const [now, setNow] = useState(() => (typeof window === "undefined" ? 0 : Date.now()));
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), periodMs);
    return () => clearInterval(timer);
  }, [periodMs]);
  return now;
}
