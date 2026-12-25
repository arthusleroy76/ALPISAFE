import { describe, expect, it, vi } from "vitest";
import { fetchRainviewer } from "@/features/meteo-avalanches/meteo/donnees/rainviewer";
import { RAINVIEWER_HOST } from "@/features/meteo-avalanches/meteo/logique/layers";

const provider = { enabled: true, url: "https://api.rainviewer.com/public/weather-maps.json" };

describe("fetchRainviewer", () => {
  it("lit le JSON sans cookie ni identifiant, avec une limite de temps", async () => {
    const body = { host: RAINVIEWER_HOST, radar: { past: [{ time: 100, path: "/v2/radar/100" }] } };
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.credentials).toBe("omit");
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      return new Response(JSON.stringify(body), { status: 200 });
    });
    const answer = await fetchRainviewer({ provider, fetcher });
    expect(answer).toEqual({ status: "ok", host: RAINVIEWER_HOST, frames: [{ time: 100, path: "/v2/radar/100" }] });
  });

  it("échoue sur une réponse en erreur, une réponse illisible, ou un service coupé", async () => {
    expect(await fetchRainviewer({ provider: { enabled: false, url: provider.url } })).toEqual({ status: "failed" });
    expect(await fetchRainviewer({ provider, fetcher: async () => new Response("", { status: 502 }) })).toEqual({ status: "failed" });
    expect(await fetchRainviewer({ provider, fetcher: async () => new Response("pas du json", { status: 200 }) })).toEqual({ status: "failed" });
    expect(await fetchRainviewer({ provider, fetcher: async () => { throw new Error("réseau coupé"); } })).toEqual({ status: "failed" });
  });
});
