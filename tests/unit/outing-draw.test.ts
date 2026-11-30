import { describe, expect, it } from "vitest";
import { parseGpx } from "@/domain/gpx/parse";
import { addDraftPoint, DRAFT_MAX, draftDistanceM, draftFromGpx, draftToGpx, nameDraftPoint, removeDraftPoint, type DraftPoint } from "@/domain/outing/draw";
import { draftData } from "@/map/gpx-data";

const two: DraftPoint[] = [{ lat: 45, lon: 6, name: "" }, { lat: 45.009, lon: 6, name: "Col <fictif>" }];

describe("tracé à la main", () => {
  it("ajoute les points posés, arrondis au décimètre, sans répéter le dernier", () => {
    const one = addDraftPoint([], { lat: 45.00000012, lon: 6.00000049 });
    expect(one).toEqual([{ lat: 45, lon: 6, name: "" }]);
    expect(addDraftPoint(one, { lat: 45.000001, lon: 6 })).toBe(one);
    expect(addDraftPoint(one, { lat: 45.009, lon: 6 })).toHaveLength(2);
  });
  it("ramène une longitude faite d'un tour de carte et refuse une position impossible", () => {
    expect(addDraftPoint([], { lat: 45, lon: 366 })[0].lon).toBe(6);
    expect(addDraftPoint(two, { lat: 95, lon: 6 })).toBe(two);
    expect(addDraftPoint(two, { lat: Number.NaN, lon: 6 })).toBe(two);
  });
  it("s'arrête au nombre de points prévu", () => {
    const full = Array.from({ length: DRAFT_MAX }, (_, i) => ({ lat: 45 + i / 1000, lon: 6, name: "" }));
    expect(addDraftPoint(full, { lat: 44, lon: 6 })).toBe(full);
  });
  it("nomme et retire un point sans toucher aux autres", () => {
    expect(nameDraftPoint(two, 0, "x".repeat(99))[0].name).toHaveLength(60);
    expect(removeDraftPoint(two, 0)).toEqual([two[1]]);
    expect(two).toHaveLength(2);
  });
  it("mesure la distance en lignes droites", () => {
    expect(draftDistanceM(two)).toBeGreaterThan(995);
    expect(draftDistanceM(two)).toBeLessThan(1006);
    expect(draftDistanceM([two[0]])).toBe(0);
  });
  it("devient une route GPX, annoncée comme lignes droites, sans altitude", () => {
    const gpx = parseGpx(draftToGpx(two));
    expect(gpx.name).toBe("Tracé à la main");
    expect(gpx.segments.map((s) => [s.source, s.points.length])).toEqual([["route", 2]]);
    expect(gpx.segments[0].points.every((p) => p.ele === null && p.time === null)).toBe(true);
    expect(gpx.waypoints).toEqual([{ lat: 45.009, lon: 6, ele: null, name: "Col <fictif>" }]);
    expect(gpx.warnings.map((w) => w.code)).toEqual(expect.arrayContaining(["route-straight-lines", "no-elevation"]));
  });
  it("se reprend depuis le fichier produit, noms compris", () => {
    expect(draftFromGpx(parseGpx(draftToGpx(two)))).toEqual(two);
  });
  it("ne reprend pas une trace enregistrée ni une route à plusieurs morceaux", () => {
    expect(draftFromGpx(parseGpx('<gpx><trk><trkseg><trkpt lat="45" lon="6"/><trkpt lat="45.1" lon="6"/></trkseg></trk></gpx>'))).toBeNull();
    const route = '<rte><rtept lat="45" lon="6"/><rtept lat="45.1" lon="6"/></rte>';
    expect(draftFromGpx(parseGpx(`<gpx>${route}${route}</gpx>`))).toBeNull();
  });
  it("se dessine en lignes et en points numérotés", () => {
    expect(draftData([]).features).toEqual([]);
    expect(draftData([two[0]]).features.map((f) => f.geometry.type)).toEqual(["Point"]);
    const features = draftData(two).features;
    expect(features.map((f) => f.geometry.type)).toEqual(["LineString", "Point", "Point"]);
    expect(features[2].properties).toEqual({ label: "2" });
  });
});
