import { describe, expect, it } from "vitest";
import type { TrackPoint, TrackSegment, Waypoint } from "@/shared/gpx/types";
import { addCheckpoint, checkpointsFromFile, roadbook } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { buildSchedule, DEFAULT_PACE } from "@/features/preparation-sorties/logique/sortie/schedule";
import { buildProfile } from "@/shared/trace/profile";

const p = (lat: number, ele: number | null): TrackPoint => ({ lat, lon: 6, ele, time: null });
const seg = (...points: TrackPoint[]): TrackSegment => ({ source: "track", name: null, points });
const hill = [seg(p(45, 1000), p(45.009, 1300), p(45.018, 1600), p(45.027, 1350), p(45.036, 1350))];
const samples = buildProfile(hill);
const way = (lat: number, lon: number, name: string | null): Waypoint => ({ lat, lon, ele: null, name });

describe("repères du fichier", () => {
  it("reprend ceux qui sont près de la trace, dans l'ordre de passage, et compte les autres", () => {
    const result = checkpointsFromFile(samples, [way(45.027, 6.0001, "Lac"), way(45.018, 6.0001, "Col"), way(45.2, 6.3, "Loin")]);
    expect(result.checkpoints.map((c) => [c.name, c.index, c.origin])).toEqual([["Col", 2, "fichier"], ["Lac", 3, "fichier"]]);
    expect(result.tooFar).toBe(1);
  });

  it("nomme un repère sans nom par sa distance", () => {
    expect(checkpointsFromFile(samples, [way(45.018, 6, null)]).checkpoints[0].name).toBe("Repère au km 2,0");
  });
});

describe("points ajoutés", () => {
  it("les range dans l'ordre de passage avec des identifiants distincts", () => {
    const first = addCheckpoint([], samples, 3, "  Lac  ");
    const both = addCheckpoint(first, samples, 1, "");
    expect(both.map((c) => [c.name, c.index])).toEqual([["Point au km 1,0", 1], ["Lac", 3]]);
    expect(new Set(both.map((c) => c.id)).size).toBe(2);
  });

  it("borne la longueur du nom", () => {
    expect(addCheckpoint([], samples, 1, "x".repeat(200))[0].name).toHaveLength(60);
  });
});

describe("feuille de route", () => {
  const checkpoints = addCheckpoint([], samples, 2, "Col");

  it("donne départ, points et arrivée avec distance, altitude, dénivelé et minutes", () => {
    const schedule = buildSchedule(hill, DEFAULT_PACE, 0)!;
    const rows = roadbook(hill, checkpoints, schedule);
    expect(rows.map((r) => r.name)).toEqual(["Départ", "Col", "Arrivée"]);
    expect(rows[1]).toMatchObject({ ele: 1600, ascentM: 600, descentM: 0 });
    expect(rows[1].distanceM).toBeCloseTo(2001.5, 0);
    expect(rows[1].minutes).toBeCloseTo(135, 0);
    expect(rows[2].minutes).toBeCloseTo(schedule.totalMinutes, 6);
    // Étape depuis la ligne précédente.
    expect(rows[2].leg).toMatchObject({ ascentM: 0, descentM: 250 });
    expect(rows[0].leg).toBeNull();
  });

  it("fond un point placé au départ ou à l'arrivée dans cette ligne", () => {
    const rows = roadbook(hill, addCheckpoint(addCheckpoint([], samples, 0, "Parking"), samples, 4, "Refuge"), null);
    expect(rows.map((r) => r.name)).toEqual(["Départ · Parking", "Arrivée · Refuge"]);
    expect(rows[1].minutes).toBeNull();
  });

  it("sans altitude, ne donne ni dénivelé ni temps", () => {
    const flat = [seg(p(45, null), p(45.009, null))];
    const rows = roadbook(flat, [], null);
    expect(rows[1]).toMatchObject({ ele: null, ascentM: null, descentM: null, minutes: null });
  });
});
