import { describe, expect, it } from "vitest";
import { buildChart, buildGradientRuns } from "@/shared/trace/chart";
import { trackSteepness } from "@/shared/trace/gradient";
import type { ProfileSample } from "@/shared/trace/profile";

const s = (d: number, ele: number | null, seg = 0): ProfileSample => ({ d, ele, seg, lat: 45, lon: 6 });
const box = { width: 300, height: 120, left: 40, right: 10, top: 10, bottom: 20 };

describe("buildChart", () => {
  it("place la distance sur toute la largeur et l'altitude de bas en haut", () => {
    const chart = buildChart([s(0, 1000), s(500, 1500), s(1000, 2000)], box)!;
    expect(chart.x(0)).toBe(40);
    expect(chart.x(1000)).toBe(290);
    expect(chart.y(chart.domain[0])).toBe(100);
    expect(chart.y(chart.domain[1])).toBe(10);
    expect(chart.domain[0]).toBeLessThanOrEqual(1000);
    expect(chart.domain[1]).toBeGreaterThanOrEqual(2000);
    expect(chart.runs).toHaveLength(1);
    expect(chart.breaks).toEqual([]);
  });
  it("interrompt le trait aux coupures et aux altitudes manquantes, sans les combler", () => {
    const chart = buildChart([s(0, 10), s(100, 20), s(200, null), s(300, 40), s(400, 50), s(400, 60, 1), s(500, 70, 1)], box)!;
    expect(chart.runs.map((r) => r.line.startsWith("M"))).toEqual([true, true, true]);
    expect(chart.breaks).toEqual([chart.x(400)]);
  });
  it("garde une échelle lisible quand le terrain est plat", () => {
    const chart = buildChart([s(0, 100), s(100, 100)], box)!;
    expect(chart.domain[1] - chart.domain[0]).toBeGreaterThanOrEqual(50);
  });
  it("ne dessine rien sans aucune altitude", () => {
    expect(buildChart([s(0, null), s(100, null)], box)).toBeNull();
  });
});

describe("buildGradientRuns", () => {
  it("coupe un nouveau tracé à chaque changement de classe de raideur, et à chaque coupure de segment", () => {
    const gentle = [s(0, 1000), s(50, 1002), s(100, 1004), s(150, 1006), s(200, 1008), s(250, 1010), s(300, 1012)];
    const steep = [s(300, 2000, 1), s(350, 2050, 1), s(400, 2100, 1), s(450, 2150, 1), s(500, 2200, 1)];
    const samples = [...gentle, ...steep];
    const chart = buildChart(samples, box)!;
    const runs = buildGradientRuns(samples, chart, trackSteepness(samples));
    expect(runs.map((r) => r.key)).toEqual(["mild", "extreme"]);
    expect(runs.every((r) => r.d.startsWith("M"))).toBe(true);
  });
});
