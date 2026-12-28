import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dailyDepths } from "@/features/meteo-avalanches/meteo/logique/depth-history";
import { parseNivo } from "@/features/meteo-avalanches/meteo/logique/nivo";
import { describeSnowStation, parseSnowReading } from "@/features/meteo-avalanches/meteo/logique/snow";

const week = JSON.parse(readFileSync("tests/fixtures/network/slf-dav2-sept-jours-enregistre-2026-12-28.json", "utf8"));
const at = (iso: string) => Date.parse(iso) / 1000;

describe("hauteur de neige des derniers jours", () => {
  it("garde la dernière mesure de chaque jour, dans le fuseau du réseau, sept jours au plus, du plus ancien au plus récent", () => {
    const samples = Array.from({ length: 10 }, (_, i) => ({ at: at(`2026-12-${19 + i}T12:00:00Z`), depth: 10 + i }));
    samples.push({ at: at("2026-12-27T23:30:00Z"), depth: 99 });
    const days = dailyDepths(samples.reverse(), "Europe/Zurich");
    expect(days.map((day) => day.depth)).toEqual([13, 14, 15, 16, 17, 18, 19]);
    expect(days.at(-1)?.at).toBe(at("2026-12-28T12:00:00Z"));
    expect(dailyDepths([{ at: at("2026-12-27T23:30:00Z"), depth: 99 }, { at: at("2026-12-27T12:00:00Z"), depth: 1 }], "Europe/Zurich").map((d) => d.depth)).toEqual([1, 99]);
  });

  it("lit sept jours d'une vraie station du SLF, un jour sans mesure restant absent", () => {
    const reading = parseSnowReading(week, "DAV2")!;
    expect(reading.history!.map((day) => Math.round(day.depth))).toEqual([65, 64, 61, 83, 76, 76, 73]);
    const gap = parseSnowReading(week.filter((row: { measure_date: string }) => !row.measure_date.startsWith("2026-12-24")), "DAV2")!;
    expect(gap.history).toHaveLength(6);
  });

  it("ne montre aucune évolution quand la dernière hauteur est périmée", () => {
    const station = { code: "DAV2", label: "Davos", lat: 46.8, lng: 9.8, elevation: 2000, type: "SNOW_FLAT" as const };
    const reading = parseSnowReading(week, "DAV2");
    expect(describeSnowStation({ station, km: 1 }, reading, Date.parse("2026-12-28T16:00:00Z")).history).toHaveLength(7);
    expect(describeSnowStation({ station, km: 1 }, reading, Date.parse("2027-01-02T16:00:00Z")).history).toBeUndefined();
  });

  it("garde pour un poste français ses derniers jours, sans zéro pour une hauteur absente", () => {
    const csv = [
      "lat;lon;geo_id_wmo;Altitude;name;validity_time;ht_neige;ssfrai",
      "45;6;A;2000;Poste;2026-12-26T07:00:00Z;0.5;0",
      "45;6;A;2000;Poste;2026-12-27T07:00:00Z;mq;0",
      "45;6;A;2000;Poste;2026-12-28T07:00:00Z;0.8;0",
      "45;6;A;2000;Poste;2026-12-10T07:00:00Z;0.1;0",
    ].join("\n");
    expect(parseNivo(csv)![0].history).toEqual([{ at: at("2026-12-26T07:00:00Z"), depth: 50 }, { at: at("2026-12-28T07:00:00Z"), depth: 80 }]);
  });
});
