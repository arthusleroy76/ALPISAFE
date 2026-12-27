/** Fichier léger de la carte et de la recherche (`points.json`), rangé en colonnes pour peser moins. */
import { number, object, text, type Raw } from "@/shared/validation/read";
import { STATE_VALUES, type Claim } from "./claims";
import type { Category, Structure } from "./structure";

export type Point = Pick<Structure, "id" | "name" | "category" | "lat" | "lng" | "altitude" | "countries" | "massif"> & {
  /** Autres noms, pour la recherche seulement. */
  aliases: string[];
  /** Existence et capacité du local d'hiver, quand une source le signale ou en écrit la capacité : la date décide. */
  winterRoom: Claim[];
  /** La source ne donne plus cette structure. */
  missing: boolean;
  claims: Claim[];
};

const VERSION = 2;
const CATEGORIES: Category[] = ["refuge", "cabane", "abri", "bivouac", "autre"];

/** Vers le bas : un arrondi au plus proche pourrait changer le point de case. */
const coordinate = (value: number) => Math.floor(value * 1e4) / 1e4;

/** Un état importé et jamais daté ne dit rien d'actuel : il reste dans la fiche, pas ici. */
const carried = (claim: Claim) => claim.field in STATE_VALUES && (claim.confirmedOn !== null || claim.level !== "importe");

export function packPoints(structures: Structure[]): unknown {
  // Voisins à la suite : le fichier se compresse mieux.
  const sorted = [...structures].sort((a, b) => a.lat - b.lat || a.lng - b.lng);
  const massifs = [...new Set(sorted.flatMap((s) => s.massif ?? []))].sort();
  const sparse = <T>(read: (s: Structure) => T[]) =>
    Object.fromEntries(sorted.flatMap((s, i) => (read(s).length ? [[i, read(s)]] : [])));
  return {
    v: VERSION,
    massifs,
    id: sorted.map((s) => s.id),
    name: sorted.map((s) => s.name),
    category: sorted.map((s) => CATEGORIES.indexOf(s.category)),
    lat: sorted.map((s) => coordinate(s.lat)),
    lng: sorted.map((s) => coordinate(s.lng)),
    altitude: sorted.map((s) => s.altitude),
    countries: sorted.map((s) => s.countries.join(" ")),
    massif: sorted.map((s) => (s.massif === null ? null : massifs.indexOf(s.massif))),
    aliases: sparse((s) => s.otherNames.map((other) => other.name)),
    winterRoom: sparse((s) => {
      const room = s.claims.filter((c) => c.field === "espaceHiverExistant" || c.field === "capaciteHiver");
      return room.some((c) => c.field === "capaciteHiver" || c.value === "oui") ? room : [];
    }),
    missing: sorted.flatMap((s, i) => (s.missingSince ? [i] : [])),
    claims: sparse((s) => s.claims.filter(carried)),
  };
}

const COLUMNS = ["id", "name", "category", "lat", "lng", "altitude", "countries", "massif"] as const;

/** `null` : illisible, à ne pas confondre avec un catalogue vide. */
export function readPoints(json: unknown): Point[] | null {
  const file = object(json);
  const { v, id, massifs, winterRoom, missing } = file;
  if (v !== VERSION || !Array.isArray(id) || !Array.isArray(massifs) || !Array.isArray(missing)) return null;
  if (!winterRoom || typeof winterRoom !== "object" || Array.isArray(winterRoom)) return null;
  if (COLUMNS.some((key) => !Array.isArray(file[key]) || (file[key] as unknown[]).length !== id.length)) return null;
  const column = file as Record<(typeof COLUMNS)[number], unknown[]>;
  const gone = new Set(missing);
  const [aliases, claims, rooms]: Raw[] = [object(file.aliases), object(file.claims), object(winterRoom)];
  const points: Point[] = [];
  for (let i = 0; i < id.length; i++) {
    const category = CATEGORIES[column.category[i] as number];
    const [lat, lng] = [number(column.lat[i]), number(column.lng[i])];
    if (!text(id[i]) || !category || lat === null || lng === null) return null;
    points.push({
      id: text(id[i]), name: text(column.name[i]) || null, category, lat, lng,
      altitude: number(column.altitude[i]),
      countries: text(column.countries[i]).split(" ").filter(Boolean),
      massif: text(massifs[column.massif[i] as number]) || null,
      aliases: (aliases[i] as string[] | undefined) ?? [],
      winterRoom: (rooms[i] as Claim[] | undefined) ?? [],
      missing: gone.has(i),
      claims: (claims[i] as Claim[] | undefined) ?? [],
    });
  }
  return points;
}
