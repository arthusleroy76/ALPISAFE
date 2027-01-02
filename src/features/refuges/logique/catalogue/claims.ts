/**
 * Une information par champ et par source, et la lecture des six états.
 * Aucun état n'est déduit d'un autre : un refuge fermé peut avoir son espace hiver disponible.
 */
import { isDay } from "@/shared/validation/read";
import type { Category, SourceId, Structure } from "./structure";

export const STATE_VALUES = {
  ouverture: ["ouvert", "ferme", "inconnu"],
  gardiennage: ["garde", "non-garde", "inconnu"],
  presence: ["present", "absent", "inconnu"],
  espaceHiver: ["disponible", "indisponible", "inconnu"],
  reservation: ["obligatoire", "conseillee", "non-necessaire", "inconnu"],
  acces: ["normal", "restreint", "perturbe", "inconnu"],
} as const;

export type StateField = keyof typeof STATE_VALUES;

/** Équipements tirés des sources : « oui » ou « non » écrits, rien sinon. */
export const SERVICE_FIELDS = ["douche", "toilettes", "chauffage", "matelas", "repas", "electricite", "fauteuil"] as const;

export type ServiceField = (typeof SERVICE_FIELDS)[number];

/**
 * Lus dans la source en plus des services. Absents, ils ne sont pas listés parmi les inconnus ; présents, ils ne
 * changent pas la fiche gardée d'une paire. Le réseau des gardiens ne les déclare pas.
 */
export const EXTRA_FIELDS = ["lits", "cuisine", "chiens", "especes", "carte", "nuitee", "fermeACle", "telephone", "courriel"] as const;

export type ExtraField = (typeof EXTRA_FIELDS)[number];

export type ClaimField =
  | StateField
  | ServiceField
  | ExtraField
  | "periodeHabituelle" | "espaceHiverExistant" | "capacite" | "capaciteHiver" | "eau"
  | "reservationPossible" | "exploitant" | "site" | "siteReservation";

/** Durée de validité d'une confirmation, en jours. Choix à confirmer par la personne. */
export const VALID_DAYS: Record<ClaimField, number> = {
  presence: 2, acces: 7, ouverture: 14, espaceHiver: 60, gardiennage: 120, reservation: 180,
  periodeHabituelle: 730, espaceHiverExistant: 730, capacite: 730, capaciteHiver: 730, eau: 730,
  reservationPossible: 180, exploitant: 730, site: 730, siteReservation: 730,
  douche: 730, toilettes: 730, chauffage: 730, matelas: 730, repas: 365, electricite: 730, fauteuil: 730,
  lits: 730, cuisine: 730, chiens: 365, especes: 365, carte: 365, nuitee: 365, fermeACle: 365,
  telephone: 365, courriel: 365,
};

export type Claim = {
  field: ClaimField; value: string; source: SourceId;
  sourceDate: string | null; collectedOn: string; confirmedOn: string | null; author: string | null;
  level: "importe" | "declare" | "verifie" | "signale";
  /** `null` : la durée par défaut du champ. */
  validDays: number | null;
};

const UNSTAFFED: Category[] = ["cabane", "abri", "bivouac"];

/** Ceux du refuge : les autres natures n'ont personne à joindre. */
export const CONTACT_FIELDS = ["telephone", "courriel"] as const;

/**
 * Sur un refuge gardé, `kitchen` peut désigner la cuisine du gardien, et « gratuit » ou « non fermé » tromperaient :
 * ces valeurs ne sont publiées que pour les lieux sans gardien par nature.
 */
export const fitsNature = ({ field, value }: Pick<Claim, "field" | "value">, category: Category) =>
  (CONTACT_FIELDS as readonly ClaimField[]).includes(field)
    ? category === "refuge"
    : UNSTAFFED.includes(category) || !(field === "cuisine" || (field === "nuitee" && value === "gratuite") || (field === "fermeACle" && value === "non"));

/**
 * Dans une fiche, une capacité du local d'hiver plus grande qu'une capacité, lues toutes deux dans OpenStreetMap : la
 * source se contredit et rien ne dit quel nombre est faux, aucun des deux n'est publié.
 */
