/** Textes des arrêts de transport. Chargés avec le bloc des parkings, pas avant. */
import type { StopKind } from "@/features/parkings/logique/stops";

const KINDS: Record<StopKind, string> = {
  station: "Gare",
  halt: "Halte ferroviaire",
  bus_station: "Gare routière",
  lift: "Gare de remontée mécanique",
  bus: "Arrêt de bus",
};

export const frStops = {
  title: "Transports en commun",
  intro: {
    start: "Arrêts dessinés dans OpenStreetMap à moins de 1,5 km du départ de ta trace.",
    center: "Arrêts dessinés dans OpenStreetMap à moins de 1,5 km du centre de la carte.",
  },
  sentLabel: "Ce qui part pour les arrêts",
  search: "Chercher les arrêts",
  retry: "Réessayer",
  asking: "Demande à Overpass…",
  busy: "Overpass est occupé. Réessaie dans une minute.",
  failed: "Overpass n’a pas répondu, ou sa réponse est illisible. Réessaie plus tard.",
  none: {
    start: "Aucun arrêt déclaré dans OpenStreetMap à moins de 1,5 km du départ.",
    center: "Aucun arrêt déclaré dans OpenStreetMap à moins de 1,5 km du centre cherché.",
  },
  found: (n: number) => (n === 1 ? "1 arrêt trouvé" : `${n} arrêts trouvés`),
  more: (shown: number, n: number) => `Seuls les ${shown} plus proches sont listés, sur ${n}.`,
  list: "Arrêts trouvés",
  unnamed: "Arrêt sans nom",
  kind: (kind: StopKind) => KINDS[kind],
  lines: (lines: string[]) => (lines.length ? `Lignes déclarées : ${lines.join(", ")}` : "Aucune ligne déclarée"),
  networks: (names: string[]) => `Réseau : ${names.join(", ")}`,
  operators: (names: string[]) => `Exploitant : ${names.join(", ")}`,
  site: "Site déclaré (arrêt ou ligne)",
  link: "Voir ou corriger dans OpenStreetMap",
  limits: "OpenStreetMap déclare des arrêts, pas d’horaires : rien ne dit qu’un véhicule passe le jour de ta sortie. Une navette saisonnière ou un bus des neiges peut manquer, une remontée peut être fermée. La distance est à vol d’oiseau : elle ne suit pas le chemin.",
};
