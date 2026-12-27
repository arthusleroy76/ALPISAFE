/**
 * Comparaison de modèles sur un même point : demande et lecture de la réponse.
 * Rien n'est moyenné ni classé ici : l'écart entre modèles montre une incertitude, pas une meilleure réponse.
 * Identifiants vérifiés par une demande réelle le 14/12/2026 (point de Chamonix) : `docs/superpowers/specs/`.
 */
import { FORECAST_DAYS, isTimezone, number, record, roundPoint, type Point } from "./forecast";

export const COMPARE_MODELS = [
  {
    id: "dwd_icon_seamless", producer: "Deutscher Wetterdienst", name: "ICON",
    mesh: "ICON-D2 2,1 km jusqu’à 48 heures, ICON-EU 6,5 km jusqu’à 5 jours, mondial 13 km jusqu’à 7 jours et demi",
    metaId: "dwd_icon_d2_native", notes: null,
  },
  {
    id: "meteofrance_seamless", producer: "Météo-France", name: "AROME / ARPEGE",
    mesh: "AROME France HD 1,5 km jusqu’à 2 jours (France et alentours), sinon ARPEGE 11 km Europe jusqu’à 4 jours",
    metaId: "meteofrance_arome_france_hd", notes: null,
  },
  {
    id: "meteoswiss_icon_seamless", producer: "MétéoSuisse", name: "ICON",
    mesh: "ICON-CH1 1 km jusqu’à 33 heures, ICON-CH2 2 km jusqu’à 5 jours, Europe centrale",
    metaId: "meteoswiss_icon_ch1", notes: null,
  },
  {
    id: "ecmwf_ifs", producer: "ECMWF", name: "IFS HRES",
    mesh: "9 km, 15 jours demandés ici sur 7",
    metaId: "ecmwf_ifs",
    notes: "Rafales : maximum des trois heures précédentes (une heure chez les autres modèles). Neige estimée par Open-Meteo à partir des précipitations et de la température.",
  },
] as const;
export type CompareModelId = (typeof COMPARE_MODELS)[number]["id"];

/** Modèles à maille fine, choisis à part. Maille et portée : pages Open-Meteo par modèle, lues le 27/12/2026. */
export const FINE_MODELS = [
  { id: "meteofrance_arome_france_hd", producer: "Météo-France", name: "AROME HD", mesh: "1,5 km, 2 jours (France et alentours)", metaId: "meteofrance_arome_france_hd", notes: null },
  { id: "meteoswiss_icon_ch1", producer: "MétéoSuisse", name: "ICON-CH1", mesh: "1 km, 33 heures (Europe centrale)", metaId: "meteoswiss_icon_ch1", notes: null },
  { id: "meteoswiss_icon_ch2", producer: "MétéoSuisse", name: "ICON-CH2", mesh: "2 km, 5 jours (Europe centrale)", metaId: "meteoswiss_icon_ch2", notes: null },
  { id: "icon_d2", producer: "Deutscher Wetterdienst", name: "ICON-D2", mesh: "2,1 km, 48 heures (Europe centrale)", metaId: "dwd_icon_d2_native", notes: null },
  { id: "italia_meteo_arpae_icon_2i", producer: "ItaliaMeteo-ARPAE", name: "ICON-2I", mesh: "2 km, 3 jours (Italie et alentours)", metaId: "italia_meteo_arpae_icon_2i", notes: null },
] as const;
export type FineModelId = (typeof FINE_MODELS)[number]["id"];
export type ModelKey = CompareModelId | FineModelId;
export type ModelInfo<Id extends ModelKey = ModelKey> = { id: Id; producer: string; name: string; mesh: string; metaId: string; notes: string | null };
export type CompareGroup = "main" | "fine";
export const GROUP_MODELS: Record<CompareGroup, readonly ModelInfo[]> = { main: COMPARE_MODELS, fine: FINE_MODELS };

/**
 * Demandé avec les modèles fins, jamais affiché. Quand un seul modèle couvre le point, Open-Meteo répond sans
 * suffixe de modèle : on ne saurait plus lequel a parlé. ECMWF couvre tout le globe (observé le 27/12/2026).
 */
const ANCHOR = "ecmwf_ifs";
/** La plus longue portée des modèles fins : ICON-CH2, 120 heures. */
const FINE_DAYS = 5;

