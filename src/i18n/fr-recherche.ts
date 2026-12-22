/** Textes de la barre « Chercher un endroit ou un itinéraire » et des faits d'un itinéraire en pictogrammes. */
export const traceSearch = {
  label: "Chercher un endroit ou un itinéraire",
  placeholder: "Sommet, col, refuge, vallée, nom d’itinéraire",
  submit: "Chercher",
  places: "Lieux",
  routes: "Itinéraires",
  noRoutesByName: "Les itinéraires par nom ne sont pas branchés ici : choisis un lieu, puis lance ses itinéraires autour.",
  around: (name: string) => `Itinéraires autour de ${name}`,
  centred: (name: string) => `La carte est centrée sur « ${name} ». Les itinéraires autour se cherchent à ton signal.`,
  aroundNote: "Rectangle de 10 km autour de ce lieu, chez les sources branchées.",
} as const;

export const routeFacts = {
  elevationMax: (value: string) => `Point haut ${value}`,
  ascent: (value: string) => `D+ ${value}`,
  grade: (grades: string) => `Cotation ${grades}`,
  ungraded: "Non coté",
  list: "Faits de l’itinéraire",
  rose: "Rose des orientations",
} as const;
