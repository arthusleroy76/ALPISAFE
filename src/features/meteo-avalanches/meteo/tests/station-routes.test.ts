import { beforeEach, describe, expect, it, vi } from "vitest";

/** Relais, sources et contexte de requête de Next simulés : seule la correspondance des codes HTTP est jouée. */
const state = vi.hoisted(() => ({ enabled: true, answer: { status: "ok" } as { status: string }, read: vi.fn() }));

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/shared/providers", () => {
  const source = { get enabled() { return state.enabled; } };
  return { providers: { tyrolStations: source, geosphere: source, bolzano: source, piemonte: source, trentino: source } };
});
vi.mock("@/features/meteo-avalanches/meteo/donnees/tyrol-server", () => ({ readTyrol: state.read }));
vi.mock("@/features/meteo-avalanches/meteo/donnees/geosphere-server", () => ({ readGeosphere: state.read }));
vi.mock("@/features/meteo-avalanches/meteo/donnees/bolzano-server", () => ({ readBolzano: state.read }));
vi.mock("@/features/meteo-avalanches/meteo/donnees/piemonte-server", () => ({ readPiemonte: state.read }));
vi.mock("@/features/meteo-avalanches/meteo/donnees/trentino-server", () => ({ readTrentino: state.read }));

const request = new Request("http://alpisafe.test/api/neige/it-tn?stations=T0360,T0103");
const routes = {
  at: () => import("@/app/api/neige/at/route").then((r) => r.GET()),
  "at-geosphere": () => import("@/app/api/neige/at-geosphere/route").then((r) => r.GET()),
  "it-bz": () => import("@/app/api/neige/it-bz/route").then((r) => r.GET()),
  "it-pie": () => import("@/app/api/neige/it-pie/route").then((r) => r.GET()),
  "it-tn": () => import("@/app/api/neige/it-tn/route").then((r) => r.GET(request)),
};

describe.each(Object.entries(routes))("/api/neige/%s", (_, call) => {
  beforeEach(() => {
    state.enabled = true;
    state.read.mockReset().mockImplementation(async () => state.answer);
  });

  it.each([["ok", 200], ["failed", 502]])("relais « %s » : %i, jamais mis en cache", async (status, code) => {
    state.answer = { status };
    const response = await call();
    expect([response.status, response.headers.get("cache-control")]).toEqual([code, "no-store"]);
    expect(await response.json()).toEqual({ status });
  });

  it("source sur « off » : 404, le relais n'est pas lu", async () => {
    state.enabled = false;
    const response = await call();
    expect([response.status, response.headers.get("cache-control")]).toEqual([404, "no-store"]);
    expect(state.read).not.toHaveBeenCalled();
  });
});

it("/api/neige/it-tn : codes transmis au relais, 400 quand il les refuse", async () => {
  state.enabled = true;
  state.read.mockReset().mockResolvedValue({ status: "refused" });
  const response = await routes["it-tn"]();
  expect([response.status, response.headers.get("cache-control")]).toEqual([400, "no-store"]);
  expect(state.read).toHaveBeenCalledWith(["T0360", "T0103"]);
});