export const COMPARE_VALUES = [
  { id: "temperature_2m", label: "Température", unit: "°C" },
  { id: "wind_gusts_10m", label: "Rafales", unit: "km/h" },
  { id: "precipitation", label: "Précipitations", unit: "mm" },
  { id: "snowfall", label: "Neige", unit: "cm" },
] as const;
export type CompareValueId = (typeof COMPARE_VALUES)[number]["id"];

/** `elevation` : altitude pour la correction du service, seulement quand elle est demandée (étage d'altitude). */
export function compareUrl(base: string, point: Point, elevation?: number, group: CompareGroup = "main"): string {
  const { lat, lng } = roundPoint(point);
  const url = new URL(`${base}/v1/forecast`);
  url.search = new URLSearchParams({
    latitude: lat, longitude: lng, hourly: COMPARE_VALUES.map((value) => value.id).join(","),
    models: [...GROUP_MODELS[group].map((model) => model.id), ...(group === "fine" ? [ANCHOR] : [])].join(","),
    timeformat: "unixtime", timezone: "auto", forecast_days: String(group === "fine" ? FINE_DAYS : FORECAST_DAYS),
    ...(elevation === undefined ? {} : { elevation: String(Math.round(elevation)) }),
  }).toString();
  return url.toString();
}

/** Heure des calculs d'un modèle comparé. Les assemblages (`*_seamless`) répondent 404 : la grille nommée est lue. */
export const compareMetaUrl = (base: string, metaId: string) => `${base}/data/${metaId}/static/meta.json`;

export type Comparison<Id extends ModelKey = CompareModelId> = {
  timezone: string;
  times: number[];
  series: Record<Id, Partial<Record<CompareValueId, (number | null)[]>>>;
  /** Dernière heure avec au moins une valeur, par modèle. `null` : aucune valeur à ce point. */
  lastTime: Record<Id, number | null>;
};

export function parseComparison<Id extends ModelKey = CompareModelId>(
  raw: unknown,
  models: readonly { id: Id }[] = COMPARE_MODELS as readonly ModelInfo[] as readonly ModelInfo<Id>[],
): Comparison<Id> | null {
  const data = record(raw);
  const hourly = record(data?.hourly);
  const units = record(data?.hourly_units);
  const times = hourly?.time;
  if (!data || !hourly || !isTimezone(data.timezone) || !Array.isArray(times) || !times.length || !times.every((t) => number(t) !== null)) return null;

  const series = {} as Comparison<Id>["series"];
  const lastTime = {} as Comparison<Id>["lastTime"];
  for (const model of models) {
    const columns: Partial<Record<CompareValueId, (number | null)[]>> = {};
    for (const value of COMPARE_VALUES) {
      const key = `${value.id}_${model.id}`;
      const column = hourly[key];
      // Absente, d'une autre longueur ou dans une autre unité (`undefined` compris) : la colonne reste vide.
      const usable = Array.isArray(column) && column.length === times.length && units?.[key] === value.unit;
      if (usable) columns[value.id] = (column as unknown[]).map((entry) => number(entry));
    }
    series[model.id] = columns;
    let last: number | null = null;
    for (let index = times.length - 1; index >= 0; index -= 1) {
      if (COMPARE_VALUES.some((value) => columns[value.id]?.[index] != null)) {
        last = number(times[index]);
        break;
      }
    }
    lastTime[model.id] = last;
  }
  return { timezone: data.timezone, times: (times as unknown[]).map((t) => number(t)!), series, lastTime };
}

export type CellState = { state: "value"; value: number } | { state: "missing" | "beyond" | "not-provided" | "uncovered" };

/** Pourquoi une case est vide : hors de la zone du modèle, variable qu'il ne sert pas, ou au-delà de sa portée. */
export function cellState<Id extends ModelKey>(comparison: Comparison<Id>, model: Id, value: CompareValueId, time: number): CellState {
  const last = comparison.lastTime[model];
  if (last === null) return { state: "uncovered" };
  const column = comparison.series[model][value];
  if (!column || column.every((entry) => entry === null)) return { state: "not-provided" };
  if (time > last) return { state: "beyond" };
  const found = column[comparison.times.indexOf(time)];
  return found == null ? { state: "missing" } : { state: "value", value: found };
}
