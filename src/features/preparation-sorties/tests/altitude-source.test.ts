import { describe, expect, it } from "vitest";
import type { ParsedGpx } from "@/shared/gpx/types";
import { computeStats } from "@/shared/trace/stats";
import { fromRelief } from "@/features/preparation-sorties/logique/sortie/altitude-source";
import { ELEVATED_NAME } from "@/features/preparation-sorties/logique/sortie/draw";

const gpx = (ele: number | null, more: Partial<ParsedGpx> = {}, name: string | null = null): ParsedGpx => ({
  name: "fictive",
  segments: [{ source: "track", name, points: [{ lat: 45, lon: 6, ele, time: null }, { lat: 45.01, lon: 6, ele, time: null }] }],
  waypoints: [],
  warnings: [],
  ...more,
});
const origin = { source: "c2c" } as ParsedGpx["origin"];
const relief = (track: ParsedGpx) => fromRelief(track, computeStats(track.segments));

describe("provenance des altitudes d’une trace jointe", () => {
  it("un fichier ordinaire garde les siennes", () => {
    expect(relief(gpx(1000))).toBe(false);
  });
  it("le fichier dit que ses altitudes viennent du relief", () => {
    expect(relief(gpx(1000, { altitudes: "relief" }))).toBe(true);
  });
  it("un tracé fait à la main et complété sur le relief", () => {
    expect(relief(gpx(1000, {}, ELEVATED_NAME))).toBe(true);
  });
  it("un itinéraire en ligne reçoit ses altitudes du relief, s’il en a", () => {
    expect(relief(gpx(1000, { origin }))).toBe(true);
    expect(relief(gpx(null, { origin }))).toBe(false);
  });
});
