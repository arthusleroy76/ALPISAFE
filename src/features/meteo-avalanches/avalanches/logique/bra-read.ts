/** Lecture des valeurs du XML de Météo-France, commune au bulletin et à ses rubriques. */
import type { Level } from "./slf";

export type Json = Record<string, unknown>;
export const node = (value: unknown): Json => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {});
export const nodes = (value: unknown): Json[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]).map(node);
export const text = (value: unknown): string => (typeof value === "string" ? value.trim() : typeof value === "object" ? text(node(value)["#text"]) : "");
export const level = (value: unknown): Level | null => (/^[1-5]$/.test(text(value)) ? (Number(text(value)) as Level) : null);

/** Entier entre 0 et `max` ; vide, -1 ou hors bornes : `null`. */
export const whole = (value: unknown, max: number): number | null => (/^\d+$/.test(text(value)) && Number(text(value)) <= max ? Number(text(value)) : null);

const PARIS = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const parisOffset = (instant: number) => {
  const part = Object.fromEntries(PARIS.formatToParts(instant).map(({ type, value }) => [type, Number(value)]));
  return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second) - instant;
};

/** Les heures du bulletin sont écrites sans fuseau : celles de Paris, heure d'hiver ou d'été. */
export function parisTime(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!match) return null;
  const [y, mo, d, h, mi, s] = match.slice(1).map((part) => Number(part ?? 0));
  const naive = Date.UTC(y, mo - 1, d, h, mi, s);
  const check = new Date(naive);
  if (check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d || h > 23 || mi > 59) return null;
  const first = naive - parisOffset(naive);
  return naive - parisOffset(first);
}
