import { describe, expect, it } from "vitest";
import eaws from "@/features/meteo-avalanches/avalanches/donnees/eaws-regions-italie-aran.json";
import { inside, type Ring } from "@/features/meteo-avalanches/avalanches/logique/common";
import { coverageOf } from "@/features/meteo-avalanches/avalanches/logique/coverage";

/** Part des points d'une grille (0,02°) prise dans les micro-régions EAWS pour lesquels l'esquisse propose la bonne région. */
const miss: Record<string, number[][]> = {};
function agreement(prefix: string) {
  let right = 0, total = 0;
  for (const region of eaws.regions.filter((r) => r.id.startsWith(prefix))) {
    for (const [outline] of region.rings as unknown as Ring[][]) {
      const [xs, ys] = [outline.map((p) => p[0]), outline.map((p) => p[1])];
      for (let lng = Math.min(...xs); lng < Math.max(...xs); lng += 0.02) {
        for (let lat = Math.min(...ys); lat < Math.max(...ys); lat += 0.02) {
          if (!inside(outline, { lng, lat })) continue;
          const coverage = coverageOf({ lng, lat });
          total += 1;
          const got = coverage.source === "aineva" ? coverage.region : String(coverage.source);
          (miss[prefix + ">" + got] ??= []).push([+lng.toFixed(2), +lat.toFixed(2)]);
          if (prefix === "ES-CT-L" ? coverage.source === "aran" : coverage.source === "aineva" && coverage.region === prefix) right += 1;
        }
      }
    }
  }
  return Math.round((100 * right) / total);
}

describe("esquisses d'AINEVA et du Val d'Aran face aux micro-régions", () => {
  it("proposent la bonne région dans la grande majorité des points", () => {
    const shares = Object.fromEntries(["IT-21", "IT-23", "IT-25", "IT-34", "IT-36", "IT-57", "ES-CT-L"].map((id) => [id, agreement(id)]));
    for (const [k, v] of Object.entries(miss)) console.log(k, v.length, "lng", Math.min(...v.map((p) => p[0])), Math.max(...v.map((p) => p[0])), "lat", Math.min(...v.map((p) => p[1])), Math.max(...v.map((p) => p[1])));
    for (const [id, share] of Object.entries(shares)) expect(share, `${id} : ${JSON.stringify(shares)}`).toBeGreaterThanOrEqual(80);
  });
});
