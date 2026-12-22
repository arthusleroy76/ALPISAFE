/**
 * Textes des parkings. À part de `fr.ts`, qui part avec toutes les pages
 * (budget de poids de `tests/e2e/performance.spec.ts`).
 */
const ACCESS: Record<string, string> = {
  yes: "Accès déclaré public",
  public: "Accès déclaré public",
  permissive: "Accès toléré par le propriétaire",
  customers: "Accès réservé aux clients",
  permit: "Accès sur autorisation",
  destination: "Accès réservé à la desserte locale",
};

export type Origin = "start" | "center";

export const frParkings = {
  intro: {
    start: "Parkings dessinés dans OpenStreetMap à moins de 1,5 km du départ de ta trace (son premier point), à vol d’oiseau.",
    center: "Parkings dessinés dans OpenStreetMap à moins de 1,5 km du centre de la carte, à vol d’oiseau.",
  },
  sent: {
    start: "Quand tu lances la recherche, seul le point de départ de ta trace, arrondi à une dizaine de mètres, part chez Overpass (le service qui lit OpenStreetMap). Seul le point de départ : pas le reste de la trace. Rien n’est gardé après la page.",
    center: "Quand tu lances la recherche, le centre de la carte, arrondi à une dizaine de mètres, part chez Overpass (le service qui lit OpenStreetMap), jamais ta trace. Rien n’est gardé après la page.",
  },
  search: "Chercher les parkings",
  asking: "Demande à Overpass…",
  busy: "Overpass est occupé. Réessaie dans une minute.",
  failed: "Overpass n’a pas répondu, ou sa réponse est illisible. Réessaie plus tard.",
  none: "Aucun parking dessiné dans OpenStreetMap ici. Ça ne veut pas dire qu’il n’y a nulle part où te garer, ni que tu peux te garer n’importe où.",
  found: (n: number) => (n === 1 ? "1 parking trouvé" : `${n} parkings trouvés`),
  more: (shown: number, n: number) => `Seuls les ${shown} plus proches sont listés, sur ${n}.`,
  list: "Parkings trouvés",
  asked: (moment: string) => `Demandé le ${moment}.`,
  unnamed: "Parking sans nom",
  distance: { start: (d: string) => `à ${d} du départ à vol d’oiseau`, center: (d: string) => `à ${d} du centre cherché à vol d’oiseau` },
  access: (value: string | null) => {
    if (value === null) return "Accès non précisé dans OpenStreetMap";
    if (Object.hasOwn(ACCESS, value)) return ACCESS[value];
    const parts = value.split(";").map((part) => part.trim());
    return `Accès déclaré : ${parts.map((part) => (Object.hasOwn(ACCESS, part) ? ACCESS[part].replace(/^Accès (déclaré )?/, "") : part)).join(" ; ")}`;
  },
  fee: (value: string) => `Payant : ${value === "yes" ? "oui" : value === "no" ? "non" : value}`,
  capacity: (value: string) => `Places : ${value}`,
  ele: (value: string) => `Altitude : ${value} m`,
  /** Un nombre nu est en mètres dans OpenStreetMap ; le reste porte déjà son unité ou se recopie. */
  maxheight: (value: string) => `Hauteur maximale : ${/^\d+([.,]\d+)?$/.test(value) ? `${value} m` : value}`,
  modified: (date: string) => `Objet modifié le ${date}`,
  noDate: "Date de modification inconnue",
  show: "Voir sur la carte",
  unmark: "Retirer le repère du parking",
  moved: (d: string) => `La carte a bougé : cette réponse vaut pour le lieu cherché, à ${d} du centre actuel. Relance la recherche pour le centre.`,
  showLabel: (name: string) => `Voir ${name} sur la carte`,
  link: "Voir dans OpenStreetMap",
  limitsTitle: "Ce que ces données ne disent pas",
  limits: [
    "La distance est à vol d’oiseau : ni temps de route, ni temps de marche jusqu’au départ.",
    "Les places libres sont inconnues.",
    "Les fermetures de routes, les cols fermés et l’accès en hiver (neige, déneigement, équipements) ne sont pas vérifiés.",
    "Un parking dessiné par des contributeurs peut être ancien, incomplet ou faux : sur place, les panneaux font foi.",
  ],
  credit: "© les contributeurs d’OpenStreetMap, licence",
};
