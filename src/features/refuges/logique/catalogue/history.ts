/**
 * Les valeurs qu'OpenStreetMap a remplacées d'un import au suivant. Ni une apparition ni une disparition : une valeur
 * qui n'est plus écrite n'est pas un « non », et une de nos règles de lecture peut l'avoir retirée.
 */
import { isEveryDay, parseOpeningHours, type Dates, type Rule } from "@/features/refuges/logique/opening-hours";
import { isDay } from "@/shared/validation/read";
import { fitsNature, SERVICE_FIELDS, STATE_VALUES, type Claim, type ClaimField, type StateField } from "./claims";
import type { Change, Structure } from "./structure";

/** Ni les sites ni l'exploitant : des liens et des noms ne disent pas que le lieu a évolué. */
const TRACKED: ClaimField[] = [
  ...(Object.keys(STATE_VALUES) as StateField[]), "periodeHabituelle", "espaceHiverExistant", "capaciteHiver", "capacite", "lits", "eau",
  ...SERVICE_FIELDS, "reservationPossible", "cuisine", "chiens", "especes", "carte", "nuitee", "fermeACle",
];

const valuesOf = (claims: Claim[], field: ClaimField) =>
  [...new Set(claims.filter((claim) => claim.source === "osm" && claim.field === field && claim.value !== "inconnu").map((claim) => claim.value))].sort();

const datesKey = ({ from, to }: Dates) => `${from.month}.${from.day}-${to?.month}.${to?.day}`;
/** La clé de « à toute heure » écrit avec des jours (« Mo-Su 00:00-24:00 ») : la même chose que « 24/7 ». */
const ALWAYS = JSON.stringify([{ dates: [], days: [], times: ['"anytime"'], closed: false, comment: null }]);

const sorted = <T>(items: T[]) => items.map((item) => JSON.stringify(item)).sort();

/** Une règle sans ses écritures équivalentes : l'ordre dans une liste, « Mo-Su » à côté d'heures, le mot « open ». */
function ruleKey({ dates, days, times, closed, comment }: Rule) {
  const everyDay = days.length === 1 && isEveryDay(days[0]) && (dates.length > 0 || times.length > 0 || closed);
  return { dates: dates.map(datesKey).sort(), days: everyDay ? [] : sorted(days), times: sorted(times), closed, comment };
}

/**
 * Pour la période habituelle, les règles lues ; le texte écrit quand elles ne sont pas lisibles. Entre de simples
 * périodes l'ordre ne compte pas ; avec des jours, des heures, un « fermé » ou un commentaire, il compte.
 */
function meaningOf(field: ClaimField, value: string): string {
  const read = field === "periodeHabituelle" ? parseOpeningHours(value) : null;
  if (read === null) return value;
  if (read === "always") return "toujours";
  const rules = read.map(ruleKey);
  if (rules.every((rule) => !rule.days.length && !rule.times.length && !rule.closed && rule.comment === null)) {
    return rules.flatMap((rule) => rule.dates).sort().join(";");
  }
  const meaning = JSON.stringify(rules);
  return meaning === ALWAYS ? "toujours" : meaning;
}

/** Vrai quand un ensemble contient l'autre : des valeurs ajoutées ou retirées, aucune remplacée. */
function nested(field: ClaimField, a: string[], b: string[]): boolean {
  const [x, y] = [a, b].map((values) => new Set(values.map((value) => meaningOf(field, value))));
  return x.size > 0 && y.size > 0 && ([...x].every((value) => y.has(value)) || [...y].every((value) => x.has(value)));
}

const osmDates = ({ references }: Structure) =>
  new Map(references.filter((reference) => reference.source === "osm").map((reference) => [reference.ref, reference.sourceDate]));

/**
 * Les bornes du changement, ou `null` si les objets diffèrent ou si aucune date connue n'a avancé. Seuls les objets
 * modifiés bornent ; un objet dont la date d'avant est inconnue laisse la première borne inconnue.
 */
function boundsOf(before: Structure, now: Structure): Pick<Change, "after" | "by"> | null {
  const [old, next] = [osmDates(before), osmDates(now)];
  if (old.size !== next.size || [...next.keys()].some((ref) => !old.has(ref))) return null;
  const advanced: string[] = [];
  const latest: string[] = [];
  let unbounded = false;
  for (const [ref, date] of next) {
    const previous = old.get(ref)!;
    if (!isDay(previous)) unbounded = true;
    else if (isDay(date) && date > previous) advanced.push(previous);
    else continue;
    if (isDay(date)) latest.push(date);
  }
  if (!advanced.length) return null;
  return { after: unbounded ? null : advanced.sort()[0], by: latest.sort().at(-1)! };
}

export function changesBetween(before: Structure, now: Structure): Change[] {
  const dates = boundsOf(before, now);
  if (!dates) return [];
  // La nature du lieu retire des valeurs : celles d'avant qu'elle ne laisserait plus publier ne comptent pas.
  const publishable = before.claims.filter((claim) => fitsNature(claim, now.category));
  return TRACKED.flatMap((field): Change[] => {
    const [from, to] = [valuesOf(before.claims, field), valuesOf(now.claims, field)];
    if (!from.length || !to.length || nested(field, from, to) || nested(field, valuesOf(publishable, field), to)) return [];
    return [{ field, source: "osm", from, to, ...dates }];
  });
}

/** Le plus récent d'abord, à dates égales dans l'ordre des champs. */
export const newestFirst = (changes: Change[]) =>
  [...changes].sort((a, b) => b.by.localeCompare(a.by) || TRACKED.indexOf(a.field) - TRACKED.indexOf(b.field));

/**
 * Les lignes à montrer. Quand la dernière valeur notée d'un champ n'est plus celle de la fiche (retirée par la source ou
 * par une de nos règles, données plus anciennes relues), « remplacée par » la republierait : le champ n'en a aucune.
 */
export function changesToShow({ claims, history = [] }: Pick<Structure, "claims" | "history">): Change[] {
  const meanings = (field: ClaimField, values: string[]) => [...new Set(values.map((value) => meaningOf(field, value)))].sort().join("\n");
  return history.filter(({ field }) => {
    const latest = history.find((change) => change.field === field)!;
    return meanings(field, latest.to) === meanings(field, valuesOf(claims, field));
  });
}
