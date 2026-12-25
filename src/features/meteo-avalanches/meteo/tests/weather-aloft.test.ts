import { describe, expect, it, vi } from "vitest";
import { ALOFT_MODELS, aloftUrl, parseAloft } from "@/features/meteo-avalanches/meteo/logique/aloft";
import { fetchAloft } from "@/features/meteo-avalanches/meteo/donnees/weather";

const POINT = { lat: 45.92, lng: 6.87 };
const UNITS = {
  cloud_cover_low: "%", cloud_cover_mid: "%", cloud_cover_high: "%", sunshine_duration: "s", precipitation_probability: "%",
  snowfall_height: "m", cape: "J/kg", wind_speed_700hPa: "km/h", wind_direction_700hPa: "°", geopotential_height_700hPa: "m",
};
const VALUES = {
  cloud_cover_low: 20, cloud_cover_mid: 45, cloud_cover_high: 70, sunshine_duration: 1800, precipitation_probability: 35,
  snowfall_height: 2350, cape: 0, wind_speed_700hPa: 38, wind_direction_700hPa: 315, geopotential_height_700hPa: 3087,
};

function body() {
  const hourly: Record<string, unknown> = { time: [1_800_000_000, 1_800_003_600] };
  for (const [name, value] of Object.entries(VALUES)) hourly[name] = [value, value];
  return { timezone: "Europe/Paris", hourly_units: { time: "unixtime", ...UNITS } as Record<string, string>, hourly };
}

describe("demande en altitude libre", () => {
  it("envoie exactement les dix variables, sur 7 jours, au point arrondi", () => {
    const url = new URL(aloftUrl("https://api.example", { lat: 45.920_04, lng: 6.870_04 }, "dwd_icon_seamless"));
    expect(url.pathname).toBe("/v1/forecast");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      latitude: "45.9200", longitude: "6.8700", models: "dwd_icon_seamless", timeformat: "unixtime", timezone: "auto", forecast_days: "7",
      hourly: "cloud_cover_low,cloud_cover_mid,cloud_cover_high,sunshine_duration,cape,precipitation_probability,snowfall_height,wind_speed_700hPa,wind_direction_700hPa,geopotential_height_700hPa",
    });
  });

  it("ne demande à un modèle que ce qu'il donne, un seul modèle à la fois et dix variables au plus", () => {
    const asked = (id: (typeof ALOFT_MODELS)[number]["id"]) => new URL(aloftUrl("https://api.example", POINT, id)).searchParams;
    for (const { id } of ALOFT_MODELS) {
      expect(asked(id).get("models")).toBe(id);
      expect(asked(id).get("hourly")!.split(",").length).toBeLessThanOrEqual(10);
    }
    expect(asked("meteofrance_seamless").get("hourly")).not.toMatch(/precipitation_probability|snowfall_height/);
    expect(asked("meteofrance_seamless").get("hourly")).toContain("wind_speed_700hPa");
    expect(asked("meteoswiss_icon_seamless").get("hourly")).not.toContain("700hPa");
    expect(asked("meteoswiss_icon_seamless").get("hourly")).toContain("snowfall_height");
  });
});

describe("lecture de la réponse", () => {
  it("lit chaque valeur, et un zéro reste un zéro", () => {
    expect(parseAloft(body())).toEqual({
      timezone: "Europe/Paris",
      times: [1_800_000_000, 1_800_003_600],
      hours: Array(2).fill({
        cloudLow: 20, cloudMid: 45, cloudHigh: 70, sunshine: 1800, probability: 35, snowLine: 2350, cape: 0, wind: 38, direction: 315, windHeight: 3087,
      }),
    });
  });

  it("null, colonne absente, mauvaise longueur ou mauvaise unité : non fourni, jamais zéro", () => {
    const raw = body();
    raw.hourly.snowfall_height = [null, 2000];
    delete raw.hourly.cape;
    raw.hourly.sunshine_duration = [1800];
    raw.hourly_units.wind_speed_700hPa = "m/s";
    const hours = parseAloft(raw)!.hours;
    expect(hours[0]).toMatchObject({ snowLine: null, cape: null, sunshine: null, wind: null, cloudLow: 20 });
    expect(hours[1].snowLine).toBe(2000);
  });

  it("refuse une réponse sans heures, sans fuseau lisible ou sans aucune valeur", () => {
    expect(parseAloft(null)).toBeNull();
    expect(parseAloft({ ...body(), timezone: "Nulle/Part" })).toBeNull();
    expect(parseAloft({ ...body(), hourly: { time: [] } })).toBeNull();
    expect(parseAloft({ ...body(), hourly: { time: [1_800_000_000] } })).toBeNull();
  });
});

describe("fetchAloft", () => {
  const provider = { enabled: true, url: "https://api.example" } as never;
  const answer = (status: number, json: unknown = body()) => vi.fn().mockResolvedValue(new Response(JSON.stringify(json), { status }));

  it("une seule demande, sans témoin, avec l'heure de la demande", async () => {
    const fetcher = answer(200);
    const result = await fetchAloft(POINT, "dwd_icon_seamless", { provider, fetcher, now: () => 42 });
    expect(result).toMatchObject({ status: "ok", askedAt: 42 });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][1]).toMatchObject({ credentials: "omit", referrerPolicy: "origin" });
  });

  it("lieu hors du modèle : dit comme tel, pas comme une panne", async () => {
    const outside = answer(400, { error: true, reason: "No data is available for this location" });
    expect(await fetchAloft(POINT, "meteoswiss_icon_seamless", { provider, fetcher: outside })).toEqual({ status: "outside" });
    expect(await fetchAloft(POINT, "meteoswiss_icon_seamless", { provider, fetcher: answer(400, { error: true, reason: "Autre" }) })).toEqual({ status: "failed" });
  });

  it("saturé, en panne, illisible ou coupé : un état, aucune valeur", async () => {
    expect(await fetchAloft(POINT, "dwd_icon_seamless", { provider, fetcher: answer(429) })).toEqual({ status: "busy" });
    expect(await fetchAloft(POINT, "dwd_icon_seamless", { provider, fetcher: answer(500) })).toEqual({ status: "failed" });
    expect(await fetchAloft(POINT, "dwd_icon_seamless", { provider, fetcher: answer(200, {}) })).toEqual({ status: "failed" });
    const off = answer(200);
    expect(await fetchAloft(POINT, "dwd_icon_seamless", { provider: { enabled: false, url: "" } as never, fetcher: off })).toEqual({ status: "failed" });
    expect(off).not.toHaveBeenCalled();
  });
});
