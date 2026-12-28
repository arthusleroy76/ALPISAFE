import { afterEach, describe, expect, it } from "vitest";
import type { TrackPoint, TrackSegment } from "@/shared/gpx/types";
import { roadbook, type Checkpoint } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { EMPTY_DETAILS } from "@/features/preparation-sorties/logique/sortie/details";
import { passageOf } from "@/features/preparation-sorties/logique/sortie/passage-input";
import { EMPTY_RATING } from "@/features/preparation-sorties/logique/sortie/rating";
import { buildSchedule, DEFAULT_PACE, DEFAULT_TIMING, durationRange } from "@/features/preparation-sorties/logique/sortie/schedule";
import { oneWayLine, ruleLines } from "@/features/preparation-sorties/logique/sortie/schedule-rules";
import { daylight } from "@/features/preparation-sorties/logique/sortie/soleil";
import { buildStages } from "@/features/preparation-sorties/logique/sortie/stages";

const p = (lat: number, ele: number): TrackPoint => ({ lat, lon: 6, ele, time: null });
const seg = (...points: TrackPoint[]): TrackSegment => ({ source: "track", name: null, points });
const KM = 1000 / 111_194.93;
/** 1 km et 600 m, puis 5 km et 300 m : swisstopo passe de plus court à égal. */
const twoLegs = [seg(p(45, 1000), p(45 + KM, 1600), p(45 + 6 * KM, 1900))];
const cut: Checkpoint[] = [{ id: "ajout-1", index: 1, name: "Refuge", origin: "ajout" }];

describe("durée d'une étape : chaque règle soustraite à elle-même", () => {
  const rows = roadbook(twoLegs, cut, buildSchedule(twoLegs, DEFAULT_PACE, 0, "randonnee"));
  it("la deuxième étape va de la plus courte à la plus longue des deux règles", () => {
    // Club alpin allemand : 225 − 127,5 = 97,5 min. swisstopo : 225 − 105 = 120 min.
    const leg = rows[2].leg!;
    expect([leg.minutesLow, leg.minutes].map((value) => Math.round(value! * 10) / 10)).toEqual([97.5, 120]);
    const [, second] = buildStages(rows, ["ajout-1"]);
    expect(durationRange(second.minutesLow!, second.minutes!)).toBe("entre 1 h 40 et 2 h");
  });
  it("aucune étape n'a sa borne basse au-dessus de sa borne haute, à ski non plus, pauses comprises", () => {
    for (const activity of ["randonnee", "ski"] as const) {
      for (const pause of [0, 45]) {
        for (const stage of buildStages(roadbook(twoLegs, cut, buildSchedule(twoLegs, DEFAULT_PACE, pause, activity)), ["ajout-1"])) {
          expect(stage.minutesLow!).toBeLessThanOrEqual(stage.minutes!);
        }
      }
    }
  });
});

describe("météo aux heures de passage", () => {
  it("suit l'activité de la sortie", () => {
    const outing = { timing: { ...DEFAULT_TIMING, start: "07:00" }, checkpoints: cut, details: EMPTY_DETAILS, rating: { ...EMPTY_RATING, activity: "ski" as const } };
    // La descente à ski au tiers : l'ancien horaire la comptait à 500 m/h.
    const back = [seg(p(45, 1000), p(45 + KM, 1600), p(45, 1000))];
    const plan = buildSchedule(back, DEFAULT_PACE, 0, "ski")!;
    expect(passageOf(back, outing).rows.at(-1)!.minutes).toBeCloseTo(plan.totalMinutes, 6);
  });
});

describe("trace à sens unique", () => {
  const up = buildSchedule([seg(p(45, 1000), p(45 + KM, 1600))], DEFAULT_PACE, 0, "ski")!;
  const down = buildSchedule([seg(p(45 + KM, 1600), p(45, 1000))], DEFAULT_PACE, 0, "ski")!;
  it("dit qu'il n'y a ni descente ni retour compté", () => {
    expect(oneWayLine(up)).toBe("Aucune descente dans cette trace : le retour n’est pas compté.");
    expect(oneWayLine(down)).toBe("Aucune montée dans cette trace : le retour n’est pas compté.");
    expect(oneWayLine(buildSchedule(twoLegs, DEFAULT_PACE, 0)!)).toContain("Aucune descente");
    expect(oneWayLine(buildSchedule([seg(p(45, 1000), p(45 + KM, 1600), p(45, 1000))], DEFAULT_PACE, 0)!)).toBeNull();
  });
});

describe("vitesses changées en terrain encordé", () => {
  it("disent toujours ce que l'horaire ne compte pas", () => {
    for (const activity of ["alpinisme", "escalade", "via-ferrata"] as const) {
      expect(ruleLines("tes-vitesses", activity, DEFAULT_TIMING.pace)).toContain("L’horaire ne compte ni l’assurage, ni l’encordement, ni les rappels, ni l’attente.");
    }
    expect(ruleLines("tes-vitesses", "ski", DEFAULT_TIMING.pace).join(" ")).not.toContain("assurage");
  });
});

describe("heures du soleil d'un téléphone réglé ailleurs", () => {
  const zone = process.env.TZ;
  afterEach(() => { process.env.TZ = zone; });
  const day = (lat: number, lon: number) => [{ point: { name: "Arrivée", lat, lon }, start: "", low: null, high: null }];
  it("à Chamonix, restent celles de la France", () => {
    for (const device of ["Europe/Athens", "Europe/London", "Asia/Kathmandu"]) {
      process.env.TZ = device;
      const { lines, note } = daylight("2027-01-15", day(45.9237, 6.8694));
      expect(lines[0]).toContain("coucher 17 h 14");
      expect(note).not.toContain("appareil");
    }
  });
  it("hors des Alpes, des Pyrénées et de la Corse, sont celles de l'appareil, et c'est écrit", () => {
    process.env.TZ = "Europe/Athens";
    const { lines, note } = daylight("2027-01-15", day(40.08, 22.35));
    expect(lines).toHaveLength(1);
    expect(note).toContain("Ces heures sont celles de ton appareil.");
  });
});
