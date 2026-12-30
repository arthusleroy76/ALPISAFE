/**
 * Les échelles de cotation que camptocamp écrit : ordre des degrés et sens du sigle en quelques mots, reformulés
 * d'après les articles d'aide de camptocamp (1201049, 188413, 107675, 106871, 133323, 131454, 106859, 922056),
 * lus le 23/12/2026. Textes relus le 30/12/2026 (avis `mountain-expert`). La clé est le nom d'échelle de `c2c.ts`. Une valeur inconnue n'est pas placée.
 */
import type { RATING_PATHS } from "@/ui/composants/RiskIcon";

export type GradeScale = { icon: keyof typeof RATING_PATHS; name: string; meaning: string; values: string[] };

const numbered = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);
const withPlus = (grades: string[]) => grades.flatMap((grade) => [grade, `${grade}+`]);
const ALPINE = ["F", "F+", ...["PD", "AD", "D", "TD"].flatMap((g) => [`${g}-`, g, `${g}+`]), "ED-", "ED", "ED+", "ED4", "ED5", "ED6", "ED7"];
const ROCK = ["2", "3a", "3b", "3c", "4a", "4b", "4c", ...[5, 6, 7, 8, 9].flatMap((n) => withPlus([`${n}a`, `${n}b`, `${n}c`]))];
const TOPONEIGE = [...[1, 2, 3, 4].flatMap((n) => [1, 2, 3].map((m) => `${n}.${m}`)), ...[1, 2, 3, 4, 5, 6].map((m) => `5.${m}`)];

export const GRADE_SCALES: Record<string, GradeScale> = {
  "cotation globale": { icon: "global", name: "Cotation globale", meaning: "Difficulté d’ensemble d’une course, de F (facile) à ED (extrêmement difficile), puis ED4 à ED7.", values: ALPINE },
  libre: { icon: "rock", name: "Escalade libre", meaning: "Passage le plus difficile en escalade libre.", values: ROCK },
  "libre obligatoire": { icon: "rock", name: "Libre obligatoire", meaning: "Passage le plus dur que tu ne peux pas franchir en t’aidant du matériel. C’est un minimum, pas le niveau pour faire toute la voie.", values: ROCK },
  artificiel: { icon: "aid", name: "Escalade artificielle", meaning: "Progression sur des points, de A0 à A6.", values: [...withPlus(["A0", "A1", "A2", "A3", "A4", "A5"]), "A6"] },
  engagement: { icon: "engagement", name: "Engagement", meaning: "Difficulté à être secouru ou à faire demi-tour, de I à VI. Ne compte pas les risques objectifs, avalanche comprise.", values: ["I", "II", "III", "IV", "V", "VI"] },
  "risques objectifs": { icon: "objective", name: "Risques objectifs", meaning: "Avalanches naturelles, séracs, chutes de pierres ou de glace, de X1 à X5. Ne compte pas ce que toi ou une autre cordée déclenchez.", values: numbered("X", 5) },
  "équipement en place": { icon: "equipment", name: "Équipement en place", meaning: "De P1 (bien équipé) à P4 (pas équipé) : plus le chiffre monte, plus tu poses toi-même.", values: withPlus(numbered("P", 4)) },
  "exposition, rocher": { icon: "rockExposure", name: "Exposition en rocher", meaning: "Conséquences d’une chute, de E1 à E6. Le premier degré n’exclut pas la blessure.", values: numbered("E", 6) },
  "exposition, ski": { icon: "skiExposure", name: "Exposition à ski", meaning: "Conséquences d’une chute à ski, de E1 à E4. Le premier degré n’exclut pas la blessure.", values: numbered("E", 4) },
  "exposition, randonnée et VTT": { icon: "rockExposure", name: "Exposition à pied ou à VTT", meaning: "Conséquences d’une chute, de E1 à E4. Le premier degré n’exclut pas la blessure.", values: numbered("E", 4) },
  "ski, Labande globale": { icon: "global", name: "Ski : globale (Labande)", meaning: "Difficulté d’ensemble à ski, de F (facile) à ED (extrêmement difficile), puis ED4 à ED7.", values: ALPINE },
  "ski, Labande": { icon: "ski", name: "Ski : passage clé (Labande)", meaning: "Passage le plus délicat de la descente, de S1 à S7.", values: numbered("S", 7) },
  "ski, Toponeige": { icon: "ski", name: "Ski : descente (Toponeige)", meaning: "Difficulté de toute la descente, de 1.1 à 5.6.", values: TOPONEIGE },
  "T (CAS)": { icon: "hiking", name: "Randonnée", meaning: "Difficulté technique de la randonnée, de T1 à T6. Aux degrés élevés : souvent sans trace, terrain exposé.", values: numbered("T", 6) },
  glace: { icon: "ice", name: "Glace", meaning: "Raideur et technicité de la glace.", values: ["1", ...withPlus(["2", "3", "4", "5", "6", "7"])] },
  mixte: { icon: "mixed", name: "Mixte", meaning: "Passage le plus difficile en mixte, à partir de M1.", values: withPlus(numbered("M", 12)) },
  "via ferrata": { icon: "viaFerrata", name: "Via ferrata", meaning: "Difficulté du parcours câblé, à partir de K1.", values: numbered("K", 6) },
  raquette: { icon: "snowshoe", name: "Raquette", meaning: "Difficulté à raquettes, de R1 à R5.", values: numbered("R", 5) },
  "VTT, montée": { icon: "mtbUp", name: "VTT à la montée", meaning: "Difficulté technique d’ensemble, de M1 à M5. Un court passage peut être plus dur.", values: numbered("M", 5) },
  "VTT, descente": { icon: "mtbDown", name: "VTT à la descente", meaning: "Difficulté technique d’ensemble, de V1 à V5. Un court passage peut être plus dur.", values: numbered("V", 5) },
};

/** Place d'un degré dans son échelle, à partir de 1. `null` : échelle ou écriture inconnue. */
export function gradeStep(scale: string, value: string): { rank: number; total: number } | null {
  const values = Object.hasOwn(GRADE_SCALES, scale) ? GRADE_SCALES[scale].values : [];
  const index = values.indexOf(value.trim());
  return index < 0 ? null : { rank: index + 1, total: values.length };
}
