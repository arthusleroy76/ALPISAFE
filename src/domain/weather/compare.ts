/**
 * Comparaison de quatre modèles sur un même point : demande et lecture de la réponse.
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
export type CompareMetaId = (typeof COMPARE_MODELS)[number]["metaId"];

export const COMPARE_VALUES = [
  { id: "temperature_2m", label: "Température", unit: "°C" },
  { id: "wind_gusts_10m", label: "Rafales", unit: "km/h" },
  { id: "precipitation", label: "Précipitations", unit: "mm" },
  { id: "snowfall", label: "Neige", unit: "cm" },
] as const;
export type CompareValueId = (typeof COMPARE_VALUES)[number]["id"];

/** `elevation` : altitude pour la correction du service, seulement quand elle est demandée (étage d'altitude). */
export function compareUrl(base: string, point: Point, elevation?: number): string {
  const { lat, lng } = roundPoint(point);
  const url = new URL(`${base}/v1/forecast`);
  url.search = new URLSearchParams({
    latitude: lat, longitude: lng, hourly: COMPARE_VALUES.map((value) => value.id).join(","),
    models: COMPARE_MODELS.map((model) => model.id).join(","),
    timeformat: "unixtime", timezone: "auto", forecast_days: String(FORECAST_DAYS),
    ...(elevation === undefined ? {} : { elevation: String(Math.round(elevation)) }),
  }).toString();
  return url.toString();
}

/** Heure des calculs d'un modèle comparé. Les assemblages (`*_seamless`) répondent 404 : la grille nommée est lue. */
export const compareMetaUrl = (base: string, metaId: CompareMetaId) => `${base}/data/${metaId}/static/meta.json`;

export type Comparison = {
  timezone: string;
  times: number[];
  series: Record<CompareModelId, Partial<Record<CompareValueId, (number | null)[]>>>;
  /** Dernière heure avec au moins une valeur, par modèle. `null` : aucune valeur à ce point. */
  lastTime: Record<CompareModelId, number | null>;
};

export function parseComparison(raw: unknown): Comparison | null {
  const data = record(raw);
  const hourly = record(data?.hourly);
  const units = record(data?.hourly_units);
  const times = hourly?.time;
  if (!data || !hourly || !isTimezone(data.timezone) || !Array.isArray(times) || !times.length || !times.every((t) => number(t) !== null)) return null;

  const series = {} as Comparison["series"];
  const lastTime = {} as Comparison["lastTime"];
  for (const model of COMPARE_MODELS) {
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
