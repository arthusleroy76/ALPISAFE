import { nightPalette } from "@/ui/styles/directions";
import { ACTIVE_DIRECTION } from "@/ui/styles/tokens";

/** Couleurs de la scène de nuit : encre et rouge des tokens, lumières froides propres à l'illustration. */
export function sceneColors() {
  const { thread, bg } = nightPalette(ACTIVE_DIRECTION);
  return {
    thread,
    void: bg,
    /** Roche à l'ombre, roche éclairée par la lune, neige, arêtes et courbes de niveau. */
    rock: "#05080c",
    moon: "#253446",
    snow: "#7f95ad",
    rim: "#5f86b4",
    contour: "#8fb6dc",
    dust: "#c9d9ee",
    /** Météo illustrative : éclair, nuages (ombre et bord éclairé), pluie. */
    flash: "#d8e8ff",
    cloud: "#0d1420",
    cloudLit: "#3a4d68",
    rain: "#a9c3e4",
    /** Soleil : horizon et ciel rosé quand il est bas, disque doré puis blanc, bleu discret en journée. */
    dawnHorizon: "#ff9a5c",
    dawnSky: "#8a456e",
    sun: "#ffd29a",
    noon: "#fff1da",
    day: "#4a6f9e",
    dawnLight: "#c9743f",
    /** Mer de nuages à l'ombre et dorée par le soleil. */
    sea: "#56698a",
    seaLit: "#efb596",
  };
}

export type SceneColors = ReturnType<typeof sceneColors>;
