import { describe, expect, it } from "vitest";
import { startAgain } from "@/features/carnet/logique/repartir";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { sortie } from "./sorties";

const base = sortie("ancienne", { date: "2027-02-01", days: "2" });
const old: SavedOuting = {
  ...base,
  title: "Col fictif",
  status: "faite",
  done: { on: "2027-02-01", note: "Vent au col" },
  main: { fileName: "a.gpx", text: "<gpx/>", demo: false },
  variant: { fileName: "b.gpx", text: "<gpx/>" },
  timing: { ...base.timing, start: "06:30" },
  checkpoints: [{ id: "c1", index: 2, name: "Lac", origin: "ajout" }],
  planB: { checkpoint: "c1", limit: "11:00", note: "Redescendre" },
  rating: { activity: "randonnee", scale: "cas-rando", grade: "T3", source: "Topo", year: "2024" },
  details: { ...base.details, area: "Vanoise", participants: ["Sam"], checks: { Sam: { dva: "declare" } } },
  checklist: [{ label: "Frontale", done: true }],
  pack: [{ name: "Corde", weight: null, count: 1 }],
  huts: [{ id: 7, name: "Refuge fictif", kind: "refuge", altitude: null, places: null, state: null, link: null, keptOn: "2027-01-01" }],
  nights: ["c1"],
  dayStarts: ["06:30", "07:00"],
  prep: {
    ...base.prep!,
    step: "relire",
    visited: ["lieu", "meteo", "relire"],
    later: ["meteo"],
    weather: { read: { askedAt: 1, day: "2027-02-01", copy: null }, note: "Vent" },
    terrain: [{ id: "n", kind: "terrain", text: "Glace", observedOn: "", area: "", source: "", addedOn: "", signs: [] }],
    access: "Navette",
    night: { planned: true, hut: "Refuge fictif", booking: "confirmee", bookedFor: "2027-02-01", bookedHut: "Refuge fictif", hutId: "r0123456789ab" },
    triggers: "Si le vent forcit",
    basis: { meteo: { place: "x", placeName: "x", when: "2027-02-01" } },
    checked: { repli: 1 },
    checkedFor: { repli: "abc" },
  },
};

describe("repartir de cette sortie", () => {
  const again = startAgain(old, "neuve", new Date("2027-03-01T10:00:00Z"));

  it("garde ce qui vaut pour l'itinéraire", () => {
    for (const key of ["title", "main", "variant", "checkpoints", "timing", "planB", "rating", "huts", "nights", "dayStarts", "pack"] as const) {
      expect(again[key], key).toEqual(old[key]);
    }
    expect(again.details.area).toBe("Vanoise");
    expect(again.details.days).toBe("2");
    expect(again.prep).toMatchObject({ place: old.prep!.place, access: "Navette", triggers: "Si le vent forcit" });
    expect(again.checklist).toEqual([{ label: "Frontale", done: false }]);
  });

  it("vide ce qui ne valait que pour ce jour-là", () => {
    expect(again).toMatchObject({ id: "neuve", savedAt: "2027-03-01T10:00:00.000Z", status: "preparation", done: null });
    expect(again.details).toMatchObject({ date: "", participants: [], checks: {} });
    expect(again.prep).toMatchObject({
      period: null, step: "lieu", visited: [], later: [], weather: { read: null, note: "" }, terrain: [], bulletins: {}, basis: {}, checked: {}, checkedFor: {},
      night: { planned: true, hut: "Refuge fictif", booking: "a-faire", bookedFor: "", bookedHut: "", hutId: "r0123456789ab" },
    });
  });

  it("ne touche pas à l'ancienne et se relit telle quelle", () => {
    expect(old.details.date).toBe("2027-02-01");
    expect(old.checklist[0].done).toBe(true);
    expect(readSavedOuting(JSON.parse(JSON.stringify(again)))).toEqual(again);
  });
});
