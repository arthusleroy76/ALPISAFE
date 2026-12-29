/**
 * Le sac tel que la personne le décrit : objets, quantités, poids qu'elle a pesés ou estimés. AlpiSafe n'estime
 * aucun poids, n'additionne jamais l'estimé au pesé et ne juge pas le sac (ni trop lourd, ni complet).
 */
export type Basis = "pese" | "estime";
export type Weight = { grams: number; basis: Basis };
export type Line = { name: string; weight: Weight | null; count: number };
/** Un objet de « mon matériel » : une ligne sans quantité. Les dates sont facultatives, au format « AAAA-MM-JJ ». */
export type Gear = { name: string; weight: Weight | null; since?: string; checked?: string };
export type GearDates = Pick<Gear, "since" | "checked">;

export const NAME_MAX = 60;
export const LINES_MAX = 100;
export const GEAR_MAX = 200;
export const GRAMS_MAX = 50_000;
export const COUNT_MAX = 99;

export const BASES: Array<{ id: Basis; label: string }> = [
  { id: "pese", label: "pesé" },
  { id: "estime", label: "estimé" },
];

const tidy = (raw: string) => raw.trim().replace(/\s+/g, " ").slice(0, NAME_MAX).trim();
const same = (a: string, b: string) => a.toLocaleLowerCase("fr") === b.toLocaleLowerCase("fr");
const record = (value: unknown) => (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
const validCount = (count: number) => Number.isInteger(count) && count >= 1 && count <= COUNT_MAX;
const validGrams = (grams: unknown): grams is number => typeof grams === "number" && Number.isInteger(grams) && grams >= 1 && grams <= GRAMS_MAX;

/** Rien de saisi : pas de poids. Une saisie hors des bornes est refusée, sans correction. */
export function parseGrams(raw: string): { ok: true; grams: number | null } | { ok: false } {
  const value = raw.trim();
  if (value === "") return { ok: true, grams: null };
  const grams = /^\d+$/.test(value) ? Number(value) : Number.NaN;
  return validGrams(grams) ? { ok: true, grams } : { ok: false };
}

export function formatMass(grams: number): string {
  return grams < 1000 ? `${grams} g` : `${(grams / 1000).toFixed(1).replace(".", ",")} kg`;
}

type Draft = { name: string; grams: number | null; basis: Basis; count: number };

/** Rend la même liste quand il n'y a rien à ajouter. */
export function addLine(lines: Line[], { name, grams, basis, count }: Draft): Line[] {
  const clean = tidy(name);
  if (!clean || !validCount(count) || lines.length >= LINES_MAX || lines.some((line) => same(line.name, clean))) return lines;
  const weight = grams !== null && validGrams(grams) ? { grams, basis } : null;
  return [...lines, { name: clean, weight, count }];
}

export const setCount = (lines: Line[], name: string, count: number): Line[] =>
  validCount(count) ? lines.map((line) => (line.name === name ? { ...line, count } : line)) : lines;

export const removeLine = (lines: Line[], name: string) => lines.filter((line) => line.name !== name);

export type Totals = { weighed: number; estimated: number; unweighed: number; pieces: number };

/** Le pesé et l'estimé restent séparés ; une ligne sans poids ne compte pour rien et se compte à part. */
export function packTotals(lines: Line[]): Totals {
  const totals: Totals = { weighed: 0, estimated: 0, unweighed: 0, pieces: 0 };
  for (const { weight, count } of lines) {
    totals.pieces += count;
    if (!weight) totals.unweighed += 1;
    else if (weight.basis === "pese") totals.weighed += weight.grams * count;
    else totals.estimated += weight.grams * count;
  }
  return totals;
}

/** Une phrase par part ; vide pour un sac vide. */
export function totalsText({ weighed, estimated, unweighed }: Totals): string {
  const parts = [
    weighed > 0 && `Pesé : ${formatMass(weighed)}`,
    estimated > 0 && `estimé : ${formatMass(estimated)}`,
    unweighed > 0 && `${unweighed} ${unweighed > 1 ? "lignes sans poids, non comptées" : "ligne sans poids, non comptée"}`,
  ].filter(Boolean) as string[];
  return parts.join(" · ");
}

export const lineWeight = ({ weight, count }: Line) => (weight ? { grams: weight.grams * count, basis: weight.basis } : null);

function readWeight(value: unknown): Weight | null {
  const { grams, basis } = record(value);
  return validGrams(grams) && (basis === "pese" || basis === "estime") ? { grams, basis } : null;
}

/** Lignes relues d'une sortie enregistrée : ce qui est abîmé est écarté, une quantité absurde vaut un. */
export function readLines(value: unknown): Line[] {
  if (!Array.isArray(value)) return [];
  return value.reduce<Line[]>((lines, entry) => {
    const { name, weight, count } = record(entry);
    if (typeof name !== "string") return lines;
    const read = readWeight(weight);
    return addLine(lines, { name, grams: read?.grams ?? null, basis: read?.basis ?? "pese", count: typeof count === "number" && validCount(count) ? count : 1 });
  }, []);
}

/** Remplace l'objet du même nom ; rend la même liste quand il n'y a plus de place. */
export function keepGear(gear: Gear[], line: Line | Gear): Gear[] {
  const name = tidy(line.name);
  if (!name) return gear;
  const next = { name, weight: line.weight };
  // Les dates restent à l'objet quand on le garde de nouveau.
  if (gear.some((item) => same(item.name, name))) return gear.map((item) => (same(item.name, name) ? { ...item, ...next } : item));
  return gear.length >= GEAR_MAX ? gear : [...gear, next];
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
/** Une date qui n'existe pas au calendrier est écartée. */
const validDay = (value: unknown): value is string => typeof value === "string" && DAY.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

/** Une date vide ou illisible l'efface. */
export function setGearDates(gear: Gear[], name: string, dates: GearDates): Gear[] {
  return gear.map((item) => {
    if (!same(item.name, name)) return item;
    const next = { ...item, ...dates };
    if (!validDay(next.since)) delete next.since;
    if (!validDay(next.checked)) delete next.checked;
    return next;
  });
}

/** Le temps écoulé en années et en mois entiers. Vide pour une date à venir : AlpiSafe n'en conclut rien. */
export function ageText(from: string, today: string): string {
  if (!validDay(from) || !validDay(today) || from > today) return "";
  const [a, b] = [from, today].map((day) => DAY.exec(day)!.slice(1).map(Number));
  const months = (b[0] - a[0]) * 12 + b[1] - a[1] - (b[2] < a[2] ? 1 : 0);
  if (!months) return "il y a moins d’un mois";
  const years = Math.floor(months / 12);
  const parts = [years && `${years} an${years > 1 ? "s" : ""}`, months % 12 && `${months % 12} mois`].filter(Boolean);
  return `il y a ${parts.join(" et ")}`;
}

export const forgetGear = (gear: Gear[], name: string) => gear.filter((item) => !same(item.name, name));

/** Matériel relu du stockage de l'appareil. */
export function parseGear(raw: string | null): Gear[] {
  let data: unknown = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data.reduce<Gear[]>((gear, entry) => {
    const { name, weight, since, checked } = record(entry);
    if (typeof name !== "string" || gear.some((item) => same(item.name, tidy(name)))) return gear;
    const next = keepGear(gear, { name, weight: readWeight(weight) });
    return next === gear ? gear : setGearDates(next, tidy(name), { since: since as string, checked: checked as string });
  }, []);
}
