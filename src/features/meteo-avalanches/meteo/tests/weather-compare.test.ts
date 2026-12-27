import { describe, expect, it } from "vitest";
import { cumulSpread, hourlySpread, modelSpread } from "@/features/meteo-avalanches/meteo/logique/levels";
import { cellState, compareMetaUrl, compareUrl, COMPARE_MODELS, COMPARE_VALUES, FINE_MODELS, parseComparison } from "@/features/meteo-avalanches/meteo/logique/compare";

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

/** Réponses réelles du 27/12/2026 : hors zone, un modèle disparaît ; s'il n'en reste qu'un, ses clés n'ont plus de suffixe. */
const fineBody = (models: string[], hourly: Record<string, unknown> = {}) => ({
  timezone: "Europe/Paris",
  hourly_units: Object.fromEntries(models.flatMap((model) => COMPARE_VALUES.map((value) => [`${value.id}_${model}`, UNIT[value.id]]))),
  hourly: {
    time: [T0, T0 + 3600, T0 + 7200],
    ...Object.fromEntries(models.flatMap((model) => COMPARE_VALUES.map((value) => [`${value.id}_${model}`, [1, 2, 3]]))),
    ...hourly,
  },
});

describe("les modèles à maille fine", () => {
  it("sont cinq, sur cinq jours, avec ECMWF en plus pour que la réponse garde un nom par colonne", () => {
    const url = new URL(compareUrl(base, { lat: 45.92, lng: 6.87 }, undefined, "fine"));
    expect(url.searchParams.get("models")).toBe("meteofrance_arome_france_hd,meteoswiss_icon_ch1,meteoswiss_icon_ch2,icon_d2,italia_meteo_arpae_icon_2i,ecmwf_ifs");
    expect(url.searchParams.get("forecast_days")).toBe("5");
    expect(FINE_MODELS.map((model) => model.metaId)).toEqual([
      "meteofrance_arome_france_hd", "meteoswiss_icon_ch1", "meteoswiss_icon_ch2", "dwd_icon_d2_native", "italia_meteo_arpae_icon_2i",
    ]);
  });

  it("disent hors portée, non fourni et hors zone, jamais zéro", () => {
    const comparison = parseComparison(
      fineBody(["meteofrance_arome_france_hd", "ecmwf_ifs"], {
        temperature_2m_meteofrance_arome_france_hd: [4, 5, null], wind_gusts_10m_meteofrance_arome_france_hd: [4, 5, null],
        precipitation_meteofrance_arome_france_hd: [0, 0, null], snowfall_meteofrance_arome_france_hd: [null, null, null],
      }),
      FINE_MODELS,
    )!;
    const arome = "meteofrance_arome_france_hd";
    expect(cellState(comparison, arome, "temperature_2m", T0)).toEqual({ state: "value", value: 4 });
    expect(cellState(comparison, arome, "temperature_2m", T0 + 7200)).toEqual({ state: "beyond" });
    expect(cellState(comparison, arome, "temperature_2m", T0 + 100 * 3600)).toEqual({ state: "beyond" });
    expect(cellState(comparison, arome, "snowfall", T0)).toEqual({ state: "not-provided" });
    expect(cellState(comparison, "icon_d2", "temperature_2m", T0)).toEqual({ state: "uncovered" });
  });

  it("toutes hors zone quand seul ECMWF répond, sans suffixe", () => {
    const comparison = parseComparison(
      { timezone: "GMT", hourly_units: { temperature_2m: "°C" }, hourly: { time: [T0], temperature_2m: [3] } },
      FINE_MODELS,
    )!;
    for (const model of FINE_MODELS) expect(comparison.lastTime[model.id]).toBeNull();
  });
});

