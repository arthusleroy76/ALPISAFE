/** Le champ « Activité » de l'étape Lieu. À part de `fr.ts`, qui pèse sur toutes les pages. */
export const frActivite = {
  label: "Activité (facultative)",
  none: "Non précisée",
  scaleDropped: (scale: string, grade: string) => `Référentiel « ${scale} » retiré : il ne vaut pas pour cette activité.${grade ? ` Ta cotation « ${grade} » reste.` : ""}`,
  fromRoute: (activity: string) => `Activité reprise de l’itinéraire : ${activity}.`,
  removed: "Activité retirée : le nouvel itinéraire n’en désigne pas une seule.",
};
