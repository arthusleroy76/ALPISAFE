import { describe, expect, it } from "vitest";
import { crossTrack, type BulletinSource } from "@/features/meteo-avalanches/avalanches/logique/crossing";
import { FRENCH_BULLETIN_SOURCE, freshComparison, haloLines, hasOtherLimits } from "@/features/preparation-sorties/logique/parcours/bulletin-halo";
import type { BulletinPart, TrackTerrain } from "@/features/preparation-sorties/logique/parcours/terrain";
import { measureTrack, sampleTrack } from "@/features/preparation-sorties/logique/sortie/track-terrain";
import { haversineM } from "@/shared/trace/stats";

const LAT = 45;
const LON = 6;
/** Un mètre vers le nord, en degrés. */
const NORTH = 1 / haversineM({ lat: 0, lon: 0 }, { lat: 1, lon: 0 });
/** Points à ces distances (m) au nord du départ, sur le méridien `lon`. */
const line = (meters: number[], lon = LON) => ({ points: meters.map((m) => ({ lat: LAT + m * NORTH, lon })) });
const north = (lat: number) => (lat - LAT) / NORTH;
/** Chaque ligne : ses distances au nord, au mètre. */
const drawn = (lines: Array<Array<[number, number]>>) => lines.map((points) => points.map(([, lat]) => Math.round(north(lat))));
const ends = (lines: Array<Array<[number, number]>>) => drawn(lines).map((points) => [points[0], points.at(-1)]);
const span = (fromM: number, toM: number) => ({ fromM, toM });

describe("portions en mètres vers lignes", () => {
  const one = [line([0, 1000])];

  it("une portion : coupée aux mètres dits, pas au sommet le plus proche", () => {
    expect(ends(haloLines(one, [span(105, 333)]))).toEqual([[105, 333]]);
  });

  it("garde les points de la trace entre les deux coupes", () => {
    const [points] = drawn(haloLines([line([0, 50, 100])], [span(10, 90)]));
    expect(points).toContain(50);
  });

  it("début et fin de trace", () => {
    expect(ends(haloLines(one, [span(0, 30), span(970, 1000)]))).toEqual([[0, 30], [970, 1000]]);
  });

  // Deux segments de 100 m, sur deux méridiens : la distance ne compte pas la coupure.
  const two = [line([0, 100]), line([500, 600], 6.01)];

  it("deuxième segment : les mètres reprennent où le premier finit", () => {
    expect(ends(haloLines(two, [span(130, 160)]))).toEqual([[530, 560]]);
  });

  it("portion à cheval : deux lignes, aucune ne relie les segments", () => {
    const lines = haloLines(two, [span(60, 140)]);
    expect(ends(lines)).toEqual([[60, 100], [500, 540]]);
    for (const points of lines) expect(new Set(points.map(([lon]) => lon)).size).toBe(1);
  });

  it("le demi-pas qui déborde sur le segment voisin n'est pas dessiné", () => {
    expect(ends(haloLines(two, [span(50, 110)]))).toEqual([[50, 100]]);
    expect(ends(haloLines(two, [span(90, 150)]))).toEqual([[500, 550]]);
  });

  it("un seul point à la jonction : les deux côtés, faute de savoir lequel", () => {
    expect(ends(haloLines(two, [span(90, 110)]))).toEqual([[90, 100], [500, 510]]);
  });

  it("un segment d'un seul point ne compte pas", () => {
    expect(ends(haloLines([line([0]), line([500, 600])], [span(10, 40)]))).toEqual([[510, 540]]);
  });

  it("portion d'un point, élargie d'un demi-pas", () => {
    expect(ends(haloLines(one, [span(390, 410)]))).toEqual([[390, 410]]);
  });

  it("copie abîmée : écartée ou bornée, jamais une erreur", () => {
    const bad = [span(-50, 40), span(300, 200), span(2000, 2100), span(Number.NaN, 50), span(10, Number.NaN), span(400, 400), span(980, 5000)];
    expect(ends(haloLines(one, bad))).toEqual([[0, 40], [980, 1000]]);
  });

  it("trace vide ou sans longueur : rien", () => {
    expect(haloLines([], [span(0, 10)])).toEqual([]);
    expect(haloLines([line([0, 0])], [span(0, 10)])).toEqual([]);
  });

  it("mêmes mètres que le croisement avec le bulletin, sur une trace à deux segments", () => {
    // Relief inventé : versant à 40° tourné vers l'ouest, altitude 2 200 m à la longitude de la trace.
    const sampleAt = ({ lon }: { lon: number }) => 2200 + (lon - LON) * 111_320 * Math.cos((LAT * Math.PI) / 180) * Math.tan((40 * Math.PI) / 180);
    // Le bulletin ne couvre qu'entre 2 000 et 2 400 m au nord du départ : la portion s'arrête à des endroits connus.
    const [south, high] = [LAT + 2000 * NORTH, LAT + 2400 * NORTH];
    const source: BulletinSource = {
      name: "Fictif",
      bulletins: [{
        id: "f", publishedAt: 0, validFrom: 0, validTo: 10, nextUpdate: null, regions: [], ratings: [],
        problems: [{ label: "Neige soufflée", period: "all_day", text: "", elevation: null, elevationRange: null, aspects: ["O"] }],
        rings: [[[[5, south], [7, south], [7, high], [5, high], [5, south]]]],
      }] as unknown as BulletinSource["bulletins"],
    };
    const segments = [line([0, 700, 1500]), line([1800, 2137, 2600])];
    const { lines, stepM } = measureTrack(segments);
    const result = crossTrack(lines.map((item) => sampleTrack([item], stepM)), sampleAt, [source], 5);
    const portions = result.status === "ok" ? result.portions : [];
    expect(portions).toHaveLength(1);
    const [{ fromM, toM, points }] = portions;
    const [shown] = drawn(haloLines(segments, [span(Math.round(fromM - stepM / 2), Math.round(toM + stepM / 2))]));
    expect(Math.abs(shown[0] - (north(points[0][1]) - stepM / 2))).toBeLessThanOrEqual(1);
    expect(Math.abs(shown.at(-1)! - (north(points.at(-1)![1]) + stepM / 2))).toBeLessThanOrEqual(1);
  });
});

