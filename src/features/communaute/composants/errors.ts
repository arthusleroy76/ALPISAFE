import type { Missing } from "@/features/communaute/logique/observation";

export const errorId = (missing: Missing) => `obs-manque-${missing}`;

/** L'identifiant du message, si ce manque vient d'être refusé. */
export type ErrorOf = (missing: Missing) => string | undefined;
