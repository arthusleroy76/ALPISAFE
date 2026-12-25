import { describe, expect, it, vi } from "vitest";
import { COMPARE_MODELS } from "@/features/meteo-avalanches/meteo/logique/compare";
import { fetchComparison, fetchForecast, fetchLevels } from "@/features/meteo-avalanches/meteo/donnees/weather";
import { groundLevels } from "@/features/meteo-avalanches/meteo/logique/levels";

const provider = { enabled: true, url: "https://meteo.exemple.test" };
const point = { lat: 45, lng: 6.3 };
const T0 = Date.UTC(2026, 10, 30, 21, 0) / 1000;
const forecast = {
  latitude: 45, longitude: 6.3, elevation: 3000, timezone: "Europe/Paris",
  hourly_units: { temperature_2m: "°C" }, hourly: { time: [T0], temperature_2m: [-5] },
};
const comparison = {
  latitude: 45, longitude: 6.3, timezone: "Europe/Paris",
  hourly_units: { temperature_2m_dwd_icon_seamless: "°C" }, hourly: { time: [T0], temperature_2m_dwd_icon_seamless: [-5] },
};
const meta = { last_run_initialisation_time: T0, last_run_availability_time: T0 + 60 };

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const service = (status = 200, body: unknown = forecast, metaStatus = 200) =>
  vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) => (url.includes("/meta.json") ? json(metaStatus, meta) : json(status, body)));

describe("fetchForecast", () => {
  it("rend la prévision et l'heure des calculs de chaque modèle, sans témoin ni référent détaillé", async () => {
    const fetcher = service();
    const answer = await fetchForecast(point, { provider, fetcher, now: () => 123 });
    expect(answer).toMatchObject({ status: "ok", askedAt: 123, forecast: { elevation: 3000 } });
    const run = { initialised: T0, available: T0 + 60 };
    expect(answer.status === "ok" && answer.runs).toEqual({ dwd_icon_d2_ruc_native: run, dwd_icon_d2_native: run, dwd_icon_eu_native: run, dwd_icon_global_native: run });
    expect(fetcher).toHaveBeenCalledTimes(5);
    for (const [url, init] of fetcher.mock.calls) {
      expect(url.startsWith(provider.url)).toBe(true);
      expect(init).toMatchObject({ credentials: "omit", referrerPolicy: "origin" });
      if (url.includes("meta.json")) expect(url).not.toMatch(/latitude|45/);
    }
  });

  it("donne la prévision même si l'heure d'un calcul reste inconnue", async () => {
    const answer = await fetchForecast(point, { provider, fetcher: service(200, forecast, 503) });
    expect(answer.status === "ok" && answer.runs).toEqual({ dwd_icon_d2_ruc_native: null, dwd_icon_d2_native: null, dwd_icon_eu_native: null, dwd_icon_global_native: null });
  });

  it("distingue le quota atteint de la panne, et ne demande alors rien d'autre", async () => {
    const busy = service(429, {});
    expect(await fetchForecast(point, { provider, fetcher: busy })).toEqual({ status: "busy" });
    expect(busy).toHaveBeenCalledTimes(1);
    for (const fetcher of [service(503, {}), service(200, { error: true }), vi.fn(async () => Promise.reject(new TypeError("réseau")))]) {
      expect(await fetchForecast(point, { provider, fetcher })).toEqual({ status: "failed" });
    }
  });

  it("n'envoie rien quand le service est coupé", async () => {
    const fetcher = service();
    expect(await fetchForecast(point, { provider: { ...provider, enabled: false }, fetcher })).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("abandonne après le délai", async () => {
    const fetcher = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => init!.signal!.addEventListener("abort", () => reject(new Error("abandon")))));
    expect(await fetchForecast(point, { provider, fetcher, timeoutMs: 20 })).toEqual({ status: "failed" });
  });
});

describe("fetchComparison", () => {
  it("rend la comparaison et l'heure des calculs des quatre modèles, sans témoin ni référent détaillé", async () => {
    const fetcher = service(200, comparison);
    const answer = await fetchComparison(point, { provider, fetcher, now: () => 123 });
    expect(answer).toMatchObject({ status: "ok", askedAt: 123, comparison: { timezone: "Europe/Paris" } });
    const run = { initialised: T0, available: T0 + 60 };
    expect(answer.status === "ok" && answer.runs).toEqual(Object.fromEntries(COMPARE_MODELS.map((m) => [m.id, run])));
    expect(fetcher).toHaveBeenCalledTimes(5);
    for (const [url, init] of fetcher.mock.calls) {
      expect(url.startsWith(provider.url)).toBe(true);
      expect(init).toMatchObject({ credentials: "omit", referrerPolicy: "origin" });
      if (url.includes("meta.json")) expect(url).not.toMatch(/latitude|45/);
    }
  });

  it("distingue le quota atteint de la panne", async () => {
    expect(await fetchComparison(point, { provider, fetcher: service(429, {}) })).toEqual({ status: "busy" });
    expect(await fetchComparison(point, { provider, fetcher: service(503, {}) })).toEqual({ status: "failed" });
    expect(await fetchComparison(point, { provider, fetcher: service(200, { error: true }) })).toEqual({ status: "failed" });
  });

  it("n'envoie rien quand le service est coupé", async () => {
    const fetcher = service(200, comparison);
    expect(await fetchComparison(point, { provider: { ...provider, enabled: false }, fetcher })).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("fetchLevels", () => {
  const levels = groundLevels(point, 2000)!;
  const at = (elevation: number) => ({
    latitude: 45, longitude: 6.3, elevation, timezone: "Europe/Paris",
    hourly_units: { temperature_2m: "°C" }, hourly: { time: [T0], temperature_2m: [-elevation / 500] },
  });
  const several = [at(2000), at(2500), at(3000)];

  it("fait une seule demande groupée, sans heure de calcul ni témoin", async () => {
    const fetcher = service(200, several);
    const answer = await fetchLevels(levels, { provider, fetcher, now: () => 123 });
    expect(answer).toMatchObject({ status: "ok", askedAt: 123, forecast: { timezone: "Europe/Paris" } });
    expect(answer.status === "ok" && answer.forecast.levels.map((l) => l.hours[0].temperature)).toEqual([-4, -5, -6]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][1]).toMatchObject({ credentials: "omit", referrerPolicy: "origin" });
    expect(new URL(fetcher.mock.calls[0][0]).searchParams.get("elevation")).toBe("2000,2500,3000");
  });
  it("distingue le quota atteint de la panne", async () => {
    expect(await fetchLevels(levels, { provider, fetcher: service(429, {}) })).toEqual({ status: "busy" });
    expect(await fetchLevels(levels, { provider, fetcher: service(503, {}) })).toEqual({ status: "failed" });
    expect(await fetchLevels(levels, { provider, fetcher: service(200, [at(2000)]) })).toEqual({ status: "failed" });
  });
  it("n'envoie rien quand le service est coupé", async () => {
    const fetcher = service(200, several);
    expect(await fetchLevels(levels, { provider: { ...provider, enabled: false }, fetcher })).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("demande la comparaison à l'altitude d'un étage quand elle est donnée", async () => {
    const fetcher = service(200, comparison);
    await fetchComparison(point, { provider, fetcher, elevation: 3000 });
    expect(new URL(fetcher.mock.calls[0][0]).searchParams.get("elevation")).toBe("3000");
  });
});
