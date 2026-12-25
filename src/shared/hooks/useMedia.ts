"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Les largeurs où le parcours change de disposition ; les mêmes que dans `preparer.css`. */
export const SIDE_PANEL = "(min-width: 768px)";
export const WIDE_BAR = "(min-width: 1200px)";

export function useMedia(query: string): boolean {
  const subscribe = useCallback((notify: () => void) => {
    const media = window.matchMedia(query);
    media.addEventListener("change", notify);
    return () => media.removeEventListener("change", notify);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}
