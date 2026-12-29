/**
 * La liste de ce que la personne a décidé d'emporter. AlpiSafe n'écrit aucune ligne et ne juge jamais la liste
 * complète. Les listes d'éditeurs ne sont pas recopiées (droit de reprise refusé sans accord) : seulement des liens.
 */
import { parseDays } from "./details";
import { ACTIVITIES, type ActivityId } from "./rating";

/** `holders` : les personnes du groupe qui portent la ligne. Absent : personne de noté. */
export type Item = { label: string; done: boolean; holders?: string[] };
export const ITEM_MAX = 80;
export const ITEMS_MAX = 100;

export const SEASONS = [
  { id: "toute", label: "toute l’année" },
  { id: "ete", label: "été" },
  { id: "hiver", label: "hiver" },
] as const;
export type Season = (typeof SEASONS)[number]["id"];
/** `""` : le nombre de jours saisi est hors bornes. */
export type Duration = "jour" | "plusieurs" | "";

/** Un modèle est reconnu par son nom ; il garde les lignes, jamais les cases cochées. */
export type Model = { name: string; activity: ActivityId | ""; season: Season; duration: Duration; labels: string[] };
export const MODEL_NAME_MAX = 60;
export const MODELS_MAX = 30;

const tidy = (raw: string, max: number) => raw.trim().replace(/\s+/g, " ").slice(0, max).trim();
const same = (a: string, b: string) => a.toLocaleLowerCase("fr") === b.toLocaleLowerCase("fr");
const record = (value: unknown) => (value && typeof value === "object" ? value : {}) as Record<string, unknown>;

/** Rend la même liste quand il n'y a rien à ajouter. */
export function addItem(items: Item[], raw: string, done = false): Item[] {
  const label = tidy(raw, ITEM_MAX);
  return !label || items.length >= ITEMS_MAX || items.some((item) => same(item.label, label)) ? items : [...items, { label, done }];
}

export const toggleItem = (items: Item[], label: string) => items.map((item) => (item.label === label ? { ...item, done: !item.done } : item));

export const countDone = (items: Item[]) => items.filter((item) => item.done).length;

const withHolders = ({ label, done }: Item, holders: string[]): Item => (holders.length ? { label, done, holders } : { label, done });

/** Note ou retire une personne sur une ligne ; les porteurs suivent l'ordre du groupe. */
export const setHolder = (items: Item[], label: string, name: string, on: boolean, participants: string[]): Item[] =>
  items.map((item) => (item.label === label ? withHolders(item, participants.filter((other) => (other === name ? on : item.holders?.includes(other)))) : item));

/** Un prénom sorti du groupe ne porte plus rien. Rend la même liste quand il n'y a rien à retirer. */
export function keepHolders(items: Item[], participants: string[]): Item[] {
  if (items.every((item) => item.holders?.every((name) => participants.includes(name)) ?? true)) return items;
  return items.map((item) => (item.holders ? withHolders(item, item.holders.filter((name) => participants.includes(name))) : item));
}

export function readItems(value: unknown): Item[] {
  if (!Array.isArray(value)) return [];
  return value.reduce<Item[]>((items, entry) => {
    const { label, done, holders } = record(entry);
    if (typeof label !== "string") return items;
    const next = addItem(items, label, done === true);
    const names = Array.isArray(holders) ? [...new Set(holders.filter((name): name is string => typeof name === "string" && !!name))] : [];
    return next === items || !names.length ? next : [...items, { ...next[items.length], holders: names }];
  }, []);
}

export function durationOf(days: string): Duration {
  const count = parseDays(days);
  return count === null ? "" : count === 1 ? "jour" : "plusieurs";
}

export function makeModel(name: string, items: Item[], activity: ActivityId | "", season: Season, days: string): Model | null {
  const clean = tidy(name, MODEL_NAME_MAX);
  return clean && items.length ? { name: clean, activity, season, duration: durationOf(days), labels: items.map((item) => item.label) } : null;
}

export const findModel = (models: Model[], name: string) => models.find((model) => same(model.name, tidy(name, MODEL_NAME_MAX)));

/** Le modèle du même nom est remplacé ; rend la même liste quand il n'y a plus de place. */
export function saveModel(models: Model[], next: Model): Model[] {
  if (findModel(models, next.name)) return models.map((model) => (same(model.name, next.name) ? next : model));
  return models.length >= MODELS_MAX ? models : [...models, next];
}

export const removeModel = (models: Model[], name: string) => models.filter((model) => !same(model.name, name));

/** Même activité et même durée d'abord. La saison n'écarte rien : AlpiSafe n'en fixe pas les bornes. */
export function sortModels(models: Model[], activity: ActivityId | "", days: string): { matching: Model[]; others: Model[] } {
  const duration = durationOf(days);
  const fits = (model: Model) => activity !== "" && duration !== "" && model.activity === activity && model.duration === duration;
  return { matching: models.filter(fits), others: models.filter((model) => !fits(model)) };
}

/** Ajoute les lignes manquantes, décochées : rien n'est retiré. */
export const applyModel = (items: Item[], model: Model) => model.labels.reduce<Item[]>((list, label) => addItem(list, label), items);

export function describeModel({ name, activity, season, duration }: Model): string {
  const parts = [
    ACTIVITIES.find((a) => a.id === activity)?.label.toLocaleLowerCase("fr") ?? "activité non précisée",
    SEASONS.find((s) => s.id === season)?.label,
    duration === "jour" ? "1 jour" : duration === "plusieurs" ? "plusieurs jours" : "",
  ];
  return `${name} (${parts.filter(Boolean).join(", ")})`;
}

function readModel(value: unknown): Model | null {
  const { name, activity, season, duration, labels } = record(value);
  if (typeof name !== "string" || !Array.isArray(labels)) return null;
  const items = readItems(labels.map((label) => ({ label })));
  const clean = tidy(name, MODEL_NAME_MAX);
  if (!clean || !items.length) return null;
  return {
    name: clean,
    activity: ACTIVITIES.find((a) => a.id === activity)?.id ?? "",
    season: SEASONS.find((s) => s.id === season)?.id ?? "toute",
    duration: duration === "jour" || duration === "plusieurs" ? duration : "",
    labels: items.map((item) => item.label),
  };
}

/** Modèles relus du stockage de l'appareil. */
export function parseModels(raw: string | null): Model[] {
  let data: unknown = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data.reduce<Model[]>((models, value) => {
    const model = readModel(value);
    return model && !findModel(models, model.name) ? saveModel(models, model) : models;
  }, []);
}

/** Listes relevées le 1er/12/2026 (`docs/sources-et-licences.md`) : liens seulement, rien n'est recopié. */
const PUBLISHED = [
  {
    activity: "ski",
    publisher: "Club Alpin Suisse",
    title: "Équipement de base, courses à ski",
    dated: "mars 2021",
    url: "https://www.sac-cas.ch/fileadmin/Ausbildung_und_Sicherheit/Sicher_unterwegs/Sicher_unterwegs_Skitour/2021_Ausr%C3%BCstungsliste_Skitouren_FR.pdf",
  },
  {
    activity: "randonnee",
    publisher: "FFRandonnée",
    title: "Préparer son sac à dos",
    dated: "juin 2024",
    url: "https://www.ffrandonnee.fr/randonner/conseils/preparer-son-sac-a-dos",
  },
] as const;

export const publishedListsFor = (activity: ActivityId | "") => PUBLISHED.filter((list) => activity === "" || list.activity === activity);
