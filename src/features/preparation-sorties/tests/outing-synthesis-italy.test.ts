import { describe, expect, it } from "vitest";
import type { Bulletin } from "@/features/meteo-avalanches/avalanches/logique/common";
import { askItalyAran, italyAranEntries, type ItalyAranSource } from "@/features/preparation-sorties/logique/sortie/synthesis-italy";

const now = Date.parse("2026-12-28T18:00:00+01:00");
const here = { lat: 46.3, lng: 10.3 };
const bulletin: Bulletin = {
  id: "fictif", publishedAt: now, validFrom: now - 1, validTo: now + 3_600_000, nextUpdate: null, regions: ["Zone fictive"],
  ratings: [{ level: 2, word: "limité", subdivision: "", period: "all_day", elevation: null }], problems: [], rings: [[[[10, 46], [11, 46], [11, 47], [10, 47], [10, 46]]]],
};
const elsewhere = { ...bulletin, rings: [[[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]] } as Bulletin;
const read = (bulletins: Bulletin[]) => ({ step: "idle" as const, shown: { status: "ok" as const, receivedAt: now, bulletins } });

function source(states: Record<string, ReturnType<typeof read> | { step: "failed"; shown: null }>, start: ItalyAranSource["start"]): ItalyAranSource {
  return Object.assign((region: string | null) => ({ ...(states[region ?? "aran"] ?? { step: "idle" as const, shown: null }), ask: async () => null }), { start, setStart: () => {} }) as ItalyAranSource;
}

describe("AINEVA et Val d'Aran dans la synthèse", () => {
  it("nomme le producteur et la licence, sans doublon quand plusieurs régions portent la même zone", () => {
    const found = italyAranEntries(source({ "IT-25": read([bulletin]), "IT-23": read([bulletin]) }, "IT-25"), here, now);
    expect(found.entries.map((entry) => entry.source)).toEqual(["AINEVA, ARPA Lombardia, CC BY 4.0"]);
    expect(found.withoutBulletin).toEqual([]);
  });

  it("« sans bulletin » ne vaut que pour la région du départ", () => {
    const states = { "IT-21": read([elsewhere]), "IT-23": read([elsewhere]), "IT-25": read([elsewhere]) };
    expect(italyAranEntries(source(states, "IT-25"), here, now).withoutBulletin).toEqual(["AINEVA, ARPA Lombardia"]);
    expect(italyAranEntries(source(states, null), here, now).withoutBulletin).toEqual([]);
  });

  it("dit injoignable une région en panne, et les contours qui ne chargent pas", () => {
    expect(italyAranEntries(source({ "IT-25": { step: "failed", shown: null } }, "IT-25"), here, now).unreachable).toEqual(["AINEVA, ARPA Lombardia"]);
    expect(italyAranEntries(source({}, "contours"), here, now).unreachable).toEqual(["AINEVA et Val d’Aran (contours des zones non chargés)"]);
  });

  it("note la région du départ, ou que les contours n'ont pas chargé", async () => {
    const notes: unknown[] = [];
    const italyAran = Object.assign(source({}, null), { setStart: (start: unknown) => void notes.push(start) });
    const enabled = { aineva: true, aran: true };
    await askItalyAran(here, italyAran, async () => ({ source: "aineva", area: "Lombardie", region: "IT-25" }), enabled);
    await askItalyAran(here, italyAran, async () => { throw new Error("hors ligne"); }, enabled);
    await askItalyAran(here, italyAran, async () => null, enabled);
    expect(notes).toEqual(["IT-25", "contours", null]);
  });
});
