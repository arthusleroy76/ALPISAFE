import { describe, expect, it } from "vitest";
import { bulletinAt, bulletinState, describeElevation, parseBulletins, plainText } from "@/features/meteo-avalanches/avalanches/logique/slf";

const square = (west: number, south: number, size = 1) => [[west, south], [west + size, south], [west + size, south + size], [west, south + size], [west, south]];

/** Réponse inventée, à la forme de l'API du SLF. Données fictives. */
const feature = (extra: Record<string, unknown> = {}, geometry: unknown = { type: "Polygon", coordinates: [square(7, 46)] }) => ({
  type: "Feature", geometry,
  properties: {
    bulletinID: "fictif-1",
    publicationTime: "2030-01-10T16:00:00Z",
    validTime: { startTime: "2030-01-10T16:00:00Z", endTime: "2030-01-11T16:00:00Z" },
    nextUpdate: "2030-01-11T07:00:00Z",
    regions: [{ regionID: "CH-0000", name: "Région Fictive" }],
    dangerRatings: [{ mainValue: "considerable", validTimePeriod: "all_day", customData: { CH: { subdivision: "minus" } } }],
    avalancheProblems: [{
      problemType: "persistent_weak_layers", validTimePeriod: "all_day", dangerRatingValue: "considerable",
      comment: "Texte fictif.<br/> Suite&nbsp;&amp; fin.", elevation: { lowerBound: "2600" }, aspects: ["N", "NE", "W"],
    }],
    ...extra,
  },
});
const body = (...features: unknown[]) => ({ type: "FeatureCollection", features });

describe("bulletin du SLF", () => {
  it("relit le degré publié, sa subdivision, les problèmes et la validité", () => {
    const [bulletin] = parseBulletins(body(feature()))!;
    expect(bulletin).toMatchObject({
      id: "fictif-1", validFrom: Date.parse("2030-01-10T16:00:00Z"), validTo: Date.parse("2030-01-11T16:00:00Z"),
      regions: ["Région Fictive"],
      ratings: [{ level: 3, word: "marqué", subdivision: "−", period: "all_day" }],
      problems: [{ label: "Neige ancienne (couches fragiles persistantes)", elevation: "au-dessus de 2600 m", aspects: ["N", "NE", "O"], text: "Texte fictif. Suite & fin." }],
    });
  });
  it("ne déduit aucun degré quand il n'y en a pas ou qu'il est inconnu", () => {
    for (const mainValue of ["no_rating", "no_snow", "inconnu"]) {
      const [bulletin] = parseBulletins(body(feature({ dangerRatings: [{ mainValue, validTimePeriod: "all_day" }] })))!;
      expect(bulletin.ratings[0].level).toBeNull();
    }
    expect(parseBulletins(body(feature({ dangerRatings: undefined })))![0].ratings).toEqual([]);
  });
  it("écarte un bulletin sans validité ou sans zone, et refuse une réponse d'une autre forme", () => {
    expect(parseBulletins(body(feature({ validTime: {} }), feature({}, null)))).toEqual([]);
    expect(parseBulletins({ bulletins: [] })).toBeNull();
    expect(parseBulletins("<html>")).toBeNull();
  });
  it("trouve le bulletin de la zone qui contient le point, trous et zones multiples compris", () => {
    const holed = feature({ bulletinID: "troue" }, { type: "Polygon", coordinates: [square(7, 46, 1), square(7.4, 46.4, 0.2)] });
    const multi = feature({ bulletinID: "multi" }, { type: "MultiPolygon", coordinates: [[square(9, 46)], [square(10, 47)]] });
    const bulletins = parseBulletins(body(holed, multi))!;
    expect(bulletinAt(bulletins, { lng: 7.1, lat: 46.1 })?.id).toBe("troue");
    expect(bulletinAt(bulletins, { lng: 7.5, lat: 46.5 })).toBeNull();
    expect(bulletinAt(bulletins, { lng: 10.5, lat: 47.5 })?.id).toBe("multi");
    expect(bulletinAt(bulletins, { lng: 6, lat: 45 })).toBeNull();
  });
  it("distingue un bulletin à venir, valable ou expiré", () => {
    const [bulletin] = parseBulletins(body(feature()))!;
    expect(bulletinState(bulletin, bulletin.validFrom - 1)).toBe("a-venir");
    expect(bulletinState(bulletin, bulletin.validFrom)).toBe("valable");
    expect(bulletinState(bulletin, bulletin.validTo)).toBe("expire");
  });
  it("écrit les altitudes publiées sans rien compléter", () => {
    expect(describeElevation({ lowerBound: "2600" })).toBe("au-dessus de 2600 m");
    expect(describeElevation({ upperBound: "1800" })).toBe("en dessous de 1800 m");
    expect(describeElevation({ lowerBound: "1600", upperBound: "2400" })).toBe("entre 1600 et 2400 m");
    expect(describeElevation({ lowerBound: "treeline" })).toBe("au-dessus de la limite de la forêt");
    expect(describeElevation({})).toBeNull();
    expect(describeElevation(undefined)).toBeNull();
  });
  it("retire toute balise du texte publié", () => {
    expect(plainText("<h2>Titre</h2><ul><li>Un&nbsp;m</li></ul><script>x()</script>")).toBe("Titre Un m x()");
    expect(plainText(undefined)).toBe("");
  });
});
