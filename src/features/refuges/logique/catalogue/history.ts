/**
 * Les valeurs qu'OpenStreetMap a remplacées d'un import au suivant. Ni une apparition ni une disparition : une valeur
 * qui n'est plus écrite n'est pas un « non », et une de nos règles de lecture peut l'avoir retirée.
 */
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

const same = (a: string[], b: string[]) => a.length === b.length && a.every((value, n) => value === b[n]);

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
    if (!from.length || !to.length || same(from, to) || same(valuesOf(publishable, field), to)) return [];
    return [{ field, source: "osm", from, to, ...dates }];
  });
}

/** Le plus récent d'abord, à dates égales dans l'ordre des champs. */
export const newestFirst = (changes: Change[]) =>
  [...changes].sort((a, b) => b.by.localeCompare(a.by) || TRACKED.indexOf(a.field) - TRACKED.indexOf(b.field));
