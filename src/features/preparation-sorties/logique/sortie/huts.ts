import { STRUCTURE_ID } from "@/features/refuges/logique/favoris";
import { fr } from "@/shared/i18n/fr";
import { notedPlaceTexts } from "@/shared/i18n/fr-lieux-notes";
import { formatElevation } from "@/shared/trace/format";

/** Des faits copiés le jour où la personne les a notés : ils peuvent avoir changé depuis. */
type Facts = {
  name: string;
  kind: string;
  /** `null` : non renseigné. */
  altitude: number | null;
  places: number | null;
  /** État écrit par les contributeurs, recopié tel quel ; `null` : inconnu, ni ouvert ni fermé. */
  state: string | null;
  link: string | null;
  /** « AAAA-MM-JJ » : jour de la copie. */
  keptOn: string;
};

/**
 * Deux formes, reconnues à `id` : une fiche refuges.info (numéro), ou un lieu du catalogue OpenStreetMap
 * (`STRUCTURE_ID`), sans état ni lien recopiés, avec son numéro refuges.info quand le catalogue le connaît.
 */
export type KeptHut = Facts & ({ id: number; refugesInfo?: never } | { id: string; state: null; link: null; refugesInfo?: number });
/** Ce qui peut se noter : le jour de la copie s'ajoute ici. */
export type NewHut = KeptHut extends infer Hut ? (Hut extends KeptHut ? Omit<Hut, "keptOn"> : never) : never;
type Identity = { id: number | string; refugesInfo?: number };

export const HUTS_MAX = 20;
export const HUTS_LICENCE = "https://creativecommons.org/licenses/by-sa/2.0/deed.fr";
export const HUTS_ODBL = "https://opendatacommons.org/licenses/odbl/1-0/";
const TEXT_MAX = 200;

/** Déjà noté sous son identifiant, ou sous son numéro refuges.info par l'autre source. */
export function isKept(list: KeptHut[], hut: Identity): boolean {
  return list.some((kept) => kept.id === hut.id || kept.id === hut.refugesInfo || kept.refugesInfo === hut.id);
}

/** Même liste quand le lieu est déjà noté ou que la liste est pleine. */
export function keepHut(list: KeptHut[], hut: NewHut, today: string): KeptHut[] {
  if (list.length >= HUTS_MAX || isKept(list, hut)) return list;
  const { name, kind, altitude, places } = hut;
  const facts = { name, kind, altitude, places, keptOn: today };
  if (typeof hut.id === "number") return [...list, { id: hut.id, ...facts, state: hut.state, link: hut.link }];
  const { id, refugesInfo } = hut;
  return [...list, { id, ...facts, state: null, link: null, ...(refugesInfo !== undefined && { refugesInfo }) }];
}

export function removeHut(list: KeptHut[], id: number | string): KeptHut[] {
  return list.some((hut) => hut.id === id) ? list.filter((hut) => hut.id !== id) : list;
}

const record = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
const text = (value: unknown) => (typeof value === "string" ? value.slice(0, TEXT_MAX) : "");
const whole = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null);
/** Un lien n'est gardé que s'il mène chez refuges.info. */
const ownLink = (value: unknown) => (typeof value === "string" && /^https:\/\/www\.refuges\.info\//.test(value) ? value.slice(0, 300) : null);

export function readHuts(value: unknown): KeptHut[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<number | string>();
  const list: KeptHut[] = [];
  for (const item of value) {
    const raw = record(item);
    const id = typeof raw.id === "number" && Number.isInteger(raw.id) ? raw.id : typeof raw.id === "string" && STRUCTURE_ID.test(raw.id) ? raw.id : null;
    const name = text(raw.name).trim();
    const day = typeof raw.keptOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.keptOn) ? raw.keptOn : null;
    if (id === null || !name || !day || seen.has(id) || list.length >= HUTS_MAX) continue;
    seen.add(id);
    const facts = { name, kind: text(raw.kind), altitude: whole(raw.altitude), places: whole(raw.places) };
    if (typeof id === "number") {
      list.push({ id, ...facts, state: text(raw.state).trim() || null, link: ownLink(raw.link), keptOn: day });
    } else {
      const refugesInfo = whole(raw.refugesInfo);
      list.push({ id, ...facts, state: null, link: null, keptOn: day, ...(refugesInfo !== null && { refugesInfo }) });
    }
  }
  return list;
}

/** La fiche d'un lieu : son adresse se construit d'après l'identifiant, elle ne vient jamais du fichier. */
export function hutLink(hut: KeptHut): { href: string; label: string } | null {
  if (typeof hut.id === "string") return { href: `/fr/refuges?fiche=${hut.id}`, label: notedPlaceTexts.sheetLink };
  return hut.link ? { href: hut.link, label: fr.refuges.link } : null;
}

/** Les sources présentes dans la liste : chacune n'est créditée que si elle y est. */
export const hutSources = (list: KeptHut[]) => ({
  refuges: list.some((hut) => typeof hut.id === "number"),
  catalogue: list.some((hut) => typeof hut.id === "string"),
});

const keptDay = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const keptOnText = (hut: KeptHut) => fr.refuges.keptDay(keptDay.format(new Date(`${hut.keptOn}T00:00:00Z`)));

/** Les faits, sans jamais dire « ouvert » : un état absent reste inconnu. Le catalogue ne donne pas la situation du jour. */
export function describeHut(hut: KeptHut): string {
  const facts = [hut.kind, hut.altitude === null ? fr.refuges.noAltitude : formatElevation(hut.altitude), fr.refuges.places(hut.places)];
  if (typeof hut.id === "number") facts.push(hut.state ? fr.refuges.state(hut.state) : fr.refuges.noState);
  return facts.join(" · ");
}
