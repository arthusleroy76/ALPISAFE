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

import { formatDuration } from "@/features/preparation-sorties/logique/sortie/schedule";

/** Les balises à condition d'OpenStreetMap, dites en français ; leur valeur reste telle quelle. */
const CONDITIONS: Record<string, string> = {
  "fee:conditional": "Tarif sous condition",
  "access:conditional": "Accès sous condition",
  "motor_vehicle:conditional": "Véhicules à moteur, sous condition",
  "motorcar:conditional": "Voitures, sous condition",
  "vehicle:conditional": "Tous véhicules, sous condition",
};

/** `place` : le lieu de la sortie, dans Préparer. */
export type Origin = "start" | "center" | "place";

export const frParkings = {
  intro: {
    start: "Parkings dessinés dans OpenStreetMap à moins de 1,5 km du départ de ta trace (son premier point), à vol d’oiseau.",
    center: "Parkings dessinés dans OpenStreetMap à moins de 1,5 km du centre de la carte, à vol d’oiseau.",
    place: "Parkings dessinés dans OpenStreetMap à moins de 1,5 km du lieu choisi, à vol d’oiseau.",
  },
  sent: {
    start: "Quand tu lances la recherche, seul le point de départ de ta trace, arrondi à une dizaine de mètres, part chez Overpass (le service qui lit OpenStreetMap). Seul le point de départ : pas le reste de la trace. La page ne garde pas la réponse après sa fermeture ; le serveur d’AlpiSafe la garde pour resservir la même demande pendant 15 minutes.",
    center: "Quand tu lances la recherche, le centre de la carte, arrondi à une dizaine de mètres, part chez Overpass (le service qui lit OpenStreetMap), jamais ta trace. La page ne garde pas la réponse après sa fermeture ; le serveur d’AlpiSafe la garde pour resservir la même demande pendant 15 minutes.",
    place: "Quand tu lances la recherche, seul le point du lieu choisi, arrondi à une dizaine de mètres, part chez Overpass (le service qui lit OpenStreetMap). La page ne garde pas la réponse après sa fermeture ; le serveur d’AlpiSafe la garde pour resservir la même demande pendant 15 minutes.",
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
  distance: { start: (d: string) => `à ${d} du départ à vol d’oiseau`, center: (d: string) => `à ${d} du centre cherché à vol d’oiseau`, place: (d: string) => `à ${d} du lieu choisi à vol d’oiseau` },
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
  hours: (value: string) => `Horaires déclarés dans OpenStreetMap : ${value}`,
  condition: (key: string, value: string) => `${CONDITIONS[key] ?? key} : ${value}`,
  /** `minutes` vient de la distance à vol d'oiseau : un plancher, jamais une durée promise. */
  walk: ({ minutes, withElevation }: { minutes: number; withElevation: boolean }) => {
    const time = formatDuration(minutes);
    const how = time === "moins de 5 min" ? "Moins de 5 min à pied" : `Au moins ~${time} à pied`;
    return withElevation
      ? `${how}, à vol d’oiseau : le chemin réel est plus long.`
      : `${how}, à plat et à vol d’oiseau (altitude inconnue, dénivelé non compté) : le chemin réel est plus long.`;
  },
  walkNote: "Temps à pied estimé avec ton rythme par défaut (4 km/h à plat, 300 m de montée par heure, 500 m de descente), jamais un temps garanti.",
  roadsTitle: "Restrictions saisonnières déclarées sur les routes proches",
  roadsIntro: "Routes dessinées à moins de 1,5 km qui portent dans OpenStreetMap une interdiction à date (« no @ … »). Les valeurs sont recopiées telles quelles.",
  roadsNone: "Aucune route proche ne déclare d’interdiction à date dans OpenStreetMap. Ça ne veut pas dire qu’elles sont ouvertes.",
  roadUnnamed: "Route sans nom",
  roadModified: (date: string) => `modifiée le ${date}`,
  roadsLimits: "Ce n’est ni temps réel ni officiel, et ça peut être ancien. Une route sans restriction déclarée n’est pas pour autant ouverte : sur place, les panneaux et les arrêtés font foi.",
  show: "Voir sur la carte",
  unmark: "Retirer le repère du parking",
  moved: (d: string) => `La carte a bougé : cette réponse vaut pour le lieu cherché, à ${d} du centre actuel. Relance la recherche pour le centre.`,
  showLabel: (name: string) => `Voir ${name} sur la carte`,
  link: "Voir dans OpenStreetMap",
  limitsTitle: "Ce que ces données ne disent pas",
  limits: [
    "La distance est à vol d’oiseau : ni temps de route. Le temps à pied, donné seulement depuis le départ d’une trace, est un minimum.",
    "Les places libres sont inconnues.",
    "Horaires et restrictions sont ceux que des contributeurs ont écrits : jamais vérifiés, jamais lus comme « ouvert » ou « fermé » aujourd’hui. Les fermetures de routes en vigueur, les cols fermés, l’accès en hiver (neige, déneigement, équipements obligatoires) ne sont pas connus.",
    "Un parking dessiné par des contributeurs peut être ancien, incomplet ou faux : sur place, les panneaux font foi.",
  ],
  credit: "© les contributeurs d’OpenStreetMap, licence",
  /** Propre à Préparer, étape Organisation. */
  prep: {
    unreadable: "La trace jointe n’a pas pu être lue : la recherche part du lieu choisi.",
    massif: "Pour un massif, le point de départ est son centre approximatif, et la recherche ne couvre que 1,5 km autour : elle a peu de chances d’être utile.",
    choosePlace: "Choisir un lieu plus précis",
  },
};
