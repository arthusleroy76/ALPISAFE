import { describe, expect, it } from "vitest";
import { groupByDay, type Hour } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { daySlots, reach, runTimeFor, weatherCopy } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { EMPTY_PREP, readPrep } from "@/features/preparation-sorties/logique/parcours/prep";

const zone = "Europe/Paris";
const hour = (time: number, extra: Partial<Hour> = {}): Hour => ({ time, temperature: 0, wind: 0, gusts: 10, direction: 0, precipitation: 0, snowfall: 0, cloud: 0, freezing: 2000, code: 0, ...extra });
const from = (iso: string, count: number) => Array.from({ length: count }, (_, i) => hour(Date.parse(iso) / 1000 + i * 3600));

describe("créneaux de la journée", () => {
  it("coupe la journée en quatre, avec extrêmes et phénomènes", () => {
    const hours = from("2027-01-01T23:00:00Z", 24);
    hours[7] = { ...hours[7], gusts: 55, code: 71, temperature: 4 };
    const slots = daySlots(groupByDay(hours, zone)[0], zone);
    expect(slots.map((slot) => slot.id)).toEqual(["nuit", "matin", "apres-midi", "soir"]);
    expect(slots.map((slot) => [slot.hours.length, slot.missing])).toEqual([[6, 0], [6, 0], [6, 0], [6, 0]]);
    expect(slots[1].extremes.strongestGust.value).toBe(55);
    expect(slots[1].highestTemperature).toBe(4);
    expect(slots[1].phenomena).toHaveLength(1);
    expect(slots[0].phenomena).toHaveLength(0);
  });

  it("compte les heures absentes", () => {
    const slots = daySlots(groupByDay(from("2027-01-02T09:00:00Z", 3), zone)[0], zone);
    expect(slots.map((slot) => slot.missing)).toEqual([6, 4, 5, 6]);
    expect(slots[0].highestTemperature).toBeNull();
  });

  it("tient compte du changement d'heure", () => {
    const spring = daySlots(groupByDay(from("2027-03-27T23:00:00Z", 23), zone)[0], zone);
    expect([spring[0].hours.length, spring[0].missing]).toEqual([5, 0]);
    const autumn = daySlots(groupByDay(from("2027-10-30T22:00:00Z", 25), zone)[0], zone);
    expect([autumn[0].hours.length, autumn[0].missing]).toEqual([7, 0]);
  });

  it("fait une copie compacte que le stockage sait relire", () => {
    const day = groupByDay(from("2027-01-01T23:00:00Z", 24), zone)[0];
    const copy = weatherCopy(day, { timezone: zone, elevation: null }, 1_800_000_000);
    expect(copy).toMatchObject({ runAt: 1_800_000_000, elevation: null, timezone: zone });
    expect(copy.slots[0]).toMatchObject({ id: "nuit", missing: 0, lowestTemperature: 0, strongestGust: { value: 10 }, precipitation: 0 });
    expect(copy.slots[0]).not.toHaveProperty("hours");
    const stored = JSON.parse(JSON.stringify({ ...EMPTY_PREP, weather: { read: { askedAt: 1, day: day.key, copy }, note: "" } }));
    expect(readPrep(stored)?.weather.read?.copy).toEqual(copy);
  });
});

describe("portée de la prévision", () => {
  const now = new Date(2026, 11, 23, 12, 0);

  it("porte sur sept jours, aujourd'hui compris", () => {
    expect(reach("", now)).toEqual({ status: "none", readableFrom: null });
    expect(reach("2026-12-22", now)).toEqual({ status: "past", readableFrom: null });
    expect(reach("2026-12-23", now)).toEqual({ status: "in", readableFrom: null });
    expect(reach("2026-12-29", now)).toEqual({ status: "in", readableFrom: null });
    expect(reach("2026-12-30", now)).toEqual({ status: "beyond", readableFrom: "2026-12-24" });
  });

  it("fait de même pour une période", () => {
    expect(reach({ from: "2026-12-01", to: "2026-12-10" }, now).status).toBe("past");
    expect(reach({ from: "2026-12-20", to: "2026-12-25" }, now).status).toBe("in");
    expect(reach({ from: "2026-12-29", to: "2027-01-05" }, now).status).toBe("in");
    expect(reach({ from: "2027-01-09", to: "2027-01-12" }, now)).toEqual({ status: "beyond", readableFrom: "2027-01-03" });
  });
});

describe("heure du calcul d'un jour lu", () => {
  const runs = {
    dwd_icon_d2_ruc_native: { initialised: 400, available: 0 }, dwd_icon_d2_native: { initialised: 300, available: 0 },
    dwd_icon_eu_native: { initialised: 200, available: 0 }, dwd_icon_global_native: { initialised: 100, available: 0 },
  };
  const hour = 3600;
  it("prend le modèle le plus fin qui porte jusqu'au début du jour", () => {
    expect(runTimeFor(runs, 0, 0)).toBe(400);
    expect(runTimeFor(runs, 30 * hour, 0)).toBe(300);
    expect(runTimeFor(runs, 100 * hour, 0)).toBe(200);
    expect(runTimeFor(runs, 160 * hour, 0)).toBe(100);
  });
  it("reste inconnue quand ce modèle ne la donne pas", () => {
    expect(runTimeFor({ ...runs, dwd_icon_d2_native: null }, 30 * hour, 0)).toBeNull();
  });
});
