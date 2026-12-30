/** Les refuges favoris, gardés sur l'appareil avec de quoi les lister sans lire le catalogue. */
import { object } from "@/shared/validation/read";
import type { Category } from "./catalogue/structure";

export const FAVORITES_KEY = "alpisafe:refuges-favoris";
export const FAVORITES_MAX = 200;

export type Favorite = { id: string; name: string | null; category: Category; lat: number; lng: number };

export const STRUCTURE_ID = /^r[0-9a-f]{12}$/;
const CATEGORIES: readonly string[] = ["refuge", "cabane", "abri", "bivouac", "autre"] satisfies Category[];
const NAME_MAX = 200;

const within = (value: unknown, limit: number): value is number => typeof value === "number" && Math.abs(value) <= limit;

function readFavorite(value: unknown): Favorite | null {
  const { id, name, category, lat, lng } = object(value);
  if (typeof id !== "string" || !STRUCTURE_ID.test(id) || typeof category !== "string" || !CATEGORIES.includes(category) || !within(lat, 90) || !within(lng, 180)) return null;
  return { id, name: typeof name === "string" && name ? name.slice(0, NAME_MAX) : null, category: category as Category, lat, lng };
}

/** Une entrée abîmée est écartée, les autres restent. */
export function parseFavorites(raw: string | null): Favorite[] {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const seen = new Map<string, Favorite>();
  for (const item of data) {
    const favorite = readFavorite(item);
    if (favorite && !seen.has(favorite.id)) seen.set(favorite.id, favorite);
  }
  return [...seen.values()].slice(0, FAVORITES_MAX);
}

/** `ids` : l'identifiant de la fiche et les anciens, quand deux fiches ont été réunies. */
export function toggleFavorite(list: Favorite[], { id, name, category, lat, lng }: Favorite, ids: string[] = [id]): Favorite[] {
  const without = list.filter((favorite) => !ids.includes(favorite.id));
  if (without.length < list.length) return without;
  return list.length >= FAVORITES_MAX ? list : [...list, { id, name, category, lat, lng }];
}
