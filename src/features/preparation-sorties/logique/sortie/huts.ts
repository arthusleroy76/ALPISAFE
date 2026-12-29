import { fr } from "@/shared/i18n/fr";
import { formatElevation } from "@/shared/trace/format";

/** Les faits d'un refuge de refuges.info, copiés le jour où la personne l'a noté : ils peuvent avoir changé depuis. */
export type KeptHut = {
  id: number;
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

export const HUTS_MAX = 20;
export const HUTS_LICENCE = "https://creativecommons.org/licenses/by-sa/2.0/deed.fr";
const TEXT_MAX = 200;

type Source = Omit<KeptHut, "keptOn"> & Record<string, unknown>;

/** Même liste quand le refuge est déjà noté ou que la liste est pleine. */
export function keepHut(list: KeptHut[], hut: Source, today: string): KeptHut[] {
  if (list.length >= HUTS_MAX || list.some((kept) => kept.id === hut.id)) return list;
  const { id, name, kind, altitude, places, state, link } = hut;
  return [...list, { id, name, kind, altitude, places, state, link, keptOn: today }];
}

export function removeHut(list: KeptHut[], id: number): KeptHut[] {
  return list.some((hut) => hut.id === id) ? list.filter((hut) => hut.id !== id) : list;
}

const record = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
const text = (value: unknown) => (typeof value === "string" ? value.slice(0, TEXT_MAX) : "");
const whole = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null);
/** Un lien n'est gardé que s'il mène chez refuges.info. */
const ownLink = (value: unknown) => (typeof value === "string" && /^https:\/\/www\.refuges\.info\//.test(value) ? value.slice(0, 300) : null);

export function readHuts(value: unknown): KeptHut[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<number>();
  const list: KeptHut[] = [];
  for (const item of value) {
    const raw = record(item);
    const id = raw.id;
    const name = text(raw.name).trim();
    const day = typeof raw.keptOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.keptOn) ? raw.keptOn : null;
    if (typeof id !== "number" || !Number.isInteger(id) || !name || !day || seen.has(id) || list.length >= HUTS_MAX) continue;
    seen.add(id);
    const state = text(raw.state).trim();
    list.push({ id, name, kind: text(raw.kind), altitude: whole(raw.altitude), places: whole(raw.places), state: state || null, link: ownLink(raw.link), keptOn: day });
  }
  return list;
}

const keptDay = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const keptOnText = (hut: KeptHut) => fr.refuges.keptDay(keptDay.format(new Date(`${hut.keptOn}T00:00:00Z`)));

/** Les faits, sans jamais dire « ouvert » : un état absent reste inconnu. */
export function describeHut(hut: KeptHut): string {
  return [
    hut.kind,
    hut.altitude === null ? fr.refuges.noAltitude : formatElevation(hut.altitude),
    fr.refuges.places(hut.places),
    hut.state ? fr.refuges.state(hut.state) : fr.refuges.noState,
  ].join(" · ");
}
