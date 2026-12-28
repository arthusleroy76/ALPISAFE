/** Textes de la barre « Rechercher un sommet, un lieu ou un itinéraire » et des faits d'un itinéraire en pictogrammes. */
export const traceSearch = {
  label: "Rechercher un sommet, un lieu ou un itinéraire",
  placeholder: "Sommet, col, refuge, vallée, nom d’itinéraire",
  submit: "Chercher",
  places: "Lieux",
  /** Le choix IGN ou OpenStreetMap ne change que les lieux : il se règle à côté d'eux. */
  placesFrom: "Lieux cherchés dans",
  placesFromNote: "Ce choix change seulement les lieux proposés ; les itinéraires viennent de camptocamp dans les deux cas.",
  withTrace: "avec tracé",
  noTrace: "fiche sans tracé",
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
  length: (value: string, from: "source" | "trace") =>
    from === "trace" ? `Longueur ${value}, calculée sur le tracé reçu` : `Longueur ${value}, annoncée par la source, sans préciser aller simple ou aller-retour`,
  lengthPartial: "tracé incomplet, la longueur réelle peut être plus grande",
  computed: (value: string) => `Calculée sur le tracé reçu : ${value}`,
  oneWay: "longueur de ce seul chemin, pas de la course entière",
  /** Une fois par bloc qui montre une valeur calculée. */
  computedLimits: "Calculée à plat sur la ligne reçue : avec le relief et les lacets simplifiés, la distance réelle est souvent plus grande. Aller simple, boucle ou aller-retour : non précisé. Un tracé peut ne couvrir que la montée ; l’approche et le retour absents du tracé ne comptent pas.",
  /** Forme courte de la liste. */
  lengthShort: (value: string, from: "source" | "trace") => `${value} ${from === "trace" ? "sur le tracé" : "annoncés"}`,
  contributedGrade: "Cotation saisie par un contributeur. Elle ne dit rien de la neige ni du danger d’avalanche.",
  rose: "Rose des orientations",
} as const;

/** La recherche de lieux seuls (carte réduite et pages Météo). */
export const placeSearch = {
  label: "Chercher un lieu",
  example: "Col, sommet, refuge…",
  results: "Lieux trouvés",
  /** Ces écrans n’ont ni la liste des massifs ni, sur la météo, de carte : rien n’y renvoie. */
  failed: "La recherche n’a pas répondu. Vérifie ta connexion et relance-la.",
} as const;
