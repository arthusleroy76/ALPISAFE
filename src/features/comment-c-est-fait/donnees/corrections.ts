/**
 * Erreurs corrigées qu'une personne a pu voir, tenues à la main, la plus récente d'abord.
 * `day` : date de la fusion dans `main`, donc de la mise en ligne. Une ligne sans erreur réelle n'entre pas ici.
 */
export const CORRECTIONS: ReadonlyArray<{ day: string; wrong: string; now: string }> = [
  {
    day: "2026-12-29",
    wrong: "L’alerte d’une sortie suivie se déclenchait à chaque nouvelle date de bulletin.",
    now: "Le contenu est comparé : degré, problèmes, orientations, altitudes. Un bulletin republié à l’identique est signalé sans alerte.",
  },
  {
    day: "2026-12-29",
    wrong: "Dans les Vosges, le Jura et le Massif central, le site renvoyait vers un bulletin d’avalanche qui n’existe pas.",
    now: "Il dit que Météo-France n’en publie pas pour ces massifs et mène au Bulletin Sécurité Montagne.",
  },
  {
    day: "2026-12-29",
    wrong: "Une source de bulletin choisie pendant le chargement de la page restait affichée, sans rien ouvrir.",
    now: "Le choix est pris en compte dès que la page répond.",
  },
  {
    day: "2026-12-28",
    wrong: "Un massif choisi pendant le chargement de la page météo restait affiché, mais aucun lieu n’était choisi.",
    now: "Le choix est pris en compte dès que la page répond.",
  },
  {
    day: "2026-12-28",
    wrong: "Les commentaires de refuges.info s’affichaient sans date, et le site disait qu’ils n’en avaient pas.",
    now: "Chaque commentaire montre sa date d’écriture, ou dit qu’elle est illisible.",
  },
  {
    day: "2026-12-28",
    wrong: "La durée d’une sortie à ski comptait la descente comme à pied.",
    now: "La descente à ski est comptée au tiers du temps qu’il faudrait pour la remonter.",
  },
  {
    day: "2026-12-28",
    wrong: "Sur la carte, une région lente à répondre cachait les avalanches signalées dans les autres.",
    now: "Chaque région s’affiche, ou dit son échec, sans attendre les autres.",
  },
  {
    day: "2026-12-27",
    wrong: "L’horaire était trop court quand la descente était bien plus longue que la montée.",
    now: "La montée et la descente sont calculées à part, puis additionnées.",
  },
];
