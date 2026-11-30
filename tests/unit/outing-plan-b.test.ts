import { describe, expect, it } from "vitest";
import type { ParsedGpx, TrackPoint, TrackSegment } from "@/domain/gpx/types";
import { compareRoutes } from "@/domain/outing/compare";
import { checkTurnaround } from "@/domain/outing/turnaround";
import { DEFAULT_TIMING } from "@/domain/outing/schedule";

const p = (lat: number, ele: number | null): TrackPoint => ({ lat, lon: 6, ele, time: null });
const seg = (...points: TrackPoint[]): TrackSegment => ({ source: "track", name: null, points });
const gpx = (...segments: TrackSegment[]): ParsedGpx => ({ name: "fictive", segments, waypoints: [], warnings: [] });

describe("comparaison d'une variante", () => {
  const main = gpx(seg(p(45, 1000), p(45.018, 1600), p(45.036, 1350)));
  const short = gpx(seg(p(45, 1000), p(45.015, 1200)));
  // Les unités sont précédées d'une espace insécable : on la ramène à une espace simple pour comparer.
  const plain = (text: string) => text.replace(/\s/g, " ");
  const value = (rows: ReturnType<typeof compareRoutes>, label: string) => {
    const row = rows.find((r) => r.label === label);
    return row && { ...row, main: plain(row.main), variant: plain(row.variant) };
  };

  it("met côte à côte distance, dénivelé, point haut et durée estimée", () => {
    const rows = compareRoutes(main, short, DEFAULT_TIMING);
    expect(value(rows, "Distance")).toMatchObject({ main: "4,0 km", variant: "1,7 km" });
    expect(value(rows, "Montée")).toMatchObject({ main: "600 m", variant: "200 m" });
    expect(value(rows, "Descente")).toMatchObject({ main: "250 m", variant: "0 m" });
    expect(value(rows, "Point haut")).toMatchObject({ main: "1 600 m", variant: "1 200 m" });
    expect(value(rows, "Durée estimée")).toMatchObject({ main: "3 h", variant: "55 min" });
    expect(value(rows, "Arrivée estimée")).toBeUndefined();
  });

  it("ajoute les heures d'arrivée quand le départ est connu", () => {
    const rows = compareRoutes(main, short, { ...DEFAULT_TIMING, start: "07:00" });
    expect(value(rows, "Arrivée estimée")).toMatchObject({ main: "10 h 00", variant: "7 h 55" });
  });

  it("ne comble pas ce qui manque", () => {
    const rows = compareRoutes(main, gpx(seg(p(45, null), p(45.015, null))), DEFAULT_TIMING);
    expect(value(rows, "Montée")!.variant).toBe("Inconnue");
    expect(value(rows, "Point haut")!.variant).toBe("Inconnu");
    expect(value(rows, "Durée estimée")!.variant).toBe("Non estimée");
  });
});

describe("heure de demi-tour", () => {
  it("signale quand le passage estimé atteint ou dépasse la limite", () => {
    expect(checkTurnaround("09:00", "07:00", 135)).toEqual({ status: "late" });
    expect(checkTurnaround("09:15", "07:00", 135)).toEqual({ status: "late" });
  });

  it("ne donne aucun feu vert quand l'estimation tombe avant", () => {
    expect(checkTurnaround("10:00", "07:00", 135)).toEqual({ status: "nothing" });
  });

  it("fonctionne pour un départ de nuit", () => {
    expect(checkTurnaround("02:00", "23:00", 120)).toEqual({ status: "nothing" });
    expect(checkTurnaround("02:00", "23:00", 200)).toEqual({ status: "late" });
  });

  it("signale une limite placée avant le départ", () => {
    expect(checkTurnaround("06:00", "07:00", 60)).toEqual({ status: "before-start" });
  });

  it("se tait sans heure, sans départ ou sans estimation", () => {
    expect(checkTurnaround("", "07:00", 60)).toEqual({ status: "nothing" });
    expect(checkTurnaround("09:00", "", 60)).toEqual({ status: "nothing" });
    expect(checkTurnaround("09:00", "07:00", null)).toEqual({ status: "nothing" });
  });
});
