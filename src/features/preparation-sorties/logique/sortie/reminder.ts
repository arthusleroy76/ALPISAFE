/**
 * Un rappel de matériel par activité et par saison : des lignes courtes, écrites par AlpiSafe avec ses propres mots,
 * jamais recopiées d'une liste d'éditeur. Ce n'est ni une liste complète ni une liste à respecter.
 */
import { addItem, type Item } from "./checklist";
import { ACTIVITIES } from "./rating";
import { frAtelier } from "@/shared/i18n/fr-atelier";

export const REMINDER_SEASONS = [
  { id: "hiver", label: "Hiver" },
  { id: "printemps", label: "Printemps" },
  { id: "ete-automne", label: "Été et automne" },
] as const;
export type ReminderSeason = (typeof REMINDER_SEASONS)[number]["id"];

/** La cotation ne connaît pas ces deux pratiques : elles n'existent que dans le rappel. */
export const REMINDER_ACTIVITIES = [
  ...ACTIVITIES,
  { id: "raquettes", label: "Raquettes" },
  { id: "cascade-glace", label: "Cascade de glace" },
] as const;
export type ReminderActivity = (typeof REMINDER_ACTIVITIES)[number]["id"];

export type ReminderLine = { id: string; label: string };
type LineId = keyof typeof frAtelier.reminder.lines;

const BASE: LineId[] = ["eau", "frontale", "premiers-secours", "couverture", "telephone", "carte-hors-ligne", "soleil", "couches"];

const BY_ACTIVITY: Record<ReminderActivity, LineId[]> = {
  randonnee: ["chaussures-marche", "batons"],
  alpinisme: ["casque", "baudrier", "corde", "piolet-crampons", "chaussures-alpi"],
  ski: ["skis-peaux", "chaussures-ski", "casque"],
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

/** Sur neige : ski et cascade de glace toujours, randonnée l'hiver, alpinisme et raquettes l'hiver et au printemps. Sans activité choisie : rien. */
export function showsAvalanche(activity: ReminderActivity | "", season: ReminderSeason): boolean {
  if (activity === "ski" || activity === "cascade-glace") return true;
  if (activity === "raquettes") return season !== "ete-automne";
  if (activity === "randonnee") return season === "hiver";
  if (activity === "alpinisme") return season !== "ete-automne";
  return false;
}

export function reminderLines(activity: ReminderActivity | "", season: ReminderSeason): ReminderLine[] {
  const ids: LineId[] = [...BASE, ...(activity ? BY_ACTIVITY[activity] : []), ...BY_SEASON[season], ...(showsAvalanche(activity, season) ? (["avalanche"] as LineId[]) : [])];
  return [...new Set(ids)].map((id) => ({ id, label: frAtelier.reminder.lines[id] }));
}

/** La saison d'une date « AAAA-MM-JJ » : hiver de décembre à février, printemps de mars à mai. `null` si la date n'est pas lisible. */
export function seasonOfDate(date: string): ReminderSeason | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const month = match ? Number(match[2]) : 0;
  if (month < 1 || month > 12) return null;
  return month <= 2 || month === 12 ? "hiver" : month <= 5 ? "printemps" : "ete-automne";
}

/** D'où viennent la saison et l'activité affichées. Sans activité, rien ne doit laisser croire que la liste est adaptée. */
export function reminderHint(activity: ReminderActivity | "", derivedSeason: ReminderSeason | null, seasonPicked: boolean, activityFromOuting = false): string {
  const t = frAtelier.reminder;
  const dated = derivedSeason !== null && !seasonPicked;
  if (!activity) return dated ? `${t.seasonFromDate} ${t.activityUnknown}` : t.activityUnknown;
  if (derivedSeason === null && !seasonPicked) return t.noDate;
  return dated || activityFromOuting ? t.fromSortie : "";
}

export const toggleTicked = (ticked: string[], id: string) => (ticked.includes(id) ? ticked.filter((other) => other !== id) : [...ticked, id]);

/** Identifiants cochés relus du stockage de l'appareil. */
export function parseTicked(raw: string | null): string[] {
  try {
    const data: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(data) ? [...new Set(data.filter((id): id is string => typeof id === "string"))] : [];
  } catch {
    return [];
  }
}

/** Ajoute à la checklist de la sortie les lignes qui manquent, décochées : rien n'est retiré. */
export const addReminder = (items: Item[], lines: ReminderLine[]) => lines.reduce<Item[]>((list, line) => addItem(list, line.label), items);
