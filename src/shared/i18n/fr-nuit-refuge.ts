/** « Nuit en refuge ? » : à part de `fr.ts`, pour ne peser que sur l'étape Organisation. */
export const nightTexts = {
  opened: "Panneau du refuge déplié.",
  closed: "Panneau du refuge replié.",
  favorites: "Tes favoris",
  catalogue: "Chercher par nom",
  search: "Nom du refuge",
  none: "Aucun lieu du catalogue ne porte ce nom.",
  found: (count: number) => `${count} résultat${count > 1 ? "s" : ""}.`,
  more: (count: number) => `Voir les ${count} autres`,
  loading: "Lecture du catalogue…",
  pickToRead: "Cherche ce refuge par son nom et choisis-le pour lire sa fiche.",
  info: "Fiche du refuge choisi",
  position: "Position",
  contact: "Site du refuge",
};
