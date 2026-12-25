/** Ce que Préparer cherche autour d'une sortie, et comment il l'écrit. */
import { areaAlongTrack, areaAroundCenter, type HutArea } from "@/features/refuges/logique/refuges";
import { refugeLabels } from "@/shared/i18n/fr-refuges-catalogue";
import { isDay } from "@/shared/validation/read";
import { readState, type StateField } from "./claims";
import { corridorArea } from "./corridor";
import type { Structure } from "./structure";

const DAY = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** « 3 mars 2024 » : l'année compte, ces informations peuvent être anciennes. */
export const fullDay = (day: string) => DAY.format(new Date(`${day}T00:00:00Z`));

type Place = { kind: string; lat: number; lng: number };
type Segments = ReadonlyArray<{ points: { lat: number; lon: number }[] }> | null;

export type Scope = { kind: "waiting" } | { kind: "massif" } | { kind: "track" | "center"; area: HutArea };

const lines = (segments: NonNullable<Segments>) => segments.map((segment) => segment.points);

/** `attached` : une trace est jointe. `segments` à `null` : pas encore lue. Un massif n'a pas de centre utile. */
export function aroundScope(place: Place, attached: boolean, segments: Segments, radiusM: number): Scope {
  if (attached && !segments) return { kind: "waiting" };
  const along = attached && segments ? corridorArea(lines(segments), radiusM) : null;
  if (along) return { kind: "track", area: along };
  return place.kind === "massif" ? { kind: "massif" } : { kind: "center", area: areaAroundCenter(place) };
}

/** Zone demandée à refuges.info : le tracé quand il existe, sinon le lieu. `null` : trace pas encore lue. */
export function searchArea(place: Place, attached: boolean, segments: Segments): HutArea | null {
  if (attached && !segments) return null;
  return (attached && segments ? areaAlongTrack(lines(segments)) : null) ?? areaAroundCenter(place);
}

/** Le rectangle de la zone contient déjà sa marge : mesurer chaque point d'une trace longue coûte moins après lui. */
export function inArea(structures: Structure[], { bbox: [west, south, east, north] }: HutArea): Structure[] {
  return structures.filter(({ lat, lng }) => lat >= south && lat <= north && lng >= west && lng <= east);
}

export function distanceText(metres: number): string {
  if (metres < 100) return "à moins de 100 m à vol d’oiseau";
  const rounded = Math.round(metres / 100) * 100;
  const value = rounded < 1000 ? `${rounded} m` : `${(rounded / 1000).toLocaleString("fr-FR")} km`;
  return `environ ${value} à vol d’oiseau`;
}

export function stateLine(structure: Structure, field: StateField, today: string): string {
  const { value, reliability, lastKnown } = readState(structure, field, today);
  const values = refugeLabels.values[field];
  const line = `${refugeLabels.states[field]} : ${values[value]} (${refugeLabels.reliability[reliability].toLowerCase()})`;
  if (!lastKnown) return line;
  const day = [lastKnown.confirmedOn, lastKnown.sourceDate].find((known) => isDay(known) && known <= today);
  return `${line}. Dernière information : ${values[lastKnown.value]}${day ? `, le ${fullDay(day)}` : ""}`;
}
