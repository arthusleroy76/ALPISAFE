/**
 * « Mon matériel », gardé sur l'appareil. À part du sac : les pages qui lisent une sortie enregistrée ne le chargent pas.
 */
import { readWeight, record, same, tidy, type Line, type Weight } from "./pack";

/** Un objet de « mon matériel » : une ligne sans quantité. Les dates sont facultatives, au format « AAAA-MM-JJ ». */
export type Gear = { name: string; weight: Weight | null; since?: string; checked?: string };
export type GearDates = Pick<Gear, "since" | "checked">;

export const GEAR_MAX = 200;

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
