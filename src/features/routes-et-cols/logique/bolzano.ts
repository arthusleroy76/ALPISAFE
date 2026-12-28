/** Annonces de circulation de la province de Bolzano (Open Data Hub, CC0 écrite sur chaque annonce). */
import { number, object, text } from "@/shared/validation/read";
import { clip, isOver, type NatureKey, type RoadEvent } from "@/features/routes-et-cols/logique/events";

const DAY_MS = 86_400_000;
const FIELDS = "Id,Active,Detail,Geo,TagIds,StartTime,EndTime,LastChange,LicenseInfo";

/** Sans filtre de dates, la réponse rend des années d'historique marquées actives. La veille en marge : les fins à la journée. */
export function bolzanoUrl(base: string, now: number) {
  const since = new Date(now - DAY_MS).toISOString().slice(0, 10);
  const rawfilter = `and(in(TagIds.[*],'announcement:traffic-event'),eq(Source,'PROVINCE_BZ'),or(isnull(EndTime),ge(EndTime,'${since}')))`;
  return `${base}?${new URLSearchParams({ pagesize: "500", fields: FIELDS, rawfilter })}`;
}

const BY_TAG: Array<[string, NatureKey]> = [
  ["closure", "closed"], ["road-work", "works"], ["accident", "accident"], ["weather-related", "weather"], ["road-condition", "roadState"],
  ["restriction", "restriction"], ["event", "event"], ["mountain-pass", "pass"], ["hindrance", "hindrance"],
];
/** Le type seul se trompe : des fermetures d'hiver sont codées en simple gêne ou en alternat. */
const WINTER = /WINTERSPERRE|CHIUSURA INVERNALE/i;
const NIGHT = /NACHTSPERRE|CHIUSURA NOTTURNA/i;
/** Annonces qui ne parlent que de vélo : AlpiSafe ne les reprend pas, et l'écran le dit. */
const CYCLING = [
  /^\s*((il|i|la|le|sul|sulla|sui|lungo il|lungo la) )?(percors[oi] |pist[ae] |ret[ei] )?ciclabil/i,
  /^\s*((die|der|das|den|auf der|auf dem|auf den|entlang der|entlang des) )?(übergemeindlichen )?rad(route|routen|weg|wege|wegenetz)\b/i,
];
/** Une annonce « aucune limitation » se lirait comme un feu vert. */
const NOTHING = /^\s*(nessuna limitazione|keine beschränkungen)\.?\s*$/i;

function natures(tags: string[], both: string): NatureKey[] {
  const read: NatureKey[] = [];
  if (WINTER.test(both)) read.push("winterClosed");
  if (NIGHT.test(both)) read.push("nightClosed");
  // Hors annonce de fermeture ou de col, ces mots viennent d'un bulletin qui passe plusieurs cols en revue.
  if (read.length) return tags.some((tag) => tag === "traffic-event:closure" || tag === "traffic-event:mountain-pass") ? read : ["severalPasses"];
  const found = BY_TAG.find(([tag]) => tags.includes(`traffic-event:${tag}`));
  return [found ? found[1] : "other"];
}

const instant = (value: unknown) => {
  const time = Date.parse(text(value));
  return Number.isNaN(time) ? null : time;
};

function readItem(raw: unknown): RoadEvent | null {
  const item = object(raw);
  const detail = object(item.Detail);
  const italian = text(object(detail.it).BaseText);
  const german = text(object(detail.de).BaseText);
  const position = object(object(item.Geo).position);
  const lat = number(position.Latitude);
  const lng = number(position.Longitude);
  const written = italian || german;
  if (item.Active === false || object(item.LicenseInfo).License !== "CC0" || lat === null || lng === null || !written || NOTHING.test(written) || CYCLING.some((start) => start.test(written))) return null;
  const tags = Array.isArray(item.TagIds) ? item.TagIds.map(text) : [];
  const endAt = instant(item.EndTime);
  return {
    id: text(item.Id),
    source: "bolzano",
    natures: natures(tags, `${italian} ${german}`),
    road: null,
    place: null,
    text: [clip(written.replace(/\s+/g, " ").trim())],
    lang: italian ? "it" : "de",
    start: instant(item.StartTime),
    // Une fin à minuit UTC n'est qu'une date : la journée entière compte.
    end: endAt !== null && endAt % DAY_MS === 0 ? endAt + DAY_MS : endAt,
    endAt,
    periods: null,
    published: instant(item.LastChange),
    emitter: null,
    points: [{ lat, lng }],
  };
}

/** `null` : réponse illisible ou coupée en plusieurs pages. */
export function parseBolzano(json: unknown, now: number): RoadEvent[] | null {
  const { Items, TotalPages } = object(json);
  if (!Array.isArray(Items) || (number(TotalPages) ?? 1) > 1) return null;
  const kept = new Map<string, RoadEvent>();
  for (const raw of Items) {
    const event = readItem(raw);
    // La même annonce météo revient à plusieurs identifiants.
    if (event && !isOver(event, now)) kept.set(`${event.text}|${event.points[0].lat},${event.points[0].lng}|${event.start}|${event.end}`, event);
  }
  return [...kept.values()];
}
