import type { Bounds } from "@/shared/trace/stats";

/** Le tableau est rendu au serveur, la carte à part : le nom choisi lui parvient par cet événement de la page. */
export const FRAME_EVENT = "alpisafe:cadrer-glacier";

export const askFrame = (bounds: Bounds) => window.dispatchEvent(new CustomEvent<Bounds>(FRAME_EVENT, { detail: bounds }));
