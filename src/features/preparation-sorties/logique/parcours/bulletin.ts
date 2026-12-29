/**
 * L'extrait d'un bulletin d'avalanche gardé avec une préparation : des valeurs publiées, sans degré calculé ni résumé.
 * Conception : docs/superpowers/specs/2026-12-23-fiche-relire-avalanche-pdf-design.md.
 */
import type { Bra } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { ASPECTS, bulletinAt, bulletinState, LEVELS, PROBLEMS, type Bulletin, type Level } from "@/features/meteo-avalanches/avalanches/logique/common";
import { number, record, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

export const BULLETIN_SERVICES = ["slf", "euregio", "france", "aineva", "aran"] as const;
export type BulletinService = (typeof BULLETIN_SERVICES)[number];
/** L'heure locale du massif, celle dans laquelle chaque service écrit. */
export const BULLETIN_ZONES: Record<BulletinService, string> = { slf: "Europe/Zurich", euregio: "Europe/Rome", france: "Europe/Paris", aineva: "Europe/Rome", aran: "Europe/Madrid" };

const PERIODS = ["all_day", "earlier", "later"] as const;
type Period = (typeof PERIODS)[number];
export type ExtractRating = { level: Level | null; word: string; subdivision: string; elevation: string | null; period: Period; evolution: Level | null };
export type ExtractProblem = { type?: string; label: string; period: Period; elevation: string | null; aspects: string[] };
export type BulletinExtract = {
  service: BulletinService;
  /** Régions nommées par le bulletin, ou massif choisi par la personne pour Météo-France. */
  zone: string;
  authors: string[];
  /** Le lieu pour lequel il a été lu : ailleurs, il n'est plus rendu. */
  place: string;
  readAt: number;
  publishedAt: number | null;
  /** Météo-France n'annonce qu'une fin. */
  validFrom: number | null;
  validTo: number;
  ratings: ExtractRating[];
  problems: ExtractProblem[];
  /** Pentes les plus dangereuses, quand le service les donne pour tout le massif. */
  aspects: string[];
  /** Avis publié en tête du bulletin de Météo-France. */
  warning: string;
};
export type Bulletins = Partial<Record<BulletinService, BulletinExtract>>;

export const pointKey = ({ lat, lng }: Point) => `${lat.toFixed(4)},${lng.toFixed(4)}`;

const cut = (value: unknown, max: number) => (typeof value !== "string" ? "" : value.length > max ? `${value.slice(0, max - 1)}…` : value);
const list = (value: unknown, max: number): unknown[] => (Array.isArray(value) ? value.slice(0, max) : []);
const level = (value: unknown) => ([1, 2, 3, 4, 5] as const).find((known) => known === value) ?? null;
const period = (value: unknown): Period => PERIODS.find((known) => known === value) ?? "all_day";
const elevation = (value: unknown) => cut(value, 80) || null;
const aspects = (value: unknown) => Object.values(ASPECTS).filter((aspect) => Array.isArray(value) && value.includes(aspect));
const isKnownProblem = (value: unknown): value is string => typeof value === "string" && Object.hasOwn(PROBLEMS, value);

function readRating(value: unknown): ExtractRating {
  const data = record(value) ?? {};
  return { level: level(data.level), word: cut(data.word, 40), subdivision: cut(data.subdivision, 2), elevation: elevation(data.elevation), period: period(data.period), evolution: level(data.evolution) };
}

function readProblem(value: unknown): ExtractProblem {
  const data = record(value) ?? {};
  return { ...(isKnownProblem(data.type) && { type: data.type }), label: cut(data.label, 80), period: period(data.period), elevation: elevation(data.elevation), aspects: aspects(data.aspects) };
}

/** `null` : extrait abîmé. Aucun lien n'est relu : l'écran le reconstruit depuis des constantes. */
function readExtract(value: unknown, service: BulletinService): BulletinExtract | null {
  const data = record(value);
  const readAt = number(data?.readAt);
  const validTo = number(data?.validTo);
  const place = cut(data?.place, 40);
  if (!data || data.service !== service || readAt === null || validTo === null || !place) return null;
  return {
    service,
    zone: cut(data.zone, 600),
    authors: list(data.authors, 4).map((name) => cut(name, 120)).filter(Boolean),
    place,
    readAt,
    publishedAt: number(data.publishedAt),
    validFrom: number(data.validFrom),
    validTo,
    ratings: list(data.ratings, 6).map(readRating),
    problems: list(data.problems, 8).map(readProblem),
    aspects: aspects(data.aspects),
    warning: cut(data.warning, 600),
  };
}

export function readBulletins(value: unknown): Bulletins {
  const data = record(value);
  return Object.fromEntries(BULLETIN_SERVICES.flatMap((service) => {
    const extract = readExtract(data?.[service], service);
    return extract ? [[service, extract]] : [];
  }));
}

/** `null` : aucun bulletin pour ce point, ou un bulletin expiré. Un extrait vide ressemblerait à une absence de danger. */
export function extractAt(
  service: Exclude<BulletinService, "france">, bulletins: Bulletin[], point: Point, now: number,
  /** Les producteurs à citer, quand le bulletin ne les nomme pas lui-même (AINEVA). */
  authors?: string[],
): BulletinExtract | null {
  const bulletin = bulletinAt(bulletins, point);
  if (!bulletin || bulletinState(bulletin, now) === "expire") return null;
  return readExtract({
    ...bulletin,
    service,
    zone: bulletin.regions.join(", "),
    authors: authors ?? bulletin.attribution?.map(({ name }) => name),
    place: pointKey(point),
    readAt: now,
    aspects: [],
  }, service);
}

export function extractOfBra(bra: Bra, place: string, now: number): BulletinExtract | null {
  if (now >= bra.validTo) return null;
  return readExtract({
    service: "france",
    zone: bra.massif,
    place,
    readAt: now,
    publishedAt: bra.publishedAt,
    validFrom: null,
    validTo: bra.validTo,
    ratings: bra.levels.map((found) => ({ level: found.level, word: Object.values(LEVELS).find((known) => known.level === found.level)?.word, elevation: found.where, evolution: found.evolution })),
    aspects: bra.aspects,
    warning: bra.warning,
  }, "france");
}

const dayIn = (at: number, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);

/** `covers` à `null` : pas de jour de sortie, on ne dit que la validité. */
export function bulletinStanding({ service, publishedAt, validFrom, validTo }: BulletinExtract, date: string, now: number) {
  const state = now >= validTo ? "expire" : validFrom !== null && now < validFrom ? "a-venir" : "valable";
  const zone = BULLETIN_ZONES[service];
  const from = validFrom ?? publishedAt;
  const covers = date ? (from === null || dayIn(from, zone) <= date) && date <= dayIn(validTo - 1, zone) : null;
  return { state, covers } as const;
}
