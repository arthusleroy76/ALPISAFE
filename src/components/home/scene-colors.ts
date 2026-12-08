import { ACTIVE_DIRECTION, nightPalette } from "@/design/tokens";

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
  };
}

export type SceneColors = ReturnType<typeof sceneColors>;
