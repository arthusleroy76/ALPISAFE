/**
 * Un rappel de matériel par activité et par saison : des lignes courtes, écrites par AlpiSafe avec ses propres mots,
 * jamais recopiées d'une liste d'éditeur. Ce n'est ni une liste complète ni une liste à respecter.
 */
import { addItem, type Item } from "./checklist";
import { ACTIVITIES } from "./rating";
import { REMINDER_SEASONS, seasonOfDate, type ReminderSeason } from "./season";
import { frRappel } from "@/shared/i18n/fr-rappel";

export { REMINDER_SEASONS, seasonOfDate, type ReminderSeason };

/** La cotation ne connaît pas ces deux pratiques : elles n'existent que dans le rappel. */
export const REMINDER_ACTIVITIES = [
  ...ACTIVITIES,
  { id: "raquettes", label: "Raquettes" },
  { id: "cascade-glace", label: "Cascade de glace" },
] as const;
export type ReminderActivity = (typeof REMINDER_ACTIVITIES)[number]["id"];

/** `scope` : ce que la source dit à emporter par chacun, ou une fois pour le groupe. Absent quand elle n'en dit rien. */
export type ReminderLine = { id: string; label: string; scope?: "chacun" | "groupe" };
type LineId = keyof typeof frRappel.lines;

const BASE: LineId[] = ["eau", "frontale", "premiers-secours", "couverture", "telephone", "carte-hors-ligne", "soleil", "couches", "boussole", "altimetre", "sifflet", "couteau"];

/** Matériel d'avalanche, et ce que le ski demande en plus. */
const AVALANCHE: LineId[] = ["dva", "pelle", "sonde"];
const SKI_EXTRA: LineId[] = ["piolet-crampons-course", "alerte-satellite"];
/** Sous la trace, un glacier a été lu : de quoi progresser encordé et sortir quelqu'un d'une crevasse. */
const GLACIER: LineId[] = ["baudrier", "casque", "piolet-crampons", "gants-glacier", "corde-glacier", "crevasse-remontee", "crevasse-ancrage"];

const BY_ACTIVITY: Record<ReminderActivity, LineId[]> = {
  randonnee: ["chaussures-marche", "batons"],
  alpinisme: ["casque", "baudrier", "corde", "piolet-crampons", "chaussures-alpi"],
  ski: ["skis-peaux", "chaussures-ski", "casque", ...SKI_EXTRA],
  escalade: ["casque", "baudrier", "corde", "degaines", "assurage", "chaussons"],
  "via-ferrata": ["casque", "baudrier", "set-via-ferrata", "gants-via"],
  raquettes: ["raquettes", "batons-rondelles", "chaussures-marche"],
  "cascade-glace": ["casque", "baudrier", "corde", "piolets-techniques", "crampons-glace", "broches", "gants-rechange"],
};

const BY_SEASON: Record<ReminderSeason, LineId[]> = {
  hiver: ["gants-rechange", "doudoune", "boisson-chaude", "lunettes-neige"],
  printemps: ["froid-matin", "soleil-renforce", "rechange-sec"],
  "ete-automne": ["impermeable", "eau-chaleur", "jours-courts"],
};

/** Sur neige : ski, cascade de glace, alpinisme et raquettes toujours, randonnée l'hiver et au printemps. Sans activité choisie : rien. */
export function showsAvalanche(activity: ReminderActivity | "", season: ReminderSeason): boolean {
  if (activity === "ski" || activity === "cascade-glace" || activity === "alpinisme" || activity === "raquettes") return true;
  return activity === "randonnee" && season !== "ete-automne";
}

const GROUP_LINES = new Set<LineId>(["corde"]);
const EACH_LINES = new Set<LineId>([...AVALANCHE, ...SKI_EXTRA, ...GLACIER.filter((id) => id !== "corde-glacier")]);

export function reminderLines(activity: ReminderActivity | "", season: ReminderSeason, glacier = false): ReminderLine[] {
  const all: LineId[] = [...BASE, ...(activity ? BY_ACTIVITY[activity] : []), ...BY_SEASON[season], ...(showsAvalanche(activity, season) ? AVALANCHE : []), ...(glacier ? GLACIER : [])];
  // La ligne du glacier remplace « selon la course » : pas deux fois le piolet. La corde du reste de la course reste.
  return [...new Set(all)].filter((id) => !(glacier && id === "piolet-crampons-course")).map((id) => {
    if (glacier && id === "corde") return { id, label: frRappel.ropeElsewhere };
    return { id, label: frRappel.lines[id], ...(GROUP_LINES.has(id) ? { scope: "groupe" as const } : EACH_LINES.has(id) ? { scope: "chacun" as const } : {}) };
  });
}

const GLACIER_SAID: (ReminderActivity | "")[] = ["", "alpinisme", "ski", "randonnee", "raquettes"];

/** Ce que le rappel dit de ce qu'il ne liste pas. `glacier` : lu (`true`), rien croisé (`false`), pas lu (absent). */
export function reminderNotes(activity: ReminderActivity | "", season: ReminderSeason, glacier: boolean | undefined): string[] {
  const summer = activity === "randonnee" && season === "ete-automne" ? [frRappel.noAvalancheSummer] : [];
  if (glacier) return [...summer, frRappel.glacier];
  if (!GLACIER_SAID.includes(activity)) return summer;
  return [...summer, glacier === false ? frRappel.glacierNone : frRappel.glacierUnread];
}

/** D'où viennent la saison et l'activité affichées. Sans activité, rien ne doit laisser croire que la liste est adaptée. */
export function reminderHint(activity: ReminderActivity | "", derivedSeason: ReminderSeason | null, seasonPicked: boolean, activityFromOuting = false): string {
  const t = frRappel;
  const dated = derivedSeason !== null && !seasonPicked;
  if (!activity) return dated ? `${t.seasonFromDate} ${t.activityUnknown}` : t.activityUnknown;
  if (derivedSeason === null && !seasonPicked) return t.noDate;
  return dated || activityFromOuting ? t.fromSortie : "";
}

export const toggleTicked = (ticked: string[], id: string) => (ticked.includes(id) ? ticked.filter((other) => other !== id) : [...ticked, id]);

/** Les cases d'une seule sortie à la fois : une clé par sortie s'accumulerait dans le stockage. */
export type Ticked = { outing: string; ticked: string[] };

/** L'ancien format, une liste sans sortie, ne coche rien. */
export function parseTicked(raw: string | null): Ticked {
  try {
    const { outing, ticked } = (raw ? JSON.parse(raw) : {}) as Partial<Record<keyof Ticked, unknown>>;
    if (typeof outing === "string" && Array.isArray(ticked)) return { outing, ticked: [...new Set(ticked.filter((id): id is string => typeof id === "string"))] };
  } catch {
    /* illisible : rien de coché */
  }
  return { outing: "", ticked: [] };
}

/** `keys` : les noms sous lesquels cette sortie a pu noter ses cases. */
export const tickedFor = (kept: Ticked, keys: string[]) => (keys.includes(kept.outing) ? kept.ticked : []);

/** Ajoute à la checklist de la sortie les lignes qui manquent, décochées : rien n'est retiré. */
export const addReminder = (items: Item[], lines: ReminderLine[]) => lines.reduce<Item[]>((list, line) => addItem(list, line.label), items);
