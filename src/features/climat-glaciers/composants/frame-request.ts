import type { Bounds } from "@/shared/trace/stats";

/** Le tableau est rendu au serveur, la carte à part : le nom choisi lui parvient par cet événement de la page. */
export const FRAME_EVENT = "alpisafe:cadrer-glacier";

export type FramedGlacier = { id: string; name: string; bounds: Bounds };

export const askFrame = (glacier: FramedGlacier) => window.dispatchEvent(new CustomEvent<FramedGlacier>(FRAME_EVENT, { detail: glacier }));

/** Le bouton du nom dans le tableau, pour y revenir depuis la carte. */
export const rowButtonId = (id: string) => `glacier-${id}`;
