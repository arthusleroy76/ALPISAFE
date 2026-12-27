/** Textes des bulletins AINEVA (Italie) et du Val d'Aran (Lauegi). */
const state = {
  asking: "Demande du bulletin…",
  expired: "Le dernier bulletin reçu pour cette zone n’est plus valable : AlpiSafe n’affiche pas son contenu.",
  upcoming: "Ce bulletin n’est pas encore en vigueur : regarde ses dates.",
  noRating: "Aucun degré de danger publié pour cette zone.",
  regional: "Le degré vaut pour toute la zone, pas d’une pente en particulier. Un degré faible n’est pas un feu vert.",
};

export const italyAranTexts = {
  choice: { aineva: (area: string) => `${area}, Italie (AINEVA)`, aran: "Val d’Aran (Lauegi)" },
  button: { aineva: "Voir le bulletin AINEVA pour ce point", aran: "Voir le bulletin du Val d’Aran pour ce point" },
  searching: "Recherche de la zone du bulletin…",
  searchFailed: "Les zones d’Italie et du Val d’Aran n’ont pas chargé : aucune source n’est proposée pour ce point. Choisis-la dans « Source du bulletin », ou recharge la page.",
  searchFailedChosen: "Les zones d’Italie et du Val d’Aran n’ont pas chargé : AlpiSafe n’a pas pu vérifier que cette source est celle de ton point.",
  loading: "Chargement du bulletin…",
  unloaded: "Cette partie de la page n’a pas chargé. Recharge la page, ou lis le bulletin sur le site officiel.",
  service: "Bulletin officiel de",
  published: "Publié le",
  expiredSince: (from: string, to: string) => `Bulletin expiré depuis le ${to}. Il était valable à partir du ${from}. AlpiSafe n’affiche pas son contenu.`,
  layout: "Mise en page par AlpiSafe, textes repris sans les modifier. Non repris : accroche générale, météo, conseils de comportement, motifs de danger, taille et fréquence des avalanches, photos.",
  aineva: {
    ...state,
    scope: (area: string) => `${area} seulement, bulletin officiel publié par AINEVA. La demande ne contient que le numéro de la région : la zone est cherchée sur ton appareil.`,
    failed: "Bulletin indisponible : le service ne répond pas, ou sa réponse est illisible. Lis-le directement sur bollettini.aineva.it.",
    none: "Aucun bulletin en cours n’a été reçu d’AINEVA pour cette région. Cela ne dit rien du danger : vérifie sur son site.",
    outside: "Aucun bulletin de cette région ne couvre ce point. Cela ne dit rien du danger : essaie la région voisine dans « Source du bulletin », ou lis le service officiel.",
  },
  aran: {
    ...state,
    scope: "Val d’Aran seulement, bulletin officiel de Lauegi. La demande ne contient pas le point : la zone est cherchée sur ton appareil.",
    failed: "Bulletin indisponible : le service ne répond pas, ou sa réponse est illisible. Lis-le directement sur lauegi.report.",
    none: "Aucun bulletin en cours n’a été reçu de Lauegi. Cela ne dit rien du danger : vérifie sur son site.",
    outside: "Aucun bulletin du Val d’Aran ne couvre ce point. Cela ne dit rien du danger : lis le bulletin du service officiel de la région.",
  },
};
