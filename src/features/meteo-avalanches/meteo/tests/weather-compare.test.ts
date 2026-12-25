import { describe, expect, it } from "vitest";
import { modelSpread } from "@/features/meteo-avalanches/meteo/logique/levels";
import { compareMetaUrl, compareUrl, COMPARE_MODELS, COMPARE_VALUES, parseComparison } from "@/features/meteo-avalanches/meteo/logique/compare";

const base = "https://meteo.exemple.test";
const T0 = Date.UTC(2026, 10, 30, 21, 0) / 1000;

const UNIT: Record<string, string> = { temperature_2m: "°C", wind_gusts_10m: "km/h", precipitation: "mm", snowfall: "cm" };
/** Une clé `<variable>_<modèle>` par colonne, comme la réponse réelle d'Open-Meteo. */
const units = () => Object.fromEntries(COMPARE_MODELS.flatMap((model) => COMPARE_VALUES.map((value) => [`${value.id}_${model.id}`, UNIT[value.id]])));

const defaultColumns = {
  temperature_2m_dwd_icon_seamless: [-5, -6, -7], wind_gusts_10m_dwd_icon_seamless: [30, 32, 35], precipitation_dwd_icon_seamless: [0, 0.4, 0], snowfall_dwd_icon_seamless: [0, 0.3, 0],
  temperature_2m_meteofrance_seamless: [-4, null, null], wind_gusts_10m_meteofrance_seamless: [28, null, null], precipitation_meteofrance_seamless: [0, null, null], snowfall_meteofrance_seamless: [0, null, null],
  temperature_2m_meteoswiss_icon_seamless: [-5, -6, -7], wind_gusts_10m_meteoswiss_icon_seamless: [29, 31, 33], precipitation_meteoswiss_icon_seamless: [0, 0.2, 0], snowfall_meteoswiss_icon_seamless: [0, 0.1, 0],
  temperature_2m_ecmwf_ifs: [-5, -6, -7], wind_gusts_10m_ecmwf_ifs: [40, 42, 44], precipitation_ecmwf_ifs: [0, 0.3, 0], snowfall_ecmwf_ifs: [0, 0.25, 0],
};

/** Réponse inventée, à la forme d'Open-Meteo : `over` remplace un champ du haut (dont `hourly_units`), `hourly` une colonne. */
const body = (over: Record<string, unknown> = {}, hourly: Record<string, unknown> = {}) => ({
  latitude: 45.00137, longitude: 6.2978, timezone: "Europe/Paris", hourly_units: units(),
  hourly: { time: [T0, T0 + 3600, T0 + 7200], ...defaultColumns, ...hourly },
  ...over,
});

describe("la demande de comparaison", () => {
  it("porte les quatre modèles et les quatre valeurs, sur le point arrondi", () => {
    const url = new URL(compareUrl(base, { lat: 45.0000123, lng: 6.2999987 }));
    expect(url.origin + url.pathname).toBe(`${base}/v1/forecast`);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      latitude: "45.0000", longitude: "6.3000", hourly: COMPARE_VALUES.map((v) => v.id).join(","),
      models: COMPARE_MODELS.map((m) => m.id).join(","), timeformat: "unixtime", timezone: "auto", forecast_days: "7",
    });
  });

  it("lit l'heure des calculs sans aucune coordonnée, par grille nommée", () => {
    expect(compareMetaUrl(base, "ecmwf_ifs")).toBe(`${base}/data/ecmwf_ifs/static/meta.json`);
  });
});

describe("la réponse lue", () => {
  it("garde chaque colonne par modèle, et la dernière heure avec une valeur", () => {
    const comparison = parseComparison(body())!;
    expect(comparison.timezone).toBe("Europe/Paris");
    expect(comparison.times).toEqual([T0, T0 + 3600, T0 + 7200]);
    expect(comparison.series.dwd_icon_seamless.temperature_2m).toEqual([-5, -6, -7]);
    expect(comparison.series.meteofrance_seamless.temperature_2m).toEqual([-4, null, null]);
    expect(comparison.lastTime).toEqual({
      dwd_icon_seamless: T0 + 7200, meteofrance_seamless: T0, meteoswiss_icon_seamless: T0 + 7200, ecmwf_ifs: T0 + 7200,
    });
  });

  it("vide une colonne absente, d'une autre longueur ou dans une autre unité (y compris `undefined`)", () => {
    const comparison = parseComparison(
      body(
        { hourly_units: { ...units(), snowfall_dwd_icon_seamless: "mp/h" } },
        { wind_gusts_10m_meteoswiss_icon_seamless: undefined, precipitation_ecmwf_ifs: [0, 0.3] },
      ),
    )!;
    expect(comparison.series.meteoswiss_icon_seamless.wind_gusts_10m).toBeUndefined();
    expect(comparison.series.ecmwf_ifs.precipitation).toBeUndefined();
    expect(comparison.series.dwd_icon_seamless.snowfall).toBeUndefined();
    expect(comparison.series.dwd_icon_seamless.temperature_2m).toEqual([-5, -6, -7]);
  });

  it("n'a aucune valeur pour un modèle resté muet partout", () => {
    const comparison = parseComparison(
      body({}, {
        temperature_2m_ecmwf_ifs: [null, null, null], wind_gusts_10m_ecmwf_ifs: [null, null, null],
        precipitation_ecmwf_ifs: [null, null, null], snowfall_ecmwf_ifs: [null, null, null],
      }),
    )!;
    expect(comparison.lastTime.ecmwf_ifs).toBeNull();
  });

  /** Réponse réelle aux Pyrénées (42,774 / −0,147, le 23/12/2026) : ni colonnes ni unités pour MétéoSuisse. */
  it("sans aucune colonne pour un modèle hors de sa zone, le dit muet et compare les autres", () => {
    const outside = body();
    for (const key of Object.keys(outside.hourly_units)) {
      if (!key.endsWith("_meteoswiss_icon_seamless")) continue;
      delete (outside.hourly_units as Record<string, string>)[key];
      delete (outside.hourly as Record<string, unknown>)[key];
    }
    const comparison = parseComparison(outside)!;
    expect(comparison.series.meteoswiss_icon_seamless).toEqual({});
    expect(comparison.lastTime.meteoswiss_icon_seamless).toBeNull();
    expect(comparison.lastTime.ecmwf_ifs).toBe(T0 + 7200);
    const gusts = modelSpread(comparison, comparison.times).find((spread) => spread.value === "wind_gusts_10m")!;
    expect(gusts).toMatchObject({ hoursCompared: 3, maxSpread: 12 });
  });

  it("refuse une réponse en erreur, sans heures ou sans fuseau lisible", () => {
    for (const bad of [null, "texte", { error: true }, body({}, { time: [] }), body({ timezone: "Nulle/Part" }), body({ hourly: undefined })])
      expect(parseComparison(bad)).toBeNull();
  });
});
