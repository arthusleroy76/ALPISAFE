import { describe, expect, it } from "vitest";
import type { Checkpoint, RoadbookRow } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { buildStages, readNights, readStarts, setStart, stageClock, toggleNight } from "@/features/preparation-sorties/logique/sortie/stages";

const row = (key: string, name: string, index: number, distanceM: number, ascentM: number | null, descentM: number | null, minutes: number | null): RoadbookRow => ({
  key, name, index, distanceM, ascentM, descentM, minutes, minutesLow: minutes, checkpoints: [], ele: null, leg: null, byRule: minutes === null ? [] : [minutes],
});
const rows = [
  row("depart", "Départ", 0, 0, 0, 0, 0),
  row("a", "Refuge A", 10, 6000, 900, 100, 240),
  row("b", "Col B", 20, 9000, 1200, 700, 330),
  row("arrivee", "Arrivée", 30, 15000, 1300, 1500, 480),
];

describe("étapes par jour", () => {
  it("sans nuit choisie, une seule étape du départ à l'arrivée", () => {
    expect(buildStages(rows, [])).toEqual([{ day: 1, from: "Départ", to: "Arrivée", distanceM: 15000, ascentM: 1300, descentM: 1500, minutes: 480, minutesLow: 480, endIndex: 30 }]);
  });
  it("coupe à chaque nuit, dans l'ordre du parcours et pas dans celui du choix", () => {
    expect(buildStages(rows, ["b", "a"])).toEqual([
      { day: 1, from: "Départ", to: "Refuge A", distanceM: 6000, ascentM: 900, descentM: 100, minutes: 240, minutesLow: 240, endIndex: 10 },
      { day: 2, from: "Refuge A", to: "Col B", distanceM: 3000, ascentM: 300, descentM: 600, minutes: 90, minutesLow: 90, endIndex: 20 },
      { day: 3, from: "Col B", to: "Arrivée", distanceM: 6000, ascentM: 100, descentM: 800, minutes: 150, minutesLow: 150, endIndex: 30 },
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

describe("heure de départ de chaque jour", () => {
  const stage = (minutes: number | null, minutesLow = minutes) => ({ day: 1, from: "A", to: "B", distanceM: 1000, ascentM: 0, descentM: 0, minutes, minutesLow, endIndex: 1 });
  it("calcule l'arrivée depuis le départ noté, arrondie à cinq minutes", () => {
    expect(stageClock(stage(245), "07:30")).toEqual({ start: "7 h 30", arrival: "11 h 35", nextDay: false });
  });
  it("donne l'arrivée entre les deux durées quand la règle en a deux", () => {
    expect(stageClock(stage(600, 480), "07:00")).toEqual({ start: "7 h 00", arrival: "entre 15 h 00 et 17 h 00", nextDay: false });
  });
  it("ne devine rien : sans départ ou sans durée, pas d'arrivée", () => {
    expect(stageClock(stage(245), "")).toEqual({ start: null, arrival: null, nextDay: false });
    expect(stageClock(stage(null), "07:30")).toEqual({ start: "7 h 30", arrival: null, nextDay: false });
    expect(stageClock(stage(245), "7h30")).toEqual({ start: null, arrival: null, nextDay: false });
  });
  it("dit quand l'arrivée passe minuit, sans la présenter comme une heure du jour", () => {
    expect(stageClock(stage(600), "20:00")).toEqual({ start: "20 h 00", arrival: "6 h 00", nextDay: true });
  });
  it("note une heure par jour, efface avec une saisie vide et refuse une heure qui n'existe pas", () => {
    const one = setStart([], 1, "06:45");
    expect(one).toEqual(["", "06:45"]);
    expect(setStart(one, 0, "25:00")).toBe(one);
    expect(setStart(one, 1, "")).toEqual(["", ""]);
    expect(setStart(one, 40, "06:00")).toBe(one);
  });
  it("relit les heures d'une sortie enregistrée : seules les heures valides restent, à leur place", () => {
    expect(readStarts(["07:30", "x", 4, "24:00", "18:05"])).toEqual(["07:30", "", "", "", "18:05"]);
    expect(readStarts("nope")).toEqual([]);
    expect(readStarts(Array.from({ length: 50 }, () => "07:00"))).toHaveLength(30);
  });
});

