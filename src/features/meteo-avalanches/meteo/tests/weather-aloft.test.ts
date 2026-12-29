import { describe, expect, it, vi } from "vitest";
import { ALOFT_MODELS, allUnderMesh, aloftUrls, aroundTop, highestElevation, parseAloft, windLevels } from "@/features/meteo-avalanches/meteo/logique/aloft";
import { fetchAloft } from "@/features/meteo-avalanches/meteo/donnees/weather";

const POINT = { lat: 45.92, lng: 6.87 };
const SKY = {
  cloud_cover_low: ["%", 20], cloud_cover_mid: ["%", 45], cloud_cover_high: ["%", 70], sunshine_duration: ["s", 1800], cape: ["J/kg", 0],
  precipitation_probability: ["%", 35], snowfall_height: ["m", 2350],
} as const;
/** Valeurs du Mont-Blanc relevées le 28/12/2026 (`models=dwd_icon_seamless`), réduites à deux heures. */
const WIND = {
  wind_speed_700hPa: ["km/h", 58], wind_direction_700hPa: ["°", 355], geopotential_height_700hPa: ["m", 3087],
  wind_speed_600hPa: ["km/h", 99.2], wind_direction_600hPa: ["°", 3], geopotential_height_600hPa: ["m", 4274],
  wind_speed_500hPa: ["km/h", 122.4], wind_direction_500hPa: ["°", 1], geopotential_height_500hPa: ["m", 5676],
} as const;

function body(variables: Record<string, readonly [string, number]> = SKY) {
  const hourly: Record<string, unknown> = { time: [1_800_000_000, 1_800_003_600] };
  const units: Record<string, string> = { time: "unixtime" };
  for (const [name, [unit, value]] of Object.entries(variables)) [hourly[name], units[name]] = [[value, value], unit];
  return { timezone: "Europe/Paris", elevation: 3900, hourly_units: units, hourly };
}

describe("les niveaux de pression autour du point haut", () => {
  it("demande trois niveaux, rien sous 1 500 m ni sans altitude", () => {
    expect(windLevels(1499)).toBeNull();
    expect(windLevels(null)).toBeNull();
    expect(windLevels(1500)).toEqual([850, 700, 600]);
    expect(windLevels(3600)).toEqual([850, 700, 600]);
    expect(windLevels(3601)).toEqual([700, 600, 500]);
  });

  const wind = (level: 850 | 700 | 600 | 500, height: number | null) => ({ level, speed: 1, direction: 0, height });
  const levels = (found: ReturnType<typeof aroundTop>) => found.map(({ level }) => level);

  it("garde, à l'heure lue, le niveau juste dessous et le niveau juste dessus", () => {
    const hour = [wind(850, 1500), wind(700, 3050), wind(600, 4280)];
    expect(levels(aroundTop(hour, 2500, 1000))).toEqual([850, 700]);
    expect(levels(aroundTop(hour, 3200, 1000))).toEqual([700, 600]);
    expect(levels(aroundTop(hour, 1500, 1000))).toEqual([850, 700]);
  });

  it("écarte un niveau sous le relief de la maille ou sans hauteur", () => {
    const hour = [wind(850, 1500), wind(700, 3050), wind(600, null)];
    expect(levels(aroundTop(hour, 2500, 1700))).toEqual([700]);
    expect(levels(aroundTop(hour, 3500, null))).toEqual([700]);
  });

  it("dit quand aucun niveau n'est montré parce que tous sont sous le relief", () => {
    const hour = [wind(850, 1500), wind(700, 3050)];
    expect(allUnderMesh(hour, 3500)).toBe(true);
    expect(allUnderMesh(hour, 2000)).toBe(false);
    expect(allUnderMesh(hour, null)).toBe(false);
    expect(allUnderMesh([wind(850, null)], 2000)).toBe(false);
    expect(allUnderMesh([], 2000)).toBe(false);
  });

  it("lit le point haut de la trace, ou rien sans altitude", () => {
    const track = (...eles: (number | null)[]) => [{ points: eles.map((ele) => ({ lat: 45, lon: 6, ele })) }] as never;
    expect(highestElevation(track(1200, 3800, 2000))).toBe(3800);
    expect(highestElevation(track(null))).toBeNull();
    expect(highestElevation(null)).toBeNull();
  });
});

describe("demandes en altitude libre", () => {
  it("sépare le ciel et le vent, au point arrondi, dix variables au plus chacune", () => {
    const urls = aloftUrls("https://api.example", { lat: 45.920_04, lng: 6.870_04 }, "dwd_icon_seamless", [700, 600, 500]).map((url) => new URL(url));
    expect(urls).toHaveLength(2);
    for (const url of urls) {
      expect(url.pathname).toBe("/v1/forecast");
      expect(Object.fromEntries(url.searchParams)).toMatchObject({
        latitude: "45.9200", longitude: "6.8700", models: "dwd_icon_seamless", timeformat: "unixtime", timezone: "auto", forecast_days: "7",
      });
      expect(url.searchParams.get("hourly")!.split(",").length).toBeLessThanOrEqual(10);
    }
    expect(urls[0].searchParams.get("hourly")).toBe("cloud_cover_low,cloud_cover_mid,cloud_cover_high,sunshine_duration,cape,precipitation_probability,snowfall_height");
    expect(urls[1].searchParams.get("hourly")).toBe(Object.keys(WIND).join(","));
    // L'altitude de la réponse est alors celle de la maille.
    expect(urls[1].searchParams.get("elevation")).toBe("nan");
    expect(urls[0].searchParams.has("elevation")).toBe(false);
  });

  it("ne demande aucun vent sans niveau à encadrer", () => {
    expect(aloftUrls("https://api.example", POINT, "dwd_icon_seamless", null)).toHaveLength(1);
  });

  it("ne demande à un modèle que ce qu'il donne", () => {
    const asked = (id: (typeof ALOFT_MODELS)[number]["id"]) =>
      aloftUrls("https://api.example", POINT, id, [850, 700, 600]).map((url) => new URL(url).searchParams.get("hourly")!);
    expect(asked("meteofrance_seamless")[0]).not.toMatch(/precipitation_probability|snowfall_height/);
    expect(asked("meteofrance_seamless")[1]).toContain("wind_speed_600hPa");
    expect(asked("meteoswiss_icon_seamless")).toHaveLength(1);
    expect(asked("meteoswiss_icon_seamless")[0]).not.toContain("hPa");
  });
});

