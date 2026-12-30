/** « Nuit en refuge ? » : à part de `fr.ts`, pour ne peser que sur l'étape Organisation. */
export const nightTexts = {
  opened: "Panneau du refuge déplié.",
  closed: "Panneau du refuge replié.",
  favorites: "Tes favoris",
  catalogue: "Chercher dans le catalogue",
  search: "Nom du refuge",
  none: "Aucun lieu du catalogue ne porte ce nom.",
  found: (count: number) => `${count} résultat${count > 1 ? "s" : ""}.`,
  more: (count: number) => `Voir les ${count} autres`,
  loading: "Lecture du catalogue…",
  pickToRead: "Choisis le refuge dans tes favoris ou le catalogue pour lire sa fiche.",
  info: "Fiche du refuge choisi",
  position: "Position",
  contact: "Site du refuge",
};
