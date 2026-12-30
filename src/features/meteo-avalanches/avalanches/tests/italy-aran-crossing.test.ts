import { describe, expect, it } from "vitest";
import { loadItalyAranSources } from "@/features/meteo-avalanches/avalanches/donnees/italy-aran-crossing";
import type { ParsedGpx } from "@/shared/gpx/types";

/** Données fictives — ne pas utiliser pour une sortie. */
const gpx = (...points: Array<[number, number]>) => ({ segments: [{ points: points.map(([lat, lon]) => ({ lat, lon, ele: null })) }] }) as unknown as ParsedGpx;
const LOMBARDY = gpx([46.3, 10.3], [46.301, 10.3]);
const ARAN = gpx([42.7, 0.8], [42.701, 0.8]);
const SWISS = gpx([46.8, 8.2], [46.801, 8.2]);
const both = { aineva: true, aran: true };
const read = { status: "ok" as const, receivedAt: 1, bulletins: [] };

function asking(answer: typeof read | null = read) {
  const asked: Array<string | null> = [];
  return { asked, ask: async (region: string | null) => { asked.push(region); return answer; } };
}

describe("loadItalyAranSources", () => {
  it("demande la région AINEVA traversée et la nomme avec son producteur", async () => {
    const { asked, ask } = asking();
    const found = await loadItalyAranSources(LOMBARDY, ask, both);
    expect(asked).toEqual(["IT-25"]);
    expect(found.sources).toEqual([{ name: "AINEVA (ARPA Lombardia, CC BY 4.0)", bulletins: [] }]);
    expect(found.read).toEqual(["AINEVA (ARPA Lombardia, CC BY 4.0)"]);
    expect(found.silent).toEqual([]);
  });

  it("demande le Val d’Aran", async () => {
    const { asked, ask } = asking();
    const found = await loadItalyAranSources(ARAN, ask, both);
    expect(asked).toEqual([null]);
    expect(found.read).toEqual(["Val d’Aran (Lauegi, Conselh Generau d’Aran, CC BY 4.0)"]);
  });

  it("nomme à part une source sans réponse", async () => {
    const found = await loadItalyAranSources(LOMBARDY, asking(null).ask, both);
    expect(found).toEqual({ sources: [], read: [], silent: ["AINEVA (ARPA Lombardia, CC BY 4.0)"] });
  });

  it("ne demande rien hors de leurs zones ou pour une source coupée", async () => {
    const { asked, ask } = asking();
    await loadItalyAranSources(SWISS, ask, both);
    await loadItalyAranSources(LOMBARDY, ask, { aineva: false, aran: true });
    await loadItalyAranSources(ARAN, ask, { aineva: true, aran: false });
    expect(asked).toEqual([]);
  });
});
