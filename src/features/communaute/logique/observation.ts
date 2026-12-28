/** Champs d'une observation de terrain, contrôles et format gardé. Aucun score ni degré : seulement ce qui a été vu. */

export const MODES = ["near", "far", "heard"] as const;
export const ASPECTS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO", "flat"] as const;
export const SIGNS = ["avalanche", "woum", "cracks", "windSlab", "wet", "glide", "newSnow"] as const;
export const AVALANCHE_TYPES = ["slab", "point", "glide", "unknown"] as const;
export const AVALANCHE_SIZES = ["small", "medium", "large", "veryLarge", "unknown"] as const;
export const AVALANCHE_AGES = ["today", "yesterday", "before", "unknown"] as const;
export const TRIGGERS = ["natural", "triggered", "unknown"] as const;
export const WIND_SLAB_DETAILS = ["recent", "drifting"] as const;
export const WET_DETAILS = ["rain", "rollers", "sinking"] as const;
export const SNOW_SINCE = ["24h", "2d", "3d", "unknown"] as const;
export const VISIBILITIES = ["good", "medium", "bad"] as const;
export const WINDS = ["calm", "moderate", "strong", "veryStrong"] as const;
export const DIFFICULTIES = ["deepSnow", "carrying", "ice", "rockfall", "ford", "crevasse", "pathCut", "closure", "hut", "water", "cable"] as const;

export type Mode = (typeof MODES)[number];
export type Aspect = (typeof ASPECTS)[number];
export type Sign = (typeof SIGNS)[number];
export type Answer = "yes" | "no";
export type Difficulty = (typeof DIFFICULTIES)[number];
export type Spot = { lat: number; lng: number };
export type Avalanche = {
  type: (typeof AVALANCHE_TYPES)[number];
  size: (typeof AVALANCHE_SIZES)[number];
  age: (typeof AVALANCHE_AGES)[number];
  trigger: (typeof TRIGGERS)[number];
};

export type ObservationInput = {
  observedAt: string | null;
  mode: Mode | null;
  point: Spot | null;
  altitudeM: number | null;
  aspect: Aspect | null;
  massif: string | null;
  signs: Partial<Record<Sign, Answer>>;
  avalanche: Avalanche;
  windSlab: Array<(typeof WIND_SLAB_DETAILS)[number]>;
  wet: Array<(typeof WET_DETAILS)[number]>;
  snow: { cm: number | null; since: (typeof SNOW_SINCE)[number] };
  visibility: (typeof VISIBILITIES)[number] | null;
  wind: (typeof WINDS)[number] | null;
  difficulties: Difficulty[];
  note: string;
  /** Formation à l'observation nivologique, déclarée par l'auteur et jamais contrôlée. */
  trained: boolean;
};

export type Observation = ObservationInput & {
  id: string;
  observedAt: string;
  mode: Mode;
  point: Spot;
  altitudeM: number;
  aspect: Aspect;
  photos: Blob[];
};

export const NOTE_MAX = 500;
export const PHOTOS_MAX = 3;
export const ALTITUDE_MAX_M = 5000;
const UNKNOWN_AVALANCHE: Avalanche = { type: "unknown", size: "unknown", age: "unknown", trigger: "unknown" };
const DAY_MS = 86_400_000;

export const emptyInput = (): ObservationInput => ({
  observedAt: null, mode: null, point: null, altitudeM: null, aspect: null, massif: null,
  signs: {}, avalanche: { ...UNKNOWN_AVALANCHE }, windSlab: [], wet: [], snow: { cm: null, since: "unknown" },
  visibility: null, wind: null, difficulties: [], note: "", trained: false,
});

const thousandth = (value: number) => Math.round(value * 1000) / 1000;
export const roundSpot = ({ lat, lng }: Spot): Spot => ({ lat: thousandth(lat), lng: thousandth(lng) });
export const roundAltitude = (metres: number) => Math.round(metres / 50) * 50;
/** Quart d'heure entamé : arrondir au plus proche pourrait écrire une heure pas encore passée. */
export function roundTime(iso: string): string {
  const time = new Date(iso);
  time.setMinutes(time.getMinutes() - (time.getMinutes() % 15), 0, 0);
  return time.toISOString();
}

export function roundInput(input: ObservationInput): ObservationInput {
  return {
    ...input,
    observedAt: input.observedAt && roundTime(input.observedAt),
    point: input.point && roundSpot(input.point),
    altitudeM: input.altitudeM === null ? null : roundAltitude(input.altitudeM),
  };
}

export type Missing = "time" | "future" | "mode" | "point" | "altitude" | "aspect" | "findings";

export const hasFindings = (input: ObservationInput) =>
  Object.keys(input.signs).length > 0 || input.visibility !== null || input.wind !== null || input.difficulties.length > 0;

export function validate(input: ObservationInput, now: number): Missing[] {
  const missing: Missing[] = [];
  if (!input.observedAt) missing.push("time");
  else if (Date.parse(input.observedAt) > now) missing.push("future");
  if (!input.mode) missing.push("mode");
  if (!input.point) missing.push("point");
  if (input.altitudeM === null || !(input.altitudeM >= 0 && input.altitudeM <= ALTITUDE_MAX_M)) missing.push("altitude");
  if (!input.aspect) missing.push("aspect");
  if (!hasFindings(input)) missing.push("findings");
  return missing;
}

export type Warning = "old" | "relief" | "snow" | "farSound";

/** Incohérences signalées sans bloquer. `reliefM` : altitude du relief au point, si elle a été lue. */
export function warnings(input: ObservationInput, now: number, reliefM: number | null): Warning[] {
  const found: Warning[] = [];
  if (input.observedAt && now - Date.parse(input.observedAt) > 7 * DAY_MS) found.push("old");
  if (reliefM !== null && input.altitudeM !== null && Math.abs(input.altitudeM - reliefM) > 200) found.push("relief");
  if (input.signs.newSnow === "yes" && (input.snow.cm ?? 0) > 200) found.push("snow");
  if (input.mode === "far" && (input.signs.woum === "yes" || input.signs.cracks === "yes")) found.push("farSound");
  return found;
}

/** À n'appeler qu'après `validate`. Les détails d'un signe qui n'est pas « oui » sont oubliés. */
export function toObservation(input: ObservationInput, id: string, photos: Blob[]): Observation {
  const rounded = roundInput(input);
  const yes = (sign: Sign) => input.signs[sign] === "yes";
  return {
    ...rounded,
    avalanche: yes("avalanche") ? input.avalanche : { ...UNKNOWN_AVALANCHE },
    windSlab: yes("windSlab") ? input.windSlab : [],
    wet: yes("wet") ? input.wet : [],
    snow: yes("newSnow") ? input.snow : { cm: null, since: "unknown" },
    note: input.note.trim().slice(0, NOTE_MAX),
    id,
    photos: photos.slice(0, PHOTOS_MAX),
  } as Observation;
}
