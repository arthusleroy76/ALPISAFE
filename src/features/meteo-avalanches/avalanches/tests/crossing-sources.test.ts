import { describe, expect, it } from "vitest";
import type { Bulletin } from "@/features/meteo-avalanches/avalanches/logique/common";
import { crossTrack, sourcesWithoutBulletin, type BulletinSource } from "@/features/meteo-avalanches/avalanches/logique/crossing";

/** Données fictives — ne pas utiliser pour une sortie. */
const bulletin = (id: string, validFrom = 0, validTo = 1000): Bulletin => ({
  id, publishedAt: 1, validFrom, validTo, nextUpdate: null, regions: [id], ratings: [], rings: [[[[6, 45], [8, 45], [8, 47], [6, 47], [6, 45]]]],
  problems: [{ label: "Neige soufflée", period: "all_day", elevation: null, aspects: ["O"], text: "" }],
});
const track = [[{ lat: 46, lon: 7 }, { lat: 46.001, lon: 7 }]];
const slope = () => 2000;
const used = (sources: BulletinSource[]) => {
  const found = crossTrack(track, slope, sources, 500);
  return "used" in found ? found.used.map((item) => item.source) : [];
};

describe("sources d'un croisement", () => {
  it("un point écarté par une source va à la suivante", () => {
    expect(used([{ name: "A", bulletins: [bulletin("a")], skip: () => true }, { name: "B", bulletins: [bulletin("b")] }])).toEqual(["B"]);
  });

  it("nomme les sources dont aucun bulletin en cours ne couvre la trace : périmé, vide, ailleurs ou écarté", () => {
    const elsewhere = { ...bulletin("loin"), rings: [[[[0, 0], [1, 0], [1, 1], [0, 0]] as Array<[number, number]>]] };
    const sources: BulletinSource[] = [
      { name: "Valable", bulletins: [bulletin("a")] },
      { name: "Périmé", bulletins: [bulletin("b", 0, 10)] },
      { name: "Vide", bulletins: [] },
      { name: "Ailleurs", bulletins: [elsewhere] },
      { name: "Écarté", bulletins: [bulletin("c")], skip: () => true },
    ];
    expect(sourcesWithoutBulletin(track, sources, 500)).toEqual(["Périmé", "Vide", "Ailleurs", "Écarté"]);
  });

  it("un bulletin en cours n'est pas caché par un bulletin périmé de la même zone", () => {
    const sources = [{ name: "A", bulletins: [bulletin("vieux", 0, 10), bulletin("du jour")] }];
    expect(sourcesWithoutBulletin(track, sources, 500)).toEqual([]);
    expect(used(sources)).toEqual(["A"]);
  });
});
