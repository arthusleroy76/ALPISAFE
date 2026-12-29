import { describe, expect, it } from "vitest";
import { searchFrom } from "@/features/parkings/logique/search-point";
import { frParkings } from "@/shared/i18n/fr-parkings";
import { frStops } from "@/shared/i18n/fr-arrets";

const lieu = { kind: "lieu", lat: 45.38, lng: 6.83 };
const track = [{ points: [] }, { points: [{ lat: 45.0458, lon: 6.405, ele: 1500 }, { lat: 45.05, lon: 6.41 }] }];

describe("point de départ de la recherche dans Préparer", () => {
  it("part du premier point d'une trace lisible", () => {
    expect(searchFrom(lieu, true, track, false)).toEqual({ kind: "start", point: { lat: 45.0458, lng: 6.405, ele: 1500 } });
  });

  it("attend une trace jointe pas encore lue, sans partir du lieu entre-temps", () => {
    expect(searchFrom(lieu, true, null, false)).toEqual({ kind: "waiting" });
  });

  it("part du lieu sans trace, et ignore des segments restés d'une trace retirée", () => {
    const expected = { kind: "place", point: { lat: 45.38, lng: 6.83 }, massif: false, unreadable: false };
    expect(searchFrom(lieu, false, null, false)).toEqual(expected);
    expect(searchFrom(lieu, false, track, false)).toEqual(expected);
  });

  it("part du lieu quand la trace est illisible ou sans point, et le dit pour l'illisible", () => {
    expect(searchFrom(lieu, true, null, true)).toMatchObject({ kind: "place", unreadable: true });
    expect(searchFrom(lieu, true, [{ points: [] }], false)).toMatchObject({ kind: "place", unreadable: false });
  });

  it("signale un massif, dont le point n'est qu'un centre approximatif", () => {
    expect(searchFrom({ ...lieu, kind: "massif" }, false, null, false)).toMatchObject({ kind: "place", massif: true });
    expect(searchFrom({ ...lieu, kind: "massif" }, true, track, false)).toMatchObject({ kind: "start" });
  });
});

describe("textes pour un lieu choisi", () => {
  const texts = [frParkings.intro.place, frParkings.sent.place, frParkings.distance.place("300 m"), frStops.intro.place, frStops.none.place];

  it("ne parlent jamais du centre de la carte", () => {
    for (const text of texts) expect(text).not.toMatch(/centre de la carte|centre cherché/i);
    expect(frParkings.distance.place("300 m")).toBe("à 300 m du lieu choisi à vol d’oiseau");
  });

  it("disent ce qui part, à quoi c'est arrondi et chez qui", () => {
    expect(frParkings.sent.place).toMatch(/lieu choisi.*arrondi à une dizaine de mètres.*Overpass/);
  });

  it("préviennent que la recherche autour d'un massif a peu de chances de servir", () => {
    expect(frParkings.prep.massif).toMatch(/centre approximatif.*1,5 km.*peu de chances/);
  });
});
