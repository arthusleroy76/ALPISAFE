import { useSyncExternalStore } from "react";

const never = () => () => {};

/** Faux au rendu serveur et sans JavaScript : un bouton n'est offert que s'il peut répondre. */
export const useHydrated = () => useSyncExternalStore(never, () => true, () => false);