const gustsOnly = (columns: Partial<Record<string, (number | null)[]>>, value: "wind_gusts_10m" | "precipitation" | "snowfall" = "wind_gusts_10m") => {
  const hours = Math.max(...Object.values(columns).map((column) => column!.length));
  const times = Array.from({ length: hours }, (_, i) => T0 + i * 3600);
  const entries = Object.entries(columns);
  return parseComparison(
    {
      timezone: "Europe/Paris",
      hourly_units: Object.fromEntries(entries.map(([model]) => [`${value}_${model}`, UNIT[value]])),
      hourly: { time: times, ...Object.fromEntries(entries.map(([model, column]) => [`${value}_${model}`, column])) },
    },
    FINE_MODELS,
  )!;
};
const fineIds = FINE_MODELS.map((model) => model.id);
const [AROME, CH1, CH2] = fineIds;
const day = (value: number | null, hours = 24) => Array.from({ length: hours }, () => value);

describe("l'écart d'une heure à l'autre", () => {
  const comparison = parseComparison(body())!;
  const ids = COMPARE_MODELS.map((model) => model.id);

  it("donne le plus petit et le plus grand à l'heure où ils s'éloignent le plus, et combien de modèles y ont une valeur", () => {
    expect(hourlySpread(comparison, ids, "wind_gusts_10m", comparison.times)).toEqual({
      compared: 3, fewest: 3, most: 4, widest: { low: 28, high: 40, time: T0, count: 4, diverge: false },
    });
  });

  it("dit la divergence au-dessus du seuil seulement", () => {
    const wide = parseComparison(body({}, { wind_gusts_10m_ecmwf_ifs: [40, 85, 44] }))!;
    expect(hourlySpread(wide, ids, "wind_gusts_10m", wide.times).widest).toEqual({ low: 31, high: 85, time: T0 + 3600, count: 3, diverge: true });
  });

  it("compte deux modèles sur cinq quand les trois autres se taisent", () => {
    const two = gustsOnly({ [AROME]: day(30), [CH2]: day(40) });
    expect(hourlySpread(two, fineIds, "wind_gusts_10m", two.times)).toMatchObject({ compared: 24, fewest: 2, most: 2, widest: { count: 2 } });
  });

  it("compte les seules heures où deux modèles au moins parlent", () => {
    const partial = gustsOnly({ [AROME]: day(30), [CH1]: [40, 70, ...day(null, 22)] });
    expect(hourlySpread(partial, fineIds, "wind_gusts_10m", partial.times)).toMatchObject({
      compared: 2, widest: { low: 30, high: 70, time: T0 + 3600, diverge: true },
    });
  });

  it("n'a pas d'écart avec une seule valeur", () => {
    expect(hourlySpread(comparison, ["ecmwf_ifs"], "wind_gusts_10m", comparison.times)).toEqual({ compared: 0, fewest: 0, most: 0, widest: null });
  });
});

describe("l'écart sur le cumul", () => {
  it("voit un cumul qui diverge alors que chaque heure reste sous l'ancien seuil", () => {
    const snow = gustsOnly({ [AROME]: day(0.9), [CH1]: day(0) }, "snowfall");
    expect(cumulSpread(snow, fineIds, "snowfall", snow.times)).toEqual({ hours: 24, models: 2, low: 0, high: 21.6 });
  });

  it("ne garde que les modèles qui couvrent toutes les heures quand ils sont au moins deux", () => {
    const rain = gustsOnly({ [AROME]: day(1), [CH1]: day(0.5), [CH2]: [9, 9, ...day(null, 22)] }, "precipitation");
    expect(cumulSpread(rain, fineIds, "precipitation", rain.times)).toEqual({ hours: 24, models: 2, low: 12, high: 24 });
  });

  it("sinon cumule les seules heures communes, sans combler les autres", () => {
    const rain = gustsOnly({ [AROME]: [1, 1, 1, null, ...day(null, 20)], [CH1]: [null, 2, 2, 2, ...day(null, 20)] }, "precipitation");
    expect(cumulSpread(rain, fineIds, "precipitation", rain.times)).toEqual({ hours: 2, models: 2, low: 2, high: 4 });
  });

  it("ne dit rien avec un seul modèle ou sans heure commune", () => {
    const alone = gustsOnly({ [AROME]: day(1) }, "precipitation");
    const apart = gustsOnly({ [AROME]: [1, null], [CH1]: [null, 1] }, "precipitation");
    for (const comparison of [alone, apart]) expect(cumulSpread(comparison, fineIds, "precipitation", comparison.times)).toBeNull();
  });
});
