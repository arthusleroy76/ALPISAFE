/**
 * Les zones de bulletin que la trace traverse : ce qui en est gardé, sa lecture défensive et les phrases communes à
 * Conditions, Relire, la synthèse et les fiches de dangers. Aucun classement par degré, aucun degré « de la sortie ».
 */
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { number, record } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { zoneTexts as t } from "@/shared/i18n/fr-point-haut";
import { formatDistance } from "@/shared/trace/format";
import { BULLETIN_SERVICES, BULLETIN_ZONES, bulletinStanding, readBulletins, type BulletinExtract, type BulletinService } from "./bulletin";
import { sweep } from "./draft";
import { trackKey } from "./terrain";

/** `aucun` : le service répond sans bulletin pour la zone. `panne` : il ne répond pas. Ni l'un ni l'autre n'est « hors zone ». */
const STATUSES = ["lu", "aucun", "expire", "panne"] as const;
export type ZoneEntry = {
  /** Service et zone : la clé de fusion. */
  key: string;
  service: BulletinService;
  name: string;
  /** La zone du point haut d'abord, puis l'ordre de la trace. */
  order: number;
  track: string;
  day: string;
  readAt: number;
  lengthM: number;
  totalM: number;
  high: boolean;
  status: (typeof STATUSES)[number];
  extract: BulletinExtract | null;
};
/** La part de la trace hors de toute zone de bulletin branché. */
export type ZoneArea = { uncoveredM: number; totalM: number; startOutside: boolean };
export type KeptZone = { entry: ZoneEntry; stale: boolean };

const ZONES_KEPT = 30;

