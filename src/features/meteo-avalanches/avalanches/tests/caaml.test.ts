import { describe, expect, it } from "vitest";
import { bulletinAt, parseCaaml, parseContours, type Contours } from "@/features/meteo-avalanches/avalanches/logique/caaml";
import type { Ring } from "@/features/meteo-avalanches/avalanches/logique/common";

const square = (west: number, south: number, size = 1): Ring =>
  [[west, south], [west + size, south], [west + size, south + size], [west, south + size], [west, south]];

/** Extrait fictif, à la forme du CAAML v6 lu sur `EUREGIO_fr_CAAMLv6.json`. */
const bulletin = (extra: Record<string, unknown> = {}) => ({
  bulletinID: "fictif-1",
  publicationTime: "2030-01-10T16:00:00Z",
  validTime: { startTime: "2030-01-10T16:00:00Z", endTime: "2030-01-11T16:00:00Z" },
  nextUpdate: "2030-01-11T17:00:00Z",
  regions: [{ regionID: "AT-07-01", name: "Région Fictive du Tyrol" }],
  dangerRatings: [{ mainValue: "moderate", validTimePeriod: "all_day", elevation: { upperBound: "1800" } }, { mainValue: "considerable", validTimePeriod: "all_day", elevation: { lowerBound: "1800" } }],
  avalancheProblems: [{
    problemType: "wind_slab", validTimePeriod: "all_day", elevation: { lowerBound: "2000" }, aspects: ["N", "NE", "W"],
    comment: "Problème fictif.",
  }],
  avalancheActivity: { highlights: "Point fictif.", comment: "Activité fictive.<br/> Suite&nbsp;&amp; fin." },
  snowpackStructure: { comment: "Manteau fictif." },
  tendency: [{ highlights: "Tendance fictive." }],
  ...extra,
});
const body = (...bulletins: unknown[]) => ({ bulletins });

const contours: Contours = {
  "AT-07-01": [[square(11, 47)]],
  "AT-02-01": [[square(13, 46)]],
};

describe("bulletin CAAML de l'Euregio", () => {
  it("relit le degré, le problème, les textes et le service auteur", () => {
    const [b] = parseCaaml(body(bulletin()), contours)!;
    expect(b).toMatchObject({
      id: "fictif-1", validFrom: Date.parse("2030-01-10T16:00:00Z"), validTo: Date.parse("2030-01-11T16:00:00Z"),
      regions: ["Région Fictive du Tyrol"],
      summary: "Point fictif.",
      attribution: [{ name: "Service d’alerte avalanches de la province du Tyrol", url: "https://avalanche.report" }],
      ratings: [
        { level: 2, word: "limité", subdivision: "", period: "all_day", elevation: "en dessous de 1800 m" },
        { level: 3, word: "marqué", subdivision: "", period: "all_day", elevation: "au-dessus de 1800 m" },
      ],
      problems: [{ label: "Neige soufflée", elevation: "au-dessus de 2000 m", aspects: ["N", "NE", "O"], text: "Problème fictif." }],
      sections: [
        { heading: "Activité avalancheuse", text: "Activité fictive. Suite & fin." },
        { heading: "Manteau neigeux", text: "Manteau fictif." },
        { heading: "Tendance", text: "Tendance fictive." },
      ],
    });
  });
  it("cite chaque service une fois, même pour un bulletin à cheval sur deux régions", () => {
    const [b] = parseCaaml(body(bulletin({ regions: [{ regionID: "AT-07-01", name: "Tyrol" }, { regionID: "AT-02-01", name: "Carinthie" }] })), contours)!;
    expect(b.attribution).toEqual([
      { name: "Service d’alerte avalanches de la province du Tyrol", url: "https://avalanche.report" },
      { name: "Service d’alerte avalanches de Carinthie (Office du gouvernement provincial de Carinthie)", url: "https://avalanche.report" },
    ]);
  });
  it("trouve le bulletin dont la zone (union des micro-régions) contient le point", () => {
    const bulletins = parseCaaml(body(bulletin()), contours)!;
    expect(bulletinAt(bulletins, { lng: 11.5, lat: 47.5 })?.id).toBe("fictif-1");
    expect(bulletinAt(bulletins, { lng: 13.5, lat: 46.5 })).toBeNull();
  });
  it("écarte un bulletin sans validité ou dont aucune région n'a de contour connu", () => {
    expect(parseCaaml(body(bulletin({ validTime: {} })), contours)).toEqual([]);
    expect(parseCaaml(body(bulletin({ regions: [{ regionID: "AT-07-99", name: "Inconnue" }] })), contours)).toEqual([]);
  });
  it("refuse une réponse d'une autre forme", () => {
    expect(parseCaaml({ features: [] }, contours)).toBeNull();
    expect(parseCaaml("<html>", contours)).toBeNull();
  });
  it("lit le fichier des micro-régions copié par scripts/eaws-regions.mjs", () => {
    const file = { source: "fictif", licence: "CC0 1.0 Universal", copiedAt: "2026-12-14", regions: [{ id: "AT-07-01", rings: [[square(11, 47)]] }] };
    expect(parseContours(file)).toEqual({ "AT-07-01": [[square(11, 47)]] });
    expect(parseContours("<html>")).toEqual({});
  });
});
