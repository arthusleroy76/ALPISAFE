/** Textes des avalanches signalées aux services d'avalanche (page Avalanche et couche de la carte). */
import type { Incident, NearIncident } from "@/features/meteo-avalanches/avalanches/logique/incidents";
import { formatDistance, formatElevation } from "@/shared/trace/format";

/** Les heures sont lues à l'heure d'Europe centrale, celle des quatre régions. */
const day = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Vienna", day: "numeric", month: "long", year: "numeric" });
const hour = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Vienna", hour: "2-digit", minute: "2-digit" });

const timeWords = {
  exact: "heure indiquée exacte", PT15M: "à 15 min près", PT30M: "à 30 min près", PT1H: "à 1 h près",
  PT2H: "à 2 h près", PT4H: "à 4 h près", PT6H: "à 6 h près", PT12H: "à 12 h près",
};
/** Au-delà d’un jour de doute, l’heure ne veut plus rien dire. */
const dayOnly = { P1D: "heure non précisée, à un jour près", P2D: "à 2 jours près", P3D: "à 3 jours près" };
const near = (meters: number) => (meters === 0 ? "indiquée exacte" : `à ${meters < 1000 ? `${meters} m` : `${meters / 1000} km`} près`);
const types = { slab: "avalanche de plaque", loose: "avalanche de neige sans cohésion", glide: "avalanche de glissement", cornice: "rupture de corniche" };
const sizes = {
  small: "taille 1 (petite)", small_medium: "taille 1 à 2 (petite à moyenne)", medium: "taille 2 (moyenne)",
  medium_large: "taille 2 à 3 (moyenne à grande)", large: "taille 3 (grande)", large_very_large: "taille 3 à 4 (grande à très grande)",
  very_large: "taille 4 (très grande)", very_large_extreme: "taille 4 à 5 (très grande à d’ampleur exceptionnelle)",
  extreme: "taille 5 (d’ampleur exceptionnelle)",
};
const triggers = {
  spontane: "spontanée", humain: "déclenchée par une personne", explosif: "déclenchée à l’explosif",
  engin: "déclenchée par un engin", autre: "autre déclenchement (voir la fiche)",
};
/** Les deux champs de la source rendus tels quels : déclenchement et distance. */
function triggerWords(trigger: Incident["trigger"], remote: boolean) {
  if (!remote) return trigger ? triggers[trigger] : "déclenchement inconnu";
  if (!trigger) return "déclenchement à distance, origine inconnue";
  // Les deux champs se contredisent (spontané : sans surcharge ; à distance : une surcharge hors de la plaque) : AlpiSafe ne tranche pas.
  if (trigger === "spontane") return "déclenchement noté spontané et à distance (voir la fiche)";
  return trigger === "autre" ? "autre déclenchement, à distance (voir la fiche)" : `${triggers[trigger]}, à distance`;
}
const statuses = { InReview: "fiche en cours de vérification", Incomplete: "fiche incomplète" };

function when({ at, timeAccuracy }: Incident) {
  if (timeAccuracy === "P1D" || timeAccuracy === "P2D" || timeAccuracy === "P3D") return `${day.format(at)} (${dayOnly[timeAccuracy]})`;
  return `${day.format(at)} à ${hour.format(at)} (${timeAccuracy ? timeWords[timeAccuracy] : "précision de l’heure non dite"})`;
}

/** Une avalanche en une ligne ; la distance seulement quand on part d’un point. */
function line(incident: Incident | NearIncident) {
  const { place, locationAccuracyM, elevation, elevationAccuracyM, aspect, aspectUncertain, type, size, trigger, remote, status } = incident;
  const where = [
    "distanceM" in incident && `à ${formatDistance(incident.distanceM)}`,
    locationAccuracyM === null ? "précision de la position non dite" : `position ${near(locationAccuracyM)}`,
  ].filter(Boolean).join(", ");
  return [
    when(incident),
    `${place ?? "lieu non nommé"} (${where})`,
    elevation === null ? "altitude non dite" : `${formatElevation(elevation)}${elevationAccuracyM === null ? "" : ` (${near(elevationAccuracyM)})`}`,
    aspect ? `versant ${aspect}${aspectUncertain ? " (orientation incertaine)" : ""}` : "orientation non dite",
    type ? types[type] : "type inconnu",
    size ? sizes[size] : "taille non dite",
    // Une avalanche de glissement part d’elle-même : rien n’est écrit sur son déclenchement.
    type !== "glide" && triggerWords(trigger, remote),
    status && statuses[status],
  ].filter(Boolean).join(", ");
}

