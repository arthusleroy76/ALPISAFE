import { useEffect, useRef } from "react";

/**
 * À poser sur un `<select>` dessiné par le serveur. Choisie avant l'arrivée des scripts, une valeur reste affichée sans que
 * React l'ait su : l'événement manqué est rejoué.
 */
export function useEarlyChoice() {
  const list = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    // Après l'effet : `onChange` peut appeler flushSync, que React refuse pendant un effet.
    queueMicrotask(() => {
      if (list.current?.value) list.current.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }, []);
  return list;
}
