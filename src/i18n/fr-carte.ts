/** Textes de la carte réduite (`/fr/carte`), hors de `fr.ts` : ils ne chargent qu'avec elle. */
export const carteTexts = {
  title: "Carte des Alpes",
  noScript: "La carte et la recherche de lieu ont besoin de JavaScript.",
  loading: "Chargement de la carte…",
  noWebgl: "La carte ne s’affiche pas sur cet appareil. La recherche et la préparation marchent quand même.",
  zoomIn: "Zoomer",
  zoomOut: "Dézoomer",
  chosenRegion: "Lieu choisi",
  chosen: (name: string) => `Lieu choisi : ${name}`,
  close: "Fermer",
  prepare: "Préparer une sortie ici",
  unsaved: "L’enregistrement a échoué : la sortie n’est pas créée.",
  dataDown: "Une partie du fond de carte ne répond pas : des zones peuvent rester vides.",
  terrainDown: "Le relief ne répond pas : la carte s’affiche sans lui.",
};
