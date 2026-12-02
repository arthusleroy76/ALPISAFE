import { describe, expect, it } from "vitest";
import type { Checkpoint, RoadbookRow } from "@/domain/outing/checkpoints";
import { buildStages, readNights, toggleNight } from "@/domain/outing/stages";

const row = (key: string, name: string, index: number, distanceM: number, ascentM: number | null, descentM: number | null, minutes: number | null): RoadbookRow => ({
  key, name, index, distanceM, ascentM, descentM, minutes, checkpoints: [], ele: null, leg: null,
});
const rows = [
  row("depart", "Départ", 0, 0, 0, 0, 0),
  row("a", "Refuge A", 10, 6000, 900, 100, 240),
  row("b", "Col B", 20, 9000, 1200, 700, 330),
  row("arrivee", "Arrivée", 30, 15000, 1300, 1500, 480),
];

describe("étapes par jour", () => {
  it("sans nuit choisie, une seule étape du départ à l'arrivée", () => {
    expect(buildStages(rows, [])).toEqual([{ day: 1, from: "Départ", to: "Arrivée", distanceM: 15000, ascentM: 1300, descentM: 1500, minutes: 480 }]);
  });
  it("coupe à chaque nuit, dans l'ordre du parcours et pas dans celui du choix", () => {
    expect(buildStages(rows, ["b", "a"])).toEqual([
      { day: 1, from: "Départ", to: "Refuge A", distanceM: 6000, ascentM: 900, descentM: 100, minutes: 240 },
      { day: 2, from: "Refuge A", to: "Col B", distanceM: 3000, ascentM: 300, descentM: 600, minutes: 90 },
      { day: 3, from: "Col B", to: "Arrivée", distanceM: 6000, ascentM: 100, descentM: 800, minutes: 150 },
    ]);
  });
  it("écarte une nuit qui n'est plus un point de passage, et n'invente rien sans altitude ni horaire", () => {
    expect(buildStages(rows, ["disparu"])).toHaveLength(1);
    const bare = [row("depart", "Départ", 0, 0, null, null, null), row("a", "A", 5, 100, null, null, null), row("arrivee", "Arrivée", 9, 300, null, null, null)];
    expect(buildStages(bare, ["a"]).map((s) => [s.ascentM, s.descentM, s.minutes])).toEqual([[null, null, null], [null, null, null]]);
  });
  it("choisit au plus autant de nuits que de jours moins un, sans corriger en silence", () => {
    const first = toggleNight([], "a", 2);
    expect(first).toEqual(["a"]);
    expect(toggleNight(first, "b", 2)).toBe(first);
    expect(toggleNight(first, "a", 2)).toEqual([]);
    expect(toggleNight([], "a", 1)).toEqual([]);
  });
  it("relit les nuits d'une sortie enregistrée : seuls les points existants restent", () => {
    const checkpoints = [{ id: "a", index: 10, name: "A", origin: "ajout" }, { id: "b", index: 20, name: "B", origin: "ajout" }] as Checkpoint[];
    expect(readNights(["a", "zz", 4, "a", "b"], checkpoints)).toEqual(["a", "b"]);
    expect(readNights("nope", checkpoints)).toEqual([]);
  });
});
