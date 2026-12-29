/** Textes des arrêts de transport. Chargés avec le bloc des parkings, pas avant. */
import type { StopKind } from "@/features/parkings/logique/stops";

/** Pour les autres types, la requête ne lit pas tous les rattachements (quais, remontées) : rien n'est affirmé. */
const LINES_ON_STOP: StopKind[] = ["bus", "tram", "bus_station"];

const none = (where: string) => `Aucun arrêt de bus ou de tram, gare, halte, gare routière, gare de remontée ni embarcadère déclaré dans OpenStreetMap à moins de 1,5 km ${where}.`;

const KINDS: Record<StopKind, string> = {
  station: "Gare",
  halt: "Halte ferroviaire",
  bus_station: "Gare routière",
  lift: "Gare de remontée mécanique",
  tram: "Arrêt de tram",
  ferry: "Embarcadère",
  bus: "Arrêt de bus",
};

export const frStops = {
  title: "Transports en commun",
  intro: {
    start: "Arrêts dessinés dans OpenStreetMap à moins de 1,5 km du départ de ta trace.",
    center: "Arrêts dessinés dans OpenStreetMap à moins de 1,5 km du centre de la carte.",
    place: "Arrêts dessinés dans OpenStreetMap à moins de 1,5 km du lieu choisi.",
  },
  sentLabel: "Ce qui part pour les arrêts",
  search: "Chercher les arrêts",
  retry: "Réessayer",
  asking: "Demande à Overpass…",
  busy: "Overpass est occupé. Réessaie dans une minute.",
  failed: "Overpass n’a pas répondu, ou sa réponse est illisible. Réessaie plus tard.",
  none: { start: none("du départ"), center: none("du centre cherché"), place: none("du lieu choisi") },
  found: (n: number) => (n === 1 ? "1 arrêt trouvé" : `${n} arrêts trouvés`),
  more: (shown: number, n: number) => `${shown} arrêts listés sur ${n} : toutes les gares, haltes et gares routières, puis les arrêts les plus proches.`,
  list: "Arrêts trouvés",
  unnamed: "Arrêt sans nom",
  kind: (kind: StopKind) => KINDS[kind],
  lines: (lines: string[], kind: StopKind) => {
    if (lines.length) return `Lignes déclarées : ${lines.join(", ")}`;
    return LINES_ON_STOP.includes(kind) ? "Aucune ligne rattachée à cet arrêt dans OpenStreetMap" : null;
  },
  networks: (names: string[]) => `Réseau : ${names.join(", ")}`,
  operators: (names: string[]) => `Exploitant : ${names.join(", ")}`,
  site: "Site déclaré (arrêt ou ligne)",
  linePage: {
    /** `rank` : [rang, total] quand plusieurs fiches portent les mêmes lignes. */
    before: (lines: string[], rank?: [number, number]) =>
      `${lines.length > 1 ? "Fiche des lignes" : "Fiche de la ligne"} ${lines.join(", ")}${rank ? ` (${rank[0]} sur ${rank[1]})` : ""}`,
    after: ", déclarée dans OpenStreetMap : vérifie ses dates.",
  },
  linePages: (n: number) => `Fiches des lignes (${n})`,
  departures: "Départs du jour",
  departuresFor: (name: string) => `Départs du jour : ${name}`,
  departuresLoading: "Chargement…",
  departuresMissing: "Ce bloc n’a pas pu être chargé. Vérifie ta connexion, puis recharge la page.",
  link: "Voir ou corriger dans OpenStreetMap",
  limits: "OpenStreetMap déclare des arrêts, pas d’horaires : rien ne dit qu’un véhicule passe le jour de ta sortie. Les départs ne sont affichés que pour la Suisse. Une navette saisonnière ou un bus des neiges peut manquer, une remontée peut être fermée. Les lignes de train ne sont souvent pas rattachées à la gare dans OpenStreetMap. La distance est à vol d’oiseau : elle ne suit pas le chemin.",
};