function readEntry(value: unknown): ZoneEntry[] {
  const data = record(value);
  if (!data) return [];
  const service = BULLETIN_SERVICES.find((item) => item === data.service);
  const status = STATUSES.find((item) => item === data.status);
  const [order, readAt, lengthM, totalM] = [data.order, data.readAt, data.lengthM, data.totalM].map(number);
  const { key, name, track, day } = data;
  if (!service || !status || order === null || readAt === null || lengthM === null || totalM === null) return [];
  if (typeof key !== "string" || typeof name !== "string" || typeof track !== "string" || typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return [];
  const extract = readBulletins({ [service]: data.extract })[service] ?? null;
  // Un extrait abîmé se lirait « sans degré » : l'entrée est alors écartée.
  if (status === "lu" && !extract) return [];
  return [{ key: key.slice(0, 80), service, name: name.slice(0, 200), order, track: track.slice(0, 20), day, readAt, lengthM, totalM, high: data.high === true, status, extract }];
}

export const readZones = (value: unknown): ZoneEntry[] =>
  Object.values(record(value) ?? {}).slice(0, ZONES_KEPT).flatMap(readEntry).sort((a, b) => a.order - b.order);

type Current = Pick<SavedOuting, "main" | "details" | "prep">;

export const zoneStale = (entry: ZoneEntry, { main, details }: Pick<SavedOuting, "main" | "details">) =>
  !main || entry.track !== trackKey(main.text) || entry.day !== details.date;

/** Sans trace, aucune zone : seul le bulletin du lieu choisi compte. */
export const keptZones = (outing: Current): KeptZone[] =>
  outing.main ? readZones(outing.prep?.zones).map((entry) => ({ entry, stale: zoneStale(entry, outing) })) : [];

/**
 * La nouvelle lecture remplace l'ancienne. Un service qui ne répond pas n'efface pas ce qui avait été lu chez lui
 * pour la même trace et le même jour.
 */
export function mergeZoneRead(previous: unknown, fresh: ZoneEntry[]): Record<string, ZoneEntry> {
  const before = readZones(previous);
  const kept = BULLETIN_SERVICES.flatMap((service) => {
    const now = fresh.filter((entry) => entry.service === service);
    if (!now.length || !now.every((entry) => entry.status === "panne")) return now;
    const read = before.filter((entry) => entry.service === service && entry.status !== "panne" && entry.track === now[0].track && entry.day === now[0].day);
    return read.length ? read : now;
  });
  return Object.fromEntries(kept.map((entry) => [entry.key, entry]));
}

/** Les zones lues sous la trace, à côté de `bulletins`. La trace a pu changer pendant la lecture. */
export function withZones(outing: SavedOuting, zones: ZoneEntry[]): SavedOuting {
  const track = outing.main && trackKey(outing.main.text);
  if (!outing.prep || !track || zones.some((entry) => entry.track !== track)) return outing;
  const merged = mergeZoneRead(outing.prep.zones, zones);
  const prep = { ...outing.prep, zones: merged };
  if (!Object.keys(merged).length) delete (prep as Partial<typeof prep>).zones;
  return sweep({ ...outing, prep });
}

export const zoneLabel = ({ service, name }: ZoneEntry) => `${t.services[service]}, ${name}`;

export function startSentence(area: ZoneArea | undefined, entries: ZoneEntry[]): string | null {
  return area?.startOutside && entries.length ? t.startOutside(entries.map(zoneLabel).join(" ; ")) : null;
}

/** En dessous, la longueur arrondie se lirait « 0 m » : la trace ne fait qu'effleurer la zone. */
const SHORT_M = 50;
export function zoneShare({ lengthM, totalM, high }: ZoneEntry): string {
  if (lengthM >= SHORT_M) return t.share(formatDistance(lengthM), formatDistance(totalM), high);
  return high ? t.highOnly : t.under(formatDistance(SHORT_M), formatDistance(totalM));
}

/** `current` : un bulletin à jour pour cette trace et ce jour. `old` : lu ailleurs ou expiré. `missing` : aucun. */
export type ZoneStanding = "current" | "old" | "missing";
export function zoneStanding({ entry, stale }: KeptZone, date: string, now: number): ZoneStanding {
  if (!entry.extract) return entry.status === "expire" ? "old" : "missing";
  return stale || bulletinStanding(entry.extract, date, now).state === "expire" ? "old" : "current";
}

/** Les problèmes d'avalanche tels que la zone les publie ; rien pour un bulletin expiré. */
export function zoneProblems({ entry }: KeptZone, date: string, now: number): string {
  const { extract } = entry;
  if (!extract || bulletinStanding(extract, date, now).state === "expire") return "";
  const problems = extract.problems.map((problem) => t.problem(problem.label, t.periods[problem.period], problem.elevation, problem.aspects));
  return [
    problems.length ? t.problems(problems.join(" ; ")) : "",
    // Météo-France donne ses pentes pour le massif entier, pas par problème.
    extract.service === "france" && extract.aspects.length ? t.dangerous(extract.aspects) : "",
  ].filter(Boolean).join(" ");
}

/** Une zone en une phrase : le degré tel que publié et sa validité, ou pourquoi il n'y en a pas. */
export function zoneSentence({ entry, stale }: KeptZone, date: string, now: number): string {
  const head = t.head(zoneLabel(entry), zoneShare(entry));
  const { extract } = entry;
  const said = [head];
  if (!extract) said.push(t[entry.status === "lu" ? "aucun" : entry.status]);
  else {
    const until = new Intl.DateTimeFormat("fr-FR", { timeZone: BULLETIN_ZONES[entry.service], day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(extract.validTo).replace(":", " h ");
    const { state, covers } = bulletinStanding(extract, date, now);
    if (state === "expire") said.push(t.expired(until));
    else {
      const degrees = extract.ratings.map((rating) => [rating.level === null ? rating.word : t.degree(rating.level, rating.subdivision, rating.word), rating.elevation, t.periods[rating.period]].filter(Boolean).join(", "));
      said.push(t.published(degrees.length ? degrees.join(" ; ") : t.noDegree, until));
    }
    if (covers === false) said.push(t.notCovered(longDate(date)));
  }
  if (stale) said.push(t.stale);
  return said.join(" ");
}
