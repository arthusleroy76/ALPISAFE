import { describe, expect, it } from "vitest";
import {
  compass, forecastUrl, formatAmount, formatHour, formatWhole, formatMoment, groupByDay, isStale, metaUrl, MODELS, parseForecast, parseRun, roundPoint, upcoming, WEATHER_VARIABLES, weatherLabel,
} from "@/features/meteo-avalanches/meteo/logique/forecast";

const base = "https://meteo.exemple.test";
const T0 = Date.UTC(2026, 10, 30, 21, 0) / 1000; // 22 h à Paris

const units = {
  time: "unixtime", temperature_2m: "°C", wind_speed_10m: "km/h", wind_gusts_10m: "km/h", wind_direction_10m: "°",
  precipitation: "mm", snowfall: "cm", cloud_cover: "%", freezing_level_height: "m", weather_code: "wmo code",
};
/** Réponse inventée, à la forme observée chez Open-Meteo le 30/11/2026. */
const body = (over: Record<string, unknown> = {}, hourly: Record<string, unknown> = {}) => ({
  latitude: 45.00137, longitude: 6.2978, elevation: 3135, timezone: "Europe/Paris", hourly_units: units,
  hourly: {
    time: [T0, T0 + 3600, T0 + 7200],
    temperature_2m: [-5.4, -6, null], wind_speed_10m: [15, 18, null], wind_gusts_10m: [32, "fort", null], wind_direction_10m: [315, 320, null],
    precipitation: [0, 0.4, null], snowfall: [0, 0.28, null], cloud_cover: [40, 100, null], freezing_level_height: [2730, null, null], weather_code: [2, 73, null],
    ...hourly,
  },
  ...over,
});

describe("la demande envoyée", () => {
  it("ne porte que le point, arrondi, et ce qui est affiché", () => {
    const url = new URL(forecastUrl(base, { lat: 45.0000123, lng: 6.2999987 }));
    expect(url.origin + url.pathname).toBe(`${base}/v1/forecast`);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      latitude: "45.0000", longitude: "6.3000", hourly: WEATHER_VARIABLES.join(","), models: "dwd_icon_seamless",
      timeformat: "unixtime", timezone: "auto", forecast_days: "7",
    });
  });

  it("tient dans un seul appel du quota : dix variables au plus, deux semaines au plus", () => {
    expect(WEATHER_VARIABLES.length).toBeLessThanOrEqual(10);
    expect(WEATHER_VARIABLES).toEqual(expect.arrayContaining(["temperature_2m", "wind_speed_10m", "wind_gusts_10m", "precipitation", "snowfall"]));
  });

  it("annonce exactement les coordonnées qui partent", () => {
    expect(roundPoint({ lat: -0.000012, lng: 6.12345678 })).toEqual({ lat: "0.0000", lng: "6.1235" });
  });

  it("demande l'heure des calculs sans aucune coordonnée", () => {
    // Grilles natives depuis le 30/11/2026 : les fiches des anciennes grilles ne sont plus mises à jour.
    expect(MODELS.map((m) => m.id)).toEqual(["dwd_icon_d2_ruc_native", "dwd_icon_d2_native", "dwd_icon_eu_native", "dwd_icon_global_native"]);
    expect(metaUrl(base, "dwd_icon_d2_native")).toBe(`${base}/data/dwd_icon_d2_native/static/meta.json`);
  });
});

