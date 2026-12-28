/** La règle de l'horaire, dite avec sa source. Valeurs et phrases : avis montagne du 28/12/2026. */
import type { ActivityId } from "./rating";
import type { Rule, Schedule, Timing } from "./schedule";

const SKI = "Règle : Club alpin allemand, hiver (300 à 400 m de montée et 4 à 5 km par heure ; descente au tiers de la montée).";
const SKI_DESCENT = "Descente comptée au tiers du temps qu’il faudrait pour la remonter. Pour une traversée, c’est une adaptation d’AlpiSafe, pas la règle publiée.";
const HIKE = "Règles : Club alpin allemand (300 m de montée, 500 m de descente, 4 km par heure) et swisstopo (400 m, 800 m, 4 km). La fourchette compare ces deux règles, elle ne mesure pas ton allure.";
const OUTSIDE = "Ton temps peut sortir de cette fourchette : neige, trace à faire, portage, niveau à ski, taille du groupe, fatigue et passages techniques ne sont pas comptés.";
const UNCOUNTED = "ne compte ni l’assurage, ni l’encordement, ni les rappels, ni l’attente.";
const WALK_ONLY = `Règle de marche seule (Club alpin allemand). Elle ${UNCOUNTED}`;
const ROPED: readonly (ActivityId | "")[] = ["alpinisme", "escalade", "via-ferrata"];
export const PAUSES_NOTE = "Pauses et manipulations (peaux, crampons, encordement) : à ajouter toi-même. AlpiSafe ne les estime pas.";

export const RULE_SOURCES = [
  { label: "Club alpin allemand, randonnée", url: "https://www.alpenverein.de/artikel/tourenplanung-so-planst-du-deine-bergwanderung_33b4c02b-bb81-492e-be09-8213b2d00649" },
  { label: "Club alpin allemand, hiver", url: "https://www.alpenverein.de/artikel/so-geht-das-tourenplanung-basic-fuer-den-winter_fbf65d15-e68d-455b-99d9-3bf88208c5e3" },
  { label: "swisstopo", url: "https://www.swisstopo.admin.ch/en/time-management" },
] as const;
export const RULES_READ_ON = "28/12/2026";

export function ruleLines(rule: Rule, activity: ActivityId | "", pace: Timing["pace"]): string[] {
  if (rule === "ski") return [SKI, SKI_DESCENT, OUTSIDE];
  if (rule === "randonnee") return [HIKE, OUTSIDE];
  if (rule === "tes-vitesses") {
    const own = `Tes vitesses : ${pace.flatKmH} km/h à plat, ${pace.ascentMH} m/h en montée, ${pace.descentMH} m/h en descente. Elles remplacent la règle de l’activité.`;
    return ROPED.includes(activity) ? [own, `L’horaire ${UNCOUNTED}`] : [own];
  }
  return [activity ? WALK_ONLY : "Règle de marche (Club alpin allemand)."];
}

/** À dire près de l'heure d'arrivée : sur une trace qui ne fait que monter, elle tombe au sommet. */
export function oneWayLine({ up, down }: Schedule): string | null {
  const missing = down.high === 0 ? "descente" : up.high === 0 ? "montée" : null;
  return missing && `Aucune ${missing} dans cette trace : le retour n’est pas compté.`;
}
