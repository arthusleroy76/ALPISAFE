/** Textes des pictogrammes d'évaluation. À part de `fr.ts` : seules les pages qui les montrent les chargent. */
export const SIGN_LABELS = {
  signe: "Signe de danger (bruit sourd, fissure)",
  recente: "Avalanche récente",
  spontanee: "Départ spontané",
  declenchement: "Déclenchement par quelqu’un",
} as const;

export const pictoTexts = {
  signs: "Signes vus (facultatif)",
  seen: "Signes notés",
  ratings: "Cotations lues sur camptocamp",
  unratedTitle: "Trace lue sur camptocamp",
  unrated: "Fiche non cotée : ça ne veut pas dire facile.",
  caveat: "Cotation d’un contributeur, donnée pour de bonnes conditions : à vérifier.",
  step: (rank: number, total: number) => `degré ${rank} sur ${total} de l’échelle`,
  modified: (day: string) => `Fiche modifiée le ${day}`,
  undated: "Date de modification non lue",
  copied: (day: string) => `copiée le ${day}`,
  sheet: "Voir la fiche",
};