/** « 1er octobre », à partir du début de saison calculé. */
function since(at: number) {
  const date = new Date(at);
  const month = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", month: "long" }).format(date);
  return `${date.getUTCDate() === 1 ? "1er" : date.getUTCDate()} ${month}`;
}

const nothingSaid = "Cela ne veut pas dire qu’il n’y a pas eu d’avalanche.";

export const observedTexts = {
  line,
  title: "Avalanches signalées aux services autour de ce point",
  limit: (from: number) => `Avalanches connues des services depuis le ${since(from)}. La liste n’est pas complète : un versant sans avalanche signalée n’est pas un versant sans avalanche.`,
  asking: "Lecture des avalanches signalées…",
  failed: (areas: string) => `Liste indisponible pour le moment (${areas}). Rien n’est affiché à la place. Réessaie dans une minute.`,
  retry: "Réessayer",
  publishedOn: (at: number) => `publiée le ${day.format(at)}`,
  record: "Voir la fiche",
  none: (from: number) => `Rien de publié à moins de 25 km de ce point dans cette source depuis le ${since(from)}. ${nothingSaid}`,
  noneInRegion: (area: string, from: number) => `Rien de publié par le service (${area}) dans cette source depuis le ${since(from)}. ${nothingSaid}`,
  noneRecent: `Rien de publié ces 7 derniers jours à moins de 25 km dans cette source. ${nothingSaid}`,
  dropped: (count: number) => `${count} signalement${count > 1 ? "s" : ""} sans position ou sans date lisible n${count > 1 ? "e sont" : "'est"} pas montré${count > 1 ? "s" : ""}.`,
  older: (count: number, from: number) => `Plus anciennes, depuis le ${since(from)} (${count})`,
  received: (at: number) => `Liste lue le ${day.format(at)} à ${hour.format(at)} (heure d’Europe centrale).`,
  source: "Source :",
  via: "via",
  extract: ", champs choisis et traduits par AlpiSafe, licence",
  layer: {
    label: "Avalanches signalées (Euregio, Carinthie)",
    close: "Fermer",
    group: "Avalanches signalées",
    marker: (place: string | null) => `Avalanche signalée : ${place ?? "lieu non nommé"}`,
    hint: (from: number) => `Des avalanches passées, pas une carte du danger. Depuis le ${since(from)}. Touche un point pour le détail.`,
    bubble: (count: number) =>
      `${count > 1 ? "Avalanches passées" : "Avalanche passée"}. Ce point n’est ni le bulletin d’avalanche ni une indication du danger. Un versant sans point n’est pas un versant sans avalanche.`,
    samePosition: (count: number) => `${count} avalanches signalées à la même position`,
    zoom: "Approche la carte des quatre régions (zoom 7 ou plus) pour voir les points.",
    none: (from: number) => `Rien de publié dans cette source pour les régions à l’écran depuis le ${since(from)}. ${nothingSaid}`,
    noneFor: (areas: string) => `Rien de publié dans cette source pour : ${areas}.`,
    shown: (count: number) =>
      `${count === 1 ? "1 avalanche signalée posée" : `${count} avalanches signalées posées`}. Un endroit sans point n’est pas un endroit sans avalanche.`,
    imprecise: (count: number) =>
      count === 1 ? "1 avalanche à position trop imprécise n’est pas posée." : `${count} avalanches à position trop imprécise ne sont pas posées.`,
  },
};
