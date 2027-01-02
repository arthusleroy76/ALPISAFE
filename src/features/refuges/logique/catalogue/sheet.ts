/** Les lignes d'une fiche, dans l'ordre d'affichage. Les textes sont choisis par le composant. */
import { isDay } from "@/shared/validation/read";
import { CONTACT_FIELDS, lastKnownValues, readState, SERVICE_FIELDS, VALID_DAYS, valueKey, type Claim, type ClaimField, type State } from "./claims";
import { changesToShow } from "./history";
import type { Change, Reference, Structure } from "./structure";

/** `value` n'est donnée que si l'information est assez récente et que les sources ne se contredisent pas. */
export type Fact = {
  field: ClaimField; status: "actuel" | "ancien" | "contradictoire" | "inconnu"; value: string | null;
  /** La plus récente d'abord. */
  claims: Claim[];
  /** Parmi elles, les périmées, quand un refuge a plusieurs contacts : chacune doit le dire. */
  outdated?: Claim[];
};

export type SheetRow =
  | ({ row: "identite" } & Pick<Structure, "name" | "otherNames" | "category">)
  | ({ row: "lieu" } & Pick<Structure, "lat" | "lng" | "altitude" | "countries" | "region" | "massif">)
  | { row: "ouverture" | "gardiennage" | "presence" | "espaceHiver" | "acces" | "reservation"; state: State; lastKnown: Claim[]; facts: Fact[] }
  | { row: "services"; facts: Fact[] }
  /** Ce qui a été vérifié, par jour, le plus récent d'abord. */
  | { row: "confirmation"; checks: { day: string; fields: ClaimField[] }[] }
  /** Absente quand il n'y a aucun changement à montrer. */
  | { row: "changements"; changes: Change[] }
  | { row: "sources"; references: Reference[]; missingSince: string | null; facts: Fact[] };

const DAY_MS = 86_400_000;

export function factOf({ claims }: Pick<Structure, "claims">, field: ClaimField, today: string): Fact {
  const day = (claim: Claim) => [claim.confirmedOn, claim.sourceDate].find((value) => isDay(value) && value <= today) ?? "";
  const known = claims.filter((claim) => claim.field === field).sort((a, b) => day(b).localeCompare(day(a)));
  const current = known.filter((claim) =>
    day(claim) !== "" && (Date.parse(today) - Date.parse(day(claim))) / DAY_MS <= (claim.validDays ?? VALID_DAYS[field]));
  const values = new Set(current.map(valueKey));
  const status = !known.length ? "inconnu" : !current.length ? "ancien" : values.size > 1 ? "contradictoire" : "actuel";
  const several = status === "contradictoire" && (CONTACT_FIELDS as readonly ClaimField[]).includes(field);
  const outdated = several ? known.filter((claim) => !current.includes(claim)) : [];
  return { field, status, value: status === "actuel" ? current[0].value : null, claims: known, ...(outdated.length && { outdated }) };
}

export function sheet(structure: Structure, today: string): SheetRow[] {
  const { name, otherNames, category, lat, lng, altitude, countries, region, massif, references, missingSince } = structure;
  const facts = (...fields: ClaimField[]) => fields.map((field) => factOf(structure, field, today));
  const state = (row: "ouverture" | "gardiennage" | "presence" | "espaceHiver" | "acces" | "reservation", ...fields: ClaimField[]): SheetRow => {
    const read = readState(structure, row, today);
    return { row, state: read, lastKnown: read.lastKnown ? lastKnownValues(structure, row, today) : [], facts: facts(...fields) };
  };
  const confirmed = new Map<ClaimField, string>();
  for (const { field, confirmedOn } of structure.claims) {
    if (isDay(confirmedOn) && confirmedOn <= today && confirmedOn > (confirmed.get(field) ?? "")) confirmed.set(field, confirmedOn);
  }
  const checks = [...new Set(confirmed.values())].sort().reverse()
    .map((day) => ({ day, fields: [...confirmed.keys()].filter((field) => confirmed.get(field) === day) }));
  const changes = changesToShow(structure);
  return [
    { row: "identite", name, otherNames, category },
    { row: "lieu", lat, lng, altitude, countries, region, massif },
    state("ouverture", "periodeHabituelle", "fermeACle"),
    state("gardiennage", "exploitant"),
    state("presence"),
    state("espaceHiver", "espaceHiverExistant", "capaciteHiver"),
    state("acces"),
    state("reservation", "reservationPossible", "siteReservation", ...CONTACT_FIELDS),
    { row: "services", facts: facts("capacite", "lits", "eau", ...SERVICE_FIELDS, "cuisine", "chiens", "especes", "carte", "nuitee") },
    { row: "confirmation", checks },
    ...(changes.length ? [{ row: "changements" as const, changes }] : []),
    { row: "sources", references, missingSince, facts: facts("site") },
  ];
}
