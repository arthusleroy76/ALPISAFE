import { useSyncExternalStore } from "react";

const never = () => () => {};

/** Faux au rendu serveur, sans JavaScript et au premier rendu du navigateur : ce qui en dépend ne contredit jamais le HTML reçu. */
export const useHydrated = () => useSyncExternalStore(never, () => true, () => false);
