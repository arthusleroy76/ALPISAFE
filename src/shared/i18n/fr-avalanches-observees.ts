/** Textes des avalanches signalées aux services d'avalanche (page Avalanche et couche de la carte). */
import type { Incident, NearIncident } from "@/features/meteo-avalanches/avalanches/logique/incidents";
import { formatDistance, formatElevation } from "@/shared/trace/format";

/** Les heures sont lues à l'heure d'Europe centrale, celle des quatre régions. */
const day = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Vienna", day: "numeric", month: "long", year: "numeric" });
const hour = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Vienna", hour: "2-digit", minute: "2-digit" });

const timeWords = {
  exact: "heure indiquée exacte", PT15M: "à 15 min près", PT30M: "à 30 min près", PT1H: "à 1 h près",
  PT2H: "à 2 h près", PT4H: "à 4 h près", PT6H: "à 6 h près",
};
const near = (accuracy: NonNullable<Incident["locationAccuracy"]>) => (accuracy === "exact" ? "indiquée exacte" : `à ${accuracy.slice(6, -1)} m près`);
const types = { slab: "plaque", loose: "coulée sans cohésion", glide: "glissement" };
const sizes = {
  small: "taille 1 (petite)", small_medium: "taille 1 à 2 (petite à moyenne)", medium: "taille 2 (moyenne)",
  medium_large: "taille 2 à 3 (moyenne à grande)", large: "taille 3 (grande)", very_large: "taille 4 (très grande)",
  extreme: "taille 5 (extrêmement grande)",
};
const triggers = { spontane: "spontanée", declenche: "déclenchée" };

function when({ at, timeAccuracy }: Incident) {
  if (timeAccuracy === "P1D") return `${day.format(at)} (heure non précisée, à un jour près)`;
  return `${day.format(at)} à ${hour.format(at)} (${timeAccuracy ? timeWords[timeAccuracy] : "précision de l’heure non dite"})`;
}

/** Une avalanche en une ligne ; la distance seulement quand on part d'un point. */
function line(incident: Incident | NearIncident) {
  const { place, locationAccuracy, elevation, elevationAccuracy, aspect, aspectUncertain, type, size, trigger } = incident;
  const where = [
    "distanceM" in incident && `à ${formatDistance(incident.distanceM)}`,
    locationAccuracy ? `position ${near(locationAccuracy)}` : "précision de la position non dite",
  ].filter(Boolean).join(", ");
  return [
    when(incident),
    `${place ?? "lieu non nommé"} (${where})`,
    elevation === null ? "altitude non dite" : `${formatElevation(elevation)}${elevationAccuracy ? ` (${near(elevationAccuracy)})` : ""}`,
    aspect ? `versant ${aspect}${aspectUncertain ? " (orientation incertaine)" : ""}` : "orientation non dite",
    type ? types[type] : "type inconnu",
    size ? sizes[size] : "taille non dite",
    trigger ? triggers[trigger] : "déclenchement inconnu",
  ].join(", ");
}

export const observedTexts = {
  line,
  title: (area: string) => `Avalanches signalées au service (${area})`,
  limit: "Avalanches connues du service. La liste n’est pas complète : un versant sans point n’est pas un versant sans avalanche.",
  asking: "Lecture des avalanches signalées…",
  failed: (areas: string) => `Liste indisponible pour le moment (${areas}). Rien n’est affiché à la place.`,
  retry: "Réessayer",
  published: "Publiée le",
  publishedOn: (at: number) => `publiée le ${day.format(at)}`,
  record: "Voir la fiche",
  none: "Aucune avalanche publiée à moins de 25 km de ce point dans cette source, depuis le 1er octobre.",
  noneInRegion: (area: string) => `Le service (${area}) n’a publié aucune avalanche dans cette source depuis le 1er octobre : cela ne dit rien du terrain.`,
  noneRecent: "Aucune signalée ces 7 derniers jours à moins de 25 km.",
  older: (count: number) => `Plus anciennes (${count})`,
  received: (at: number) => `Liste lue le ${day.format(at)} à ${hour.format(at)} (heure d’Europe centrale).`,
  source: "Source :",
  via: "via",
  extract: ", champs choisis et traduits par AlpiSafe, licence",
  layer: {
    label: "Avalanches signalées (Euregio, Carinthie)",
    close: "Fermer",
    group: "Avalanches signalées",
    marker: (place: string | null) => `Avalanche signalée : ${place ?? "lieu non nommé"}`,
    hint: "Tyrol, Haut-Adige, Trentin et Carinthie, depuis le 1er octobre. Touche un point pour le détail.",
    zoom: "Approche la carte des quatre régions (zoom 7 ou plus) pour voir les points.",
    none: "Aucune avalanche publiée dans cette source pour les régions à l’écran.",
    shown: (count: number) => (count === 1 ? "1 avalanche signalée posée." : `${count} avalanches signalées posées.`),
  },
};
