import { useEffect, useState } from "react";

/** L'heure de l'appareil, relue chaque minute : une information vieillit pendant qu'on la regarde. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