describe("la réponse lue", () => {
  it("garde chaque valeur telle quelle et laisse vide ce qui manque", () => {
    const forecast = parseForecast(body())!;
    expect(forecast.elevation).toBe(3135);
    expect(forecast.timezone).toBe("Europe/Paris");
    expect(forecast.cell).toEqual({ lat: 45.00137, lng: 6.2978 });
    expect(forecast.hours[0]).toEqual({ time: T0, temperature: -5.4, wind: 15, gusts: 32, direction: 315, precipitation: 0, snowfall: 0, cloud: 40, freezing: 2730, code: 2 });
    expect(forecast.hours[1]).toMatchObject({ gusts: null, freezing: null, precipitation: 0.4 });
  });

  it("retire la fin de période pour laquelle le modèle ne donne plus rien", () => {
    expect(parseForecast(body())!.hours).toHaveLength(2);
  });

  it("n'affiche pas une variable absente, décalée ou donnée dans une autre unité", () => {
    const forecast = parseForecast(
      body({ hourly_units: { ...units, wind_speed_10m: "mp/h" } }, { snowfall: undefined, cloud_cover: [1] }),
    )!;
    expect(forecast.hours.map((h) => [h.wind, h.snowfall, h.cloud])).toEqual([[null, null, null], [null, null, null]]);
    expect(forecast.hours[0].temperature).toBe(-5.4);
  });

  it("refuse une réponse en erreur, sans heures, sans fuseau lisible ou sans aucune valeur", () => {
    for (const bad of [
      null, "texte", { error: true, reason: "Latitude must be in range" }, body({ hourly: undefined }), body({}, { time: [] }), body({}, { time: ["hier"] }),
      body({ timezone: "Nulle/Part" }), body({ timezone: undefined }),
      body({}, Object.fromEntries(WEATHER_VARIABLES.map((name) => [name, [null, null, null]]))),
    ]) expect(parseForecast(bad)).toBeNull();
  });

  it("lit l'heure du dernier calcul, ou la dit inconnue", () => {
    expect(parseRun({ last_run_initialisation_time: T0, last_run_availability_time: T0 + 5000, autre: 1 })).toEqual({ initialised: T0, available: T0 + 5000 });
    for (const bad of [null, {}, { last_run_initialisation_time: "hier", last_run_availability_time: T0 }]) expect(parseRun(bad)).toBeNull();
  });
});

describe("l'affichage", () => {
  const hours = parseForecast(body())!.hours;

  it("part de l'heure en cours", () => {
    expect(upcoming(hours, T0 * 1000 + 59 * 60_000)).toHaveLength(2);
    expect(upcoming(hours, (T0 + 3600) * 1000)).toHaveLength(1);
    expect(upcoming(hours, (T0 + 86_400) * 1000)).toEqual([]);
  });

  it("range les heures par jour, à l'heure du point et non à celle de l'appareil", () => {
    const days = groupByDay(hours, "Europe/Paris");
    expect(days.map((d) => [d.key, d.label, d.hours.length])).toEqual([["2026-11-30", "lundi 30 novembre", 2]]);
    expect(groupByDay(hours, "Europe/Helsinki").map((d) => d.key)).toEqual(["2026-11-30", "2026-12-01"]);
  });

  it("écrit « 1er » pour le premier jour du mois", () => {
    expect(groupByDay([{ ...hours[0], time: T0 + 86_400 }, { ...hours[0], time: T0 + 11 * 86_400 }], "Europe/Paris").map((d) => d.label)).toEqual(["mardi 1er décembre", "vendredi 11 décembre"]);
  });

  it("écrit les heures et les moments en français", () => {
    expect(formatHour(T0, "Europe/Paris")).toBe("22 h");
    expect(formatMoment(T0 + 26 * 60, "Europe/Paris")).toBe("30/11 à 22 h 26");
    expect(formatMoment(T0 + 2 * 3600, "Europe/Paris")).toBe("01/12 à 00 h 00");
  });

  it("arrondit sans inventer : un vide, une trace et un zéro ne se confondent pas", () => {
    expect([-5.4, -0.4, 0, 15.5, 3135, null].map((v) => formatWhole(v))).toEqual(["−5", "0", "0", "16", "3\u202f135", "n. f."]);
    expect([0, 0.02, 0.28, 12, null].map((v) => formatAmount(v, "mm"))).toEqual(["0 mm", "< 0,1 mm", "0,3 mm", "12,0 mm", "n. f."]);
    expect(formatAmount(0.28, "cm")).toBe("0,3 cm");
  });

  it("dit d'où vient le vent", () => {
    expect([0, 11, 12, 225, 315, 349, 360].map((d) => compass(d))).toEqual(["N", "N", "NNE", "SO", "NO", "N", "N"]);
    expect(compass(null)).toBeNull();
  });

  it("nomme le temps prévu sans rien promettre", () => {
    expect(weatherLabel(0)).toBe("Ciel clair");
    expect(weatherLabel(73)).toBe("Neige modérée");
    expect(weatherLabel(95)).toBe("Orage");
    expect(weatherLabel(42)).toBe("Code 42 non décrit");
    expect(weatherLabel(null)).toBeNull();
    for (let code = 0; code < 100; code += 1) expect(weatherLabel(code)).not.toMatch(/beau|idéal|\bsûr/i);
  });

  it("signale une prévision demandée il y a plus de trois heures", () => {
    const asked = T0 * 1000;
    expect(isStale(asked, asked + 3 * 3_600_000)).toBe(false);
    expect(isStale(asked, asked + 3 * 3_600_000 + 1)).toBe(true);
  });
});