const part = (patch: Partial<BulletinPart> = {}): BulletinPart => ({
  day: "2027-01-05", status: "ok", used: [], portions: [{ fromM: 10, toM: 90, problems: ["Neige soufflée"] }], portionsTotal: 1,
  uncompared: [], uncomparedM: 0, uncomparedTotal: 0, outside: [], silent: [], altitudeMissing: false, treeline: false, ...patch,
});
const relief = (bulletin: BulletinPart | null = part()) => ({ track: "a", bulletin }) as TrackTerrain;

describe("comparaison encore valable", () => {
  it("même trace, même jour : la comparaison, avec ou sans portion", () => {
    expect(freshComparison(relief(), "a", "2027-01-05")).toEqual(part());
    expect(freshComparison(relief(part({ portions: [], portionsTotal: 0 })), "a", "2027-01-05")?.portions).toEqual([]);
  });

  it.each<[string, TrackTerrain | undefined, string, string]>([
    ["pas de lecture", undefined, "a", "2027-01-05"],
    ["trace changée", relief(), "b", "2027-01-05"],
    ["jour changé", relief(), "a", "2027-01-06"],
    ["jour effacé", relief(), "a", ""],
    ["pas de bulletin croisé", relief(null), "a", "2027-01-05"],
    ["statut sans bulletin", relief(part({ status: "no-bulletin" })), "a", "2027-01-05"],
    ["statut sans orientation", relief(part({ status: "no-aspect" })), "a", "2027-01-05"],
    ["relief illisible", relief(part({ status: "unreadable" })), "a", "2027-01-05"],
  ])("%s : rien", (_, value, key, day) => {
    expect(freshComparison(value, key, day)).toBeNull();
  });
});

describe("limites à lire dans le bloc", () => {
  const used = (source: string) => [{ source, regions: [], publishedAt: null, validFrom: 0, validTo: 1 }];

  it("aucune : pas de renvoi", () => {
    expect(hasOtherLimits(part({ used: used("SLF (Suisse)"), uncomparedM: 400 }))).toBe(false);
  });

  it.each<[string, Partial<BulletinPart>]>([
    ["bulletin français", { used: used(FRENCH_BULLETIN_SOURCE) }],
    ["limite de la forêt", { treeline: true }],
    ["altitude non publiée", { altitudeMissing: true }],
    ["source sans réponse", { silent: ["AINEVA"] }],
    ["bulletin d'un autre jour", { outside: [{ source: "SLF (Suisse)", validFrom: 0, validTo: 1 }] }],
    ["liste coupée", { portionsTotal: 2 }],
  ])("%s : renvoi", (_, patch) => {
    expect(hasOtherLimits(part(patch))).toBe(true);
  });
});
