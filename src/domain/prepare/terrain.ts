import type { TerrainNote } from "./prep";

/** Les retours de terrain sur la ligne du temps : le plus récent en haut, les dates d'observation inconnues en bas. */
export const terrainTimeline = (notes: TerrainNote[]): TerrainNote[] =>
  notes.filter((note) => note.kind === "terrain").sort((a, b) => b.observedOn.localeCompare(a.observedOn));