export function withoutIncoherentPlaces(claims: Claim[]): { claims: Claim[]; withheld: Claim[] } {
  const places = (claim: Claim) => claim.source === "osm" && (claim.field === "capacite" || claim.field === "capaciteHiver");
  const numbers = (field: ClaimField) => claims.filter((claim) => places(claim) && claim.field === field).map((claim) => Number(claim.value));
  if (!(Math.max(...numbers("capaciteHiver")) > Math.min(...numbers("capacite")))) return { claims, withheld: [] };
  return { claims: claims.filter((claim) => !places(claim)), withheld: claims.filter(places) };
}

export type Reliability = "confirme" | "declare" | "a-actualiser" | "signalement" | "inconnu";

export type State = { value: string; reliability: Reliability; claim: Claim | null; lastKnown: Claim | null };

const RANK = { verifie: 3, declare: 2, importe: 1, signale: 0 } as const;
const DAY_MS = 86_400_000;

/** Deux adresses égales à une barre oblique finale près sont la même valeur. */
export const valueKey = ({ field, value }: Claim) => (field === "site" || field === "siteReservation" ? value.replace(/\/$/, "") : value);

/** La première de chaque valeur, dans l'ordre reçu. */
export const distinctValues = (claims: Claim[]) =>
  claims.filter((claim, position) => claims.findIndex((other) => valueKey(other) === valueKey(claim)) === position);

/** Valeurs qu'une source a écrites pour un état, hors signalements. */
const written = (structure: Pick<Structure, "claims">, field: StateField) => structure.claims.filter((claim) =>
  claim.field === field && claim.level !== "signale" && claim.value !== "inconnu" && (STATE_VALUES[field] as readonly string[]).includes(claim.value));

const pastDay = (day: string | null, today: string) => (isDay(day) && day <= today ? day : null);

/** Jour où la valeur a été affirmée. Pour un import, la date de modification chez la source ne suffit pas. */
function confirmedDay(claim: Claim, today: string): string | null {
  if (claim.confirmedOn !== null) return pastDay(claim.confirmedOn, today);
  return claim.level === "importe" ? null : pastDay(claim.sourceDate, today);
}

const expired = (claim: Claim, day: string, today: string) =>
  (Date.parse(today) - Date.parse(day)) / DAY_MS > (claim.validDays ?? VALID_DAYS[claim.field]);

export function readState(structure: Pick<Structure, "claims">, field: StateField, today: string): State {
  const claims = structure.claims.filter((claim) => claim.field === field);
  const values = written(structure, field).map((claim) => ({ claim, day: confirmedDay(claim, today) }));
  const valid = values
    .filter(({ claim, day }) => day !== null && !expired(claim, day, today))
    .sort((a, b) => RANK[b.claim.level] - RANK[a.claim.level] || b.day!.localeCompare(a.day!));
  const best = valid[0];
  const fresh = best?.claim ?? null;
  // Autre valeur le même jour, ou plus récente d'une autre voix : la valeur reste, la confiance baisse.
  const contradicted = valid.some(({ claim, day }) =>
    claim.value !== best.claim.value &&
    (day === best.day || (day! > best.day! && (claim.source !== best.claim.source || claim.author !== best.claim.author))));
  const last = fresh ? null : lastKnownValues(structure, field, today)[0] ?? null;
  // Un signalement non daté reste affiché : il ne fait qu'abaisser la confiance.
  const reported = claims.some((claim) => {
    const day = confirmedDay(claim, today);
    return claim.level === "signale" && (day === null || !expired(claim, day, today));
  });
  const reliability: Reliability = reported || contradicted
    ? "signalement"
    : fresh ? (fresh.level === "verifie" ? "confirme" : "declare") : last ? "a-actualiser" : "inconnu";
  return { value: fresh?.value ?? "inconnu", reliability, claim: fresh, lastKnown: last };
}

/** Les valeurs écrites pour un état, sans répétition, la plus récente d'abord. */
export function lastKnownValues(structure: Pick<Structure, "claims">, field: StateField, today: string): Claim[] {
  const day = (claim: Claim) => pastDay(claim.confirmedOn, today) ?? pastDay(claim.sourceDate, today) ?? "";
  return distinctValues(written(structure, field).sort((a, b) => day(b).localeCompare(day(a))));
}
