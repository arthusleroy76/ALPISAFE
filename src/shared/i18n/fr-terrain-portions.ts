/** Textes des portions citées par le bulletin, à part de `fr-terrain.ts` : seule l'étape Conditions les charge. */
import { ASPECT_MIN_SLOPE } from "@/features/carte/relief/aspect";

export const frPortions = {
  noMatch: `Aucun point comparé ne réunit une pente d’environ ${ASPECT_MIN_SLOPE}° ou plus, une orientation citée et une altitude citée. Ce n’est pas une absence de danger.`,
  frenchAltitude: "Bulletin français : l’altitude retenue est celle de son degré le plus élevé, pas une altitude propre aux pentes citées.",
  treeline: "Le bulletin cite la limite de la forêt, que le relief ne donne pas : des portions qu’il vise peuvent manquer ici et sur la carte.",
  /** Sous la petite carte. */
  legend: `Le trait élargi marque, sous ta trace, les portions à environ ${ASPECT_MIN_SLOPE}° ou plus dont l’orientation et l’altitude sont citées par le bulletin. Un trait non élargi ne veut pas dire sans danger : les pentes au-dessus et autour ne sont pas comptées, et le danger ne s’arrête pas à ce que cite le bulletin.`,
  none: "Aucune portion élargie pour ce bulletin. Ce n’est pas une absence de danger.",
  cut: (count: number) => (count > 1 ? `${count} autres portions citées, plus loin sur ta trace, ne sont pas dessinées.` : "1 autre portion citée, plus loin sur ta trace, n’est pas dessinée."),
  uncompared: (length: string) => `Non comparé à un bulletin sur ${length} : l’absence de trait élargi n’y dit rien.`,
  made: (when: string) => `Comparaison faite ${when} : un bulletin paru ou mis à jour depuis n’y est pas.`,
  more: "D’autres limites de cette comparaison :",
  block: "« Terrain de ta trace »",
};
