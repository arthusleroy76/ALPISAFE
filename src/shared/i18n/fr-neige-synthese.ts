/** Textes de la rubrique « Neige » de la synthèse : téléchargés à son ouverture seulement. */
const sides = (north: number | null, south: number | null, unit: string) =>
  [north === null ? null : `${north} ${unit} en versant nord`, south === null ? null : `${south} ${unit} en versant sud`].filter(Boolean).join(", ");

export const outingSnowTexts = {
  bulletin: (massif: string, date: string | null) => `${massif}${date ? ` du ${date}` : ""}`,
  start: (altitude: number) => `Ton départ est à ${altitude} m.`,
  limits: (bulletin: string, north: number | null, south: number | null) => `Bulletin ${bulletin} : altitude d’enneigement continu ${sides(north, south, "m")}.`,
  level: (altitude: number, north: number | null, south: number | null) => `À ${altitude} m : ${sides(north, south, "cm")} (épaisseur moyenne hors piste, à l’échelle du massif).`,
  wholeMassif: "Valeurs pour tout le massif, pas pour ta vallée ni ta pente. Elles ne disent pas si l’on peut chausser.",
  noDepth: (bulletin: string) => `Le bulletin ${bulletin} ne donne ni altitude ni épaisseur d’enneigement.`,
  noBulletin: "Aucun bulletin en cours pour ce massif.",
  failed: "Le bulletin n’a pas pu être lu pour l’instant. Rien n’est comblé à la place.",
  outside: "Ton départ n’est dans aucun massif du bulletin français. AlpiSafe ne reprend pas d’altitude d’enneigement hors de France.",
  notLoaded: "Pas encore chargé : lance « Rassembler les infos ».",
  chooseMassif: "Choisis un massif plus haut, puis lance « Rassembler les infos ».",
  profile: (north: number | null, south: number | null) =>
    `Profil de ta trace avec l’altitude d’enneigement continu du bulletin : ${sides(north, south, "m")}.`,
  legend: { north: "Trait plein : versant nord", south: "Trait en tirets : versant sud" },
  source: "Source : Météo-France (Licence Ouverte 2.0).",
} as const;
