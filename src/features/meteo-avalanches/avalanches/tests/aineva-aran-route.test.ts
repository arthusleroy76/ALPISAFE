import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => {} }));
const fetcher = vi.fn(async () => new Response(JSON.stringify({ bulletins: [] })));
vi.stubGlobal("fetch", fetcher);
afterAll(() => vi.unstubAllGlobals());

const { GET: italie } = await import("@/app/api/avalanche/it/route");
const { GET: aran } = await import("@/app/api/avalanche/aran/route");
const ask = (query: string) => italie(new Request(`http://local/api/avalanche/it${query}`));
const agent = expect.objectContaining({ headers: { "user-agent": expect.stringMatching(/^AlpiSafe \(\+http/) } });

describe("relais AINEVA et Val d'Aran", () => {
  it("refuse une région hors liste, sans rien demander dehors", async () => {
    for (const query of ["", "?region=IT-32-BZ", "?region=../secret", "?region=toString"]) expect((await ask(query)).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("garde une réponse par région et n'envoie que le numéro de la région", async () => {
    expect((await ask("?region=IT-21&lat=45&lng=7")).status).toBe(200);
    await ask("?region=IT-21");
    await ask("?region=IT-25");
    expect(fetcher.mock.calls).toEqual([
      ["https://bollettini.aineva.it/albina_files/latest/IT-21_fr_CAAMLv6.json", agent],
      ["https://bollettini.aineva.it/albina_files/latest/IT-25_fr_CAAMLv6.json", agent],
    ]);
  });

  it("Val d'Aran : même garde", async () => {
    fetcher.mockClear();
    expect((await aran()).status).toBe(200);
    await aran();
    expect(fetcher.mock.calls).toEqual([["https://static.lauegi.report/albina_files/latest/ES-CT-L_fr_CAAMLv6.json", agent]]);
  });
});
