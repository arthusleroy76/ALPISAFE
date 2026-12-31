/** Tracé à la main dans « Préparer » : chargés avec le dessin, pas avec la page. */
const listed = (items: string[]) => items.join(", ").replace(/, ([^,]*)$/, " et $1");

export const dessinTexts = {
  barLabel: "Commandes du tracé",
  center: { short: "Centre", name: "Ajouter le centre de la carte" },
  undo: { short: "Annuler", name: "Annuler le dernier point" },
  finish: { short: "Terminer", name: "Terminer le tracé" },
  count: (points: number) => `${points} ${points > 1 ? "points" : "point"}`,
  straight: "en lignes droites, pas un chemin",
  kept: "Ce dessin reste ici si tu changes d’étape. Il est perdu si tu recharges la page : termine-le pour le garder.",
  replaces: "En terminant, ce tracé remplacera la trace jointe, après ta confirmation.",
  replacesDrawn: (losses: string[]) => `En terminant, ces points remplacent le tracé joint. Tu perdras : ${listed(losses)}.`,
  redraw: (losses: string[]) => `Remplacer le tracé par ces points ? Tu perdras : ${listed(losses)}.`,
  resume: "Reprendre ce tracé",
  elevateChanged: "Ta préparation a changé pendant la lecture du relief : rien n’a été appliqué. Réessaie.",
  elevateHint: "Lit l’altitude du modèle de relief (Mapterhorn) à chaque point et tous les 100 m entre eux. Seules des coordonnées de tuiles de relief partent chez Mapterhorn, jamais ton tracé. Ensuite, ce tracé ne pourra plus être repris point par point.",
  elevateConfirm: (losses: string[]) => `Ajouter les altitudes du relief ? Le tracé ne pourra plus être repris point par point, et tu perdras : ${listed(losses)}.`,
};
