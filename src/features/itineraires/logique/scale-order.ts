/**
 * Échelles de cotation filtrables dans « Préparer » et sur l'ancienne carte, chacune avec son ordre propre : jamais de conversion entre elles.
 * À part de `grade-scales.ts` pour n'arriver qu'avec le filtre. Textes et ordres relus le 30/12/2026 (avis `mountain-expert`).
 */
import type { GradeOrder } from "./filters";
import { GRADE_SCALES } from "./grade-scales";

/** `other` : une indication qui n'est pas une difficulté. */
export type ScaleEntry = { name: string; meaning: string; values: string[]; group: "difficulty" | "other" };

const OTHERS = ["engagement", "risques objectifs", "équipement en place", "exposition, rocher", "exposition, ski", "exposition, randonnée et VTT"];

export const SCALES: Record<string, ScaleEntry> = {
  ...Object.fromEntries(Object.entries(GRADE_SCALES).map(([key, { name, meaning, values }]): [string, ScaleEntry] => [key, { name, meaning, values, group: OTHERS.includes(key) ? "other" : "difficulty" }])),
  "piste:difficulty (OpenStreetMap)": {
    name: "Ski de randonnée (OpenStreetMap)", meaning: "Ski de randonnée noté dans OpenStreetMap, de novice à extreme.",
    values: ["novice", "easy", "intermediate", "advanced", "expert", "freeride", "extreme"], group: "difficulty",
  },
  "via_ferrata_scale (OpenStreetMap)": {
    name: "Via ferrata (OpenStreetMap)", meaning: "Échelle OpenStreetMap de 0 à 6, différente des K.",
    values: ["0", "1", "2", "3", "4", "5", "6"].flatMap((grade) => [`${grade}-`, grade, `${grade}+`]), group: "difficulty",
  },
  "niveau de randonnée selon le parc": {
    name: "Randonnée (selon le parc)", meaning: "De Très facile à Difficile, selon Chemins des Parcs, qui ne dit pas dans cette donnée ce que chaque niveau recouvre.",
    values: ["Très facile", "Facile", "Moyen", "Difficile"], group: "difficulty",
  },
};

const rank = (scale: string, value: string): number => (Object.hasOwn(SCALES, scale) ? SCALES[scale].values.indexOf(value.trim().replace(/[−–—]/g, "-")) : -1);

/** Une valeur hors de la liste n'a pas de rang : elle ne passe aucune borne et compte comme non cotée. */
export const GRADE_ORDER: GradeOrder = {
  compare: (scale, a, b) => rank(scale, a) - rank(scale, b),
  ranked: (scale, value) => rank(scale, value) >= 0,
};
