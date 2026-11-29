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
  };
}

export type SceneColors = ReturnType<typeof sceneColors>;
