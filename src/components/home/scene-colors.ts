import { ACTIVE_DIRECTION, getDirection } from "@/design/tokens";

/** Couleurs de la scène 3D : celles de la carte, plus le fil rouge réservé à l'accueil. */
export function sceneColors(theme: "light" | "dark") {
  const { map, thread } = getDirection(ACTIVE_DIRECTION)[theme];
  return {
    dark: theme === "dark",
    land: map.land,
    wood: map.wood,
    forest: map.park,
    rock: map.rock,
    snow: map.glacier,
    contour: map.contour,
    contourStrong: map.contourStrong,
    shadow: map.shadow,
    highlight: map.highlight,
    haze: map.horizon,
    thread,
  };
}

export type SceneColors = ReturnType<typeof sceneColors>;
