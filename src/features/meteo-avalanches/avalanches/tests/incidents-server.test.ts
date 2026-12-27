/** Données fictives — ne pas utiliser pour une sortie. */
import { afterAll, describe, expect, it, vi } from "vitest";
import { createIncidentSource } from "@/features/meteo-avalanches/avalanches/donnees/incidents-server";
import file from "./fixtures/incidents-fictif.json";

vi.mock("next/server", () => ({ connection: async () => {} }));

/** Champs de personnes tels que l'interface les publie, remplis de mots repérables. */
const withPeople = file.events.map((event) => ({
  ...event,
  publicData: {
    ...event.publicData, victimInformation: "SENTINELLE-victime", personInvolvement: "SENTINELLE-personne", groupInformation: "SENTINELLE-groupe",
    involvementsFatalitiesBurials: { fatalities: 1, note: "SENTINELLE-bilan" }, incidentDescription: { de: "SENTINELLE-récit" },
    attachments: [{ credit: "SENTINELLE-auteur" }],
  },
}));
const NOW = Date.parse("2026-12-27T10:00:00Z");
const answer = () => new Response(JSON.stringify(withPeople));
const fetcher = vi.fn(async () => answer());
vi.stubGlobal("fetch", fetcher);
afterAll(() => vi.unstubAllGlobals());
const source = (over: Partial<Parameters<typeof createIncidentSource>[0]> = {}) => createIncidentSource({ url: "https://exemple.test/incidents", fetcher, now: () => NOW, ...over });

describe("relais des avalanches signalées", () => {
  it("demande la saison en cours d'une région, avec un User-Agent propre", async () => {
    await source()("IT-32-BZ");
    expect(fetcher).toHaveBeenLastCalledWith("https://exemple.test/incidents?region=IT-32-BZ&seasonYear=2026",
      expect.objectContaining({ headers: { "user-agent": expect.stringMatching(/^AlpiSafe \(\+http/) } }));
  });

  it("ne renvoie jamais un champ sur les personnes, ni degré, ni récit, ni photo", async () => {
    const text = JSON.stringify(await source()("AT-07"));
    expect(text).toContain("Pointe Fictive");
    expect(text).toContain('"remote":true,"status":"InReview"');
    expect(text).not.toMatch(/SENTINELLE|victim|person|group|fatalit|danger|considerable|attachment/i);
  });

  it("garde 30 minutes par région, un échec une minute, sans resservir l'ancien", async () => {
    let now = NOW;
    let down = false;
    const calls = vi.fn(async () => (down ? new Response("", { status: 500 }) : answer()));
    const read = source({ fetcher: calls, now: () => now });
    await read("AT-07");
    await read("AT-07");
    await read("AT-02");
    expect(calls).toHaveBeenCalledTimes(2);
    now += 29 * 60_000;
    await read("AT-07");
    expect(calls).toHaveBeenCalledTimes(2);
    now += 2 * 60_000;
    down = true;
    expect(await read("AT-07")).toEqual({ status: "failed" });
    down = false;
    expect(await read("AT-07")).toEqual({ status: "failed" });
    now += 61_000;
    expect((await read("AT-07")).status).toBe("ok");
    expect(calls).toHaveBeenCalledTimes(4);
  });

  it("coupé par « off » : rien ne part", async () => {
    fetcher.mockClear();
    expect(await source({ url: "off" })("AT-07")).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("route : liste blanche des quatre régions, 400 sinon", async () => {
    const { GET } = await import("@/app/api/avalanche/observations/route");
    const ask = (query: string) => GET(new Request(`http://local/api/avalanche/observations${query}`));
    fetcher.mockClear();
    for (const query of ["", "?region=AT-05", "?region=toString", "?region=AT-07-23"]) expect((await ask(query)).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
    expect((await ask("?region=AT-02&lat=46.7&lng=13.9")).status).toBe(200);
    expect(String(fetcher.mock.calls.at(-1))).not.toContain("46.7");
  });
});
