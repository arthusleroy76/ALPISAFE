/** La journée en quatre créneaux, et ce que la prévision peut couvrir. Aucun seuil : rien n'est jugé. */
import { extremes, phenomena, type Phenomenon } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { FORECAST_DAYS, groupByDay, type Day, type Forecast, type Hour, type ModelId, type Run } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { zonedTime } from "@/features/meteo-avalanches/meteo/logique/passage";
import { isDay, SLOT_IDS, type Period, type SlotId, type WeatherCopy } from "./prep";

const SLOTS: Record<SlotId, { label: string; from: number; to: number }> = {
  nuit: { label: "Nuit", from: 0, to: 6 },
  matin: { label: "Matin", from: 6, to: 12 },
  "apres-midi": { label: "Après-midi", from: 12, to: 18 },
  soir: { label: "Soir", from: 18, to: 24 },
};

export type DaySlot = {
  id: SlotId;
  label: string;
  from: number;
  to: number;
  hours: Hour[];
  extremes: ReturnType<typeof extremes>;
  highestTemperature: number | null;
  phenomena: Phenomenon[];
  /** Heures attendues que la prévision ne donne pas. */
  missing: number;
};

export function daySlots(day: Day, timezone: string): DaySlot[] {
  const at = (hour: number) => zonedTime(day.key, "00:00", hour * 60, timezone)!;
  return SLOT_IDS.map((id) => {
    const { label, from, to } = SLOTS[id];
    const start = at(from);
    const end = at(to);
    const hours = day.hours.filter((hour) => hour.time >= start && hour.time < end);
    const temperatures = hours.flatMap((hour) => hour.temperature ?? []);
    return {
      id, label, from, to, hours,
      extremes: extremes(hours),
      highestTemperature: temperatures.length ? Math.max(...temperatures) : null,
      phenomena: phenomena(hours),
      missing: Math.max(0, Math.round((end - start) / 3600) - hours.length),
    };
  });
}

/** La copie compacte gardée avec la sortie, pour relire sans réseau. */
export function weatherCopy(day: Day, { timezone, elevation }: Pick<Forecast, "timezone" | "elevation">, runAt: number | null): WeatherCopy {
  return {
    runAt,
    elevation,
    timezone,
    slots: daySlots(day, timezone).map(({ id, missing, extremes: found, highestTemperature, phenomena: written }) => ({
      id,
      missing,
      lowestTemperature: found.lowestTemperature.value,
      highestTemperature,
      strongestGust: { value: found.strongestGust.value, time: found.strongestGust.time },
      precipitation: found.precipitation.value,
      snowfall: found.snowfall.value,
      lowestFreezing: found.lowestFreezing.value,
      highestFreezing: found.highestFreezing.value,
      phenomena: written,
    })),
  };
}

const two = (value: number) => String(value).padStart(2, "0");
/** Le jour de l'appareil, pas le jour UTC. */
export const localDay = (at: Date) => `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
export const addDays = (key: string, days: number) => new Date(Date.parse(`${key}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export type Reach = { status: "none" | "past" | "in" | "beyond"; readableFrom: string | null };

export function reach(when: string | Period, now: Date): Reach {
  const { from, to } = typeof when === "string" ? { from: when, to: when } : when;
  if (!isDay(from) || !isDay(to)) return { status: "none", readableFrom: null };
  const today = localDay(now);
  if (to < today) return { status: "past", readableFrom: null };
  if (from <= addDays(today, FORECAST_DAYS - 1)) return { status: "in", readableFrom: null };
  return { status: "beyond", readableFrom: addDays(from, 1 - FORECAST_DAYS) };
}

/** Portée de chaque modèle de l'assemblage, en heures, du plus fin au plus large. */
const RUN_REACH: [ModelId, number][] = [["dwd_icon_d2_ruc_native", 27], ["dwd_icon_d2_native", 48], ["dwd_icon_eu_native", 120], ["dwd_icon_global_native", Infinity]];

/** Heure de calcul du modèle qui porte jusqu'au début du jour lu, en secondes. `null` : non donnée. */
export function runTimeFor(runs: Record<ModelId, Run | null>, dayStart: number, now: number): number | null {
  const [model] = RUN_REACH.find(([, hours]) => dayStart - now <= hours * 3600)!;
  return runs[model]?.initialised ?? null;
}

/** La copie d'un jour d'une réponse, ou `null` quand la réponse ne l'atteint pas. `askedAt` en millisecondes. */
export function copyForDay({ forecast, runs, askedAt }: { forecast: Forecast; runs: Record<ModelId, Run | null>; askedAt: number }, key: string): WeatherCopy | null {
  const day = groupByDay(forecast.hours, forecast.timezone).find((item) => item.key === key);
  if (!day) return null;
  return weatherCopy(day, forecast, runTimeFor(runs, zonedTime(key, "00:00", 0, forecast.timezone)!, askedAt / 1000));
}