describe("lecture de la réponse", () => {
  it("lit chaque valeur, la hauteur réelle de chaque niveau, et un zéro reste un zéro", () => {
    expect(parseAloft(body(), body(WIND), [700, 600, 500])).toEqual({
      timezone: "Europe/Paris",
      times: [1_800_000_000, 1_800_003_600],
      mesh: 3900,
      hours: Array(2).fill({
        cloudLow: 20, cloudMid: 45, cloudHigh: 70, sunshine: 1800, probability: 35, snowLine: 2350, cape: 0,
        winds: [{ level: 700, speed: 58, direction: 355, height: 3087 }, { level: 600, speed: 99.2, direction: 3, height: 4274 }, { level: 500, speed: 122.4, direction: 1, height: 5676 }],
      }),
    });
  });

  it("sans réponse de vent : aucun niveau, rien n'est inventé", () => {
    expect(parseAloft(body(), null, null)!.hours[0].winds).toEqual([]);
  });

  it("null, colonne absente, mauvaise longueur ou mauvaise unité : non fourni, jamais zéro", () => {
    const sky = body();
    sky.hourly.snowfall_height = [null, 2000];
    delete sky.hourly.cape;
    sky.hourly.sunshine_duration = [1800];
    const wind = body(WIND);
    wind.hourly_units.wind_speed_700hPa = "m/s";
    const hours = parseAloft(sky, wind, [700, 600, 500])!.hours;
    expect(hours[0]).toMatchObject({ snowLine: null, cape: null, sunshine: null, cloudLow: 20 });
    expect(hours[0].winds[0]).toMatchObject({ speed: null, height: 3087 });
    expect(hours[1].snowLine).toBe(2000);
  });

  it("refuse une réponse sans heures, sans fuseau lisible ou sans aucune valeur", () => {
    expect(parseAloft(null, null, null)).toBeNull();
    expect(parseAloft({ ...body(), timezone: "Nulle/Part" }, null, null)).toBeNull();
    expect(parseAloft({ ...body(), hourly: { time: [] } }, null, null)).toBeNull();
    expect(parseAloft({ ...body(), hourly: { time: [1_800_000_000] } }, null, null)).toBeNull();
  });
});

describe("fetchAloft", () => {
  const provider = { enabled: true, url: "https://api.example" } as never;
  const answer = (status: number, json?: unknown) =>
    vi.fn(async (url: string) => new Response(JSON.stringify(json ?? (url.includes("hPa") ? body(WIND) : body())), { status }));
  const ask = (model: (typeof ALOFT_MODELS)[number]["id"], fetcher: ReturnType<typeof answer>) =>
    fetchAloft(POINT, model, [700, 600, 500], { provider, fetcher, now: () => 42 });

  it("deux demandes quand le modèle donne le vent, sans témoin, avec l'heure de la demande", async () => {
    const fetcher = answer(200);
    expect(await ask("dwd_icon_seamless", fetcher)).toMatchObject({ status: "ok", askedAt: 42 });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[0]).toEqual([expect.any(String), expect.objectContaining({ credentials: "omit", referrerPolicy: "origin" })]);
  });

  it("une seule demande quand le modèle ne sert pas ces niveaux", async () => {
    const fetcher = answer(200);
    await ask("meteoswiss_icon_seamless", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("lieu hors du modèle : dit comme tel, pas comme une panne", async () => {
    expect(await ask("meteoswiss_icon_seamless", answer(400, { error: true, reason: "No data is available for this location" }))).toEqual({ status: "outside" });
    expect(await ask("meteoswiss_icon_seamless", answer(400, { error: true, reason: "Autre" }))).toEqual({ status: "failed" });
  });

  it("saturé, en panne, illisible ou coupé : un état, aucune valeur", async () => {
    expect(await ask("dwd_icon_seamless", answer(429))).toEqual({ status: "busy" });
    expect(await ask("dwd_icon_seamless", answer(500))).toEqual({ status: "failed" });
    expect(await ask("dwd_icon_seamless", answer(200, {}))).toEqual({ status: "failed" });
    const off = answer(200);
    expect(await fetchAloft(POINT, "dwd_icon_seamless", [700, 600, 500], { provider: { enabled: false, url: "" } as never, fetcher: off })).toEqual({ status: "failed" });
    expect(off).not.toHaveBeenCalled();
  });
});
