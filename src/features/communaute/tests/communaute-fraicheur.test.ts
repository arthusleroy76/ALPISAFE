import { describe, expect, it } from "vitest";
import { daysAgo, isOld, isRecent } from "@/features/communaute/logique/fraicheur";
import { local, observation } from "./exemple";

const at = (day: number, hour = 10, minute = 15) => Date.parse(local(day, hour, minute));
const seen = observation({ observedAt: local(10) });

describe("durées de mise en avant", () => {
  it.each(["wind", "visibility", "ford"] as const)("%s : le jour même seulement", (kind) => {
    expect(isRecent(kind, seen, at(10, 23, 59))).toBe(true);
    expect(isRecent(kind, seen, at(11, 0, 0))).toBe(false);
  });

  it.each([
    ["newSnow", 2], ["ice", 2], ["deepSnow", 2],
    ["windSlab", 3], ["woum", 3], ["cracks", 3], ["wet", 3],
    ["glide", 7], ["pathCut", 7], ["hut", 7], ["closure", 7], ["avalanche", 7],
    ["carrying", 7], ["rockfall", 7], ["crevasse", 7], ["water", 7], ["cable", 7],
  ] as const)("%s : %i jours, borne comprise", (kind, days) => {
    expect(isRecent(kind, seen, at(10 + days))).toBe(true);
    expect(isRecent(kind, seen, at(10 + days, 10, 30))).toBe(false);
  });

  it.each([
    ["today", 17], ["unknown", 17], ["yesterday", 16], ["before", 15],
  ] as const)("avalanche partie « %s » : les 7 jours finissent le %i", (age, last) => {
    const found = observation({ observedAt: local(10), avalanche: { type: "slab", size: "medium", age, trigger: "natural" } });
    expect(isRecent("avalanche", found, at(last))).toBe(true);
    expect(isRecent("avalanche", found, at(last, 10, 30))).toBe(false);
  });

  it("une observation est ancienne quand aucun de ses phénomènes n'est récent", () => {
    const both = observation({ observedAt: local(10), signs: { glide: "yes" }, wind: "strong" });
    expect(isOld(both, at(12), ["glide", "wind"])).toBe(false);
    expect(isOld(both, at(18), ["glide", "wind"])).toBe(true);
    expect(isOld(both, at(12), ["wind"])).toBe(true);
  });

  it("compte les jours du calendrier", () => {
    expect(daysAgo(local(10, 23, 45), at(10, 23, 50))).toBe(0);
    expect(daysAgo(local(10, 23, 45), at(11, 0, 10))).toBe(1);
  });
});
