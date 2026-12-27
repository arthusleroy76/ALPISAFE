import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { packPoints, readPoints } from "@/features/refuges/logique/catalogue/points";
import { claim, structure } from "./fixtures-catalogue";

const roundTrip = (...structures: Parameters<typeof packPoints>[0]) => readPoints(JSON.parse(JSON.stringify(packPoints(structures))))!;

describe("points de la carte et de la recherche", () => {
  it("rend les champs de la carte, les autres noms et l'espace hiver déclaré", () => {
    const [point] = roundTrip(structure({
      massif: "Mont-Blanc", countries: ["FR", "IT"], otherNames: [{ lang: "it", name: "Rifugio" }],
      claims: [claim({ field: "espaceHiverExistant", value: "oui", level: "importe", confirmedOn: null })],
    }));
    expect(point).toEqual({
      id: "r1", name: "Refuge d'essai", category: "refuge", lat: 45.5, lng: 6.5, altitude: 2000,
      countries: ["FR", "IT"], massif: "Mont-Blanc", aliases: ["Rifugio"], missing: false, claims: [],
      winterRoom: [claim({ field: "espaceHiverExistant", value: "oui", level: "importe", confirmedOn: null })],
    });
  });

  it("une structure disparue de la source reste marquée", () => {
    const points = roundTrip(structure({ id: "a", lat: 45 }), structure({ id: "b", lat: 46, missingSince: "2026-12-01" }));
    expect(points.map(({ id, missing }) => [id, missing])).toEqual([["a", false], ["b", true]]);
  });

  it("garde le vide : nom, altitude et massif inconnus", () => {
    const [point] = roundTrip(structure({ name: null, altitude: null }));
    expect(point).toMatchObject({ name: null, altitude: null, massif: null, aliases: [], winterRoom: [], claims: [] });
  });

  it("local d'hiver : les dates suivent quand un « oui » existe, sinon rien", () => {
    const yes = claim({ field: "espaceHiverExistant", value: "oui", level: "importe", confirmedOn: null, sourceDate: "2020-01-01" });
    const no = claim({ field: "espaceHiverExistant", value: "non", source: "refuges.info" });
    const [both, onlyNo] = roundTrip(structure({ id: "a", lat: 45, claims: [yes, no] }), structure({ id: "b", lat: 46, claims: [no] }));
    expect(both.winterRoom).toEqual([yes, no]);
    expect(onlyNo.winterRoom).toEqual([]);
  });

  it("local d'hiver : la colonne porte aussi les capacités, sans ligne pour qui n'a ni « oui » ni capacité", () => {
    const capacity = claim({ field: "capaciteHiver", value: "6", level: "importe", confirmedOn: null });
    const no = claim({ field: "espaceHiverExistant", value: "non", source: "refuges.info" });
    const packed = packPoints([
      structure({ id: "a", lat: 45, claims: [capacity] }),
      structure({ id: "b", lat: 46, claims: [capacity, no] }),
      structure({ id: "c", lat: 47, claims: [no, claim({ field: "capacite", value: "40" })] }),
    ]) as { winterRoom: Record<string, unknown> };
    expect(Object.keys(packed.winterRoom)).toEqual(["0", "1"]);
    expect(readPoints(JSON.parse(JSON.stringify(packed)))!.map((point) => point.winterRoom)).toEqual([[capacity], [capacity, no], []]);
  });

  it("ne garde que les six états, datés ou déclarés", () => {
    const kept = [
      claim({ field: "ouverture", value: "ouvert" }),
      claim({ field: "gardiennage", value: "garde", level: "importe" }),
      claim({ field: "reservation", value: "obligatoire", level: "declare", confirmedOn: null }),
    ];
    const [point] = roundTrip(structure({
      claims: [...kept, claim({ field: "reservation", value: "conseillee", level: "importe", confirmedOn: null }), claim({ field: "douche", value: "oui" })],
    }));
    expect(point.claims).toEqual(kept);
  });

  it("l'arrondi des coordonnées ne change jamais de case", () => {
    const [point] = roundTrip(structure({ lat: 45.9999999, lng: -0.0000001 }));
    expect([Math.floor(point.lat), Math.floor(point.lng)]).toEqual([45, -1]);
  });

  it("un fichier illisible rend null, jamais une liste vide", () => {
    const packed = JSON.parse(JSON.stringify(packPoints([structure()])));
    for (const broken of [null, "<html>", {}, { ...packed, v: 1 }, { ...packed, winterRoom: [] }, { ...packed, lat: [] }, { ...packed, category: [99] }, { ...packed, id: [1] }]) {
      expect(readPoints(broken)).toBeNull();
    }
    expect(readPoints(packPoints([]))).toEqual([]);
  });

  it("le fichier en colonnes est plus léger que les objets", () => {
    const many = Array.from({ length: 500 }, (_, i) => structure({ id: `r${i}`, name: `Refuge ${i}`, lat: 45 + i / 1000 }));
    const size = (value: unknown) => gzipSync(JSON.stringify(value)).length;
    expect(size(packPoints(many))).toBeLessThan(size(readPoints(packPoints(many))));
  });
});
