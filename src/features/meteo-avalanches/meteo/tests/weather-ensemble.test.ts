import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fetchEnsemble } from "@/features/meteo-avalanches/meteo/donnees/weather";
import { ensembleMetaUrl, ensembleUrl, parseEnsemble } from "@/features/meteo-avalanches/meteo/logique/ensemble";

const base = "https://ensemble.exemple.test";
/** Données fictives — ne pas utiliser pour une sortie : réponse réelle réduite à 48 heures, gardée pour les tests. */
const recorded = JSON.parse(readFileSync("tests/fixtures/network/open-meteo-ensemble-enregistre-2026-12-27.json", "utf8"));
const T0 = Date.UTC(2026, 11, 26, 23, 0) / 1000;

/** Données fictives — ne pas utiliser pour une sortie. Deux jours, trois membres (le témoin et deux autres). */
function body(gustOverrides: Record<number, number | null> = {}) {
  const time = Array.from({ length: 48 }, (_, i) => T0 + i * 3600);
  const column = (value: number) => time.map(() => value);
  const gusts = time.map((_, i) => (i in gustOverrides ? gustOverrides[i] : 10));
  return {
    timezone: "Europe/Paris",
    hourly_units: {
      time: "unixtime", wind_gusts_10m: "km/h", wind_gusts_10m_member01: "km/h", wind_gusts_10m_member02: "km/h",
      precipitation: "mm", precipitation_member01: "mm", precipitation_member02: "mm",
    },
    hourly: {
      time, wind_gusts_10m: gusts, wind_gusts_10m_member01: column(20), wind_gusts_10m_member02: column(30),
      precipitation: column(0), precipitation_member01: column(0.1), precipitation_member02: column(0.5),
    },
  };
}

describe("la demande d'ensemble", () => {
  it("porte deux variables, ICON-EU, cinq jours, sur le point arrondi", () => {
    const url = new URL(ensembleUrl(base, { lat: 45.9200001, lng: 6.87 }));
    expect(url.origin + url.pathname).toBe(`${base}/v1/ensemble`);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      latitude: "45.9200", longitude: "6.8700", hourly: "wind_gusts_10m,precipitation", models: "icon_eu",
      forecast_days: "5", timeformat: "unixtime", timezone: "auto",
    });
  });

  it("lit l'heure du calcul sans coordonnée", () => {
    expect(ensembleMetaUrl(base)).toBe(`${base}/data/dwd_icon_eu_eps_native/static/meta.json`);
  });
});

describe("la réponse lue", () => {
  it("donne par jour la rafale la plus forte et le cumul de chaque membre, puis l'intervalle", () => {
    const ensemble = parseEnsemble(body({ 3: 90 }))!;
    expect(ensemble.members).toBe(3);
    expect(ensemble.days.map((day) => day.key)).toEqual(["2026-12-27", "2026-12-28"]);
    // Rafales du premier jour par membre : 90, 20, 30.
    expect(ensemble.days[0].gusts).toEqual({ min: 20, max: 90, trimmed: null });
    expect(ensemble.days[0].precipitation).toEqual({ min: 0, max: 12, trimmed: null });
  });

  /** Données fictives : 40 scénarios, 36 à 40 km/h et 4 à 110 km/h. */
  it("donne les deux extrêmes, puis les valeurs réelles restantes sans un dixième de chaque côté", () => {
    const time = Array.from({ length: 24 }, (_, i) => T0 + i * 3600);
    const columns = Array.from({ length: 40 }, (_, member) => [
      member ? `wind_gusts_10m_member${String(member).padStart(2, "0")}` : "wind_gusts_10m", time.map(() => (member < 36 ? 40 : 110)),
    ] as const);
    const ensemble = parseEnsemble({
      timezone: "Europe/Paris",
      hourly_units: Object.fromEntries(columns.map(([name]) => [name, "km/h"])),
      hourly: { time, ...Object.fromEntries(columns) },
    })!;
    expect(ensemble.days[0].gusts).toEqual({ min: 40, max: 110, trimmed: { cut: 4, low: 40, high: 40 } });
  });

  it("ne donne rien pour un jour où il manque une heure à un membre", () => {
    const ensemble = parseEnsemble(body({ 30: null }))!;
    expect(ensemble.days[0].gusts).not.toBeNull();
    expect(ensemble.days[1].gusts).toBeNull();
    expect(ensemble.days[1].precipitation).not.toBeNull();
  });

  it("ne donne rien pour une journée tronquée par la fin de la réponse", () => {
    const short = body();
    for (const [name, column] of Object.entries(short.hourly)) (short.hourly as Record<string, unknown[]>)[name] = column.slice(0, 30);
    const ensemble = parseEnsemble(short)!;
    expect(ensemble.days[0].gusts).not.toBeNull();
    expect(ensemble.days[1]).toMatchObject({ gusts: null, precipitation: null });
  });

  it("ne donne aucun intervalle pour une variable à laquelle il manque un scénario entier", () => {
    const partial = body();
    delete (partial.hourly as Record<string, unknown>).precipitation_member02;
    const ensemble = parseEnsemble(partial)!;
    expect(ensemble.members).toBe(3);
    for (const day of ensemble.days) {
      expect(day.precipitation).toBeNull();
      expect(day.gusts).not.toBeNull();
    }
  });

  it("lit la réponse réelle enregistrée : 40 membres, deux jours", () => {
    const ensemble = parseEnsemble(recorded)!;
    expect(ensemble.members).toBe(40);
    expect(ensemble.days).toHaveLength(2);
    for (const day of ensemble.days) {
      for (const range of [day.gusts!, day.precipitation!]) {
        expect(range.trimmed!.cut).toBe(4);
        expect(range.min).toBeLessThanOrEqual(range.trimmed!.low);
        expect(range.trimmed!.low).toBeLessThanOrEqual(range.trimmed!.high);
        expect(range.trimmed!.high).toBeLessThanOrEqual(range.max);
      }
    }
  });

  it("refuse une réponse en erreur, sans membres ou dans une autre unité", () => {
    const other = body();
    for (const column of Object.keys(other.hourly_units).filter((name) => name !== "time")) (other.hourly_units as Record<string, string>)[column] = "inch";
    const alone = { timezone: "GMT", hourly_units: { precipitation: "mm" }, hourly: { time: [T0], precipitation: [1] } };
    for (const bad of [null, { error: true }, other, alone]) expect(parseEnsemble(bad)).toBeNull();
  });
});

describe("fetchEnsemble", () => {
  const point = { lat: 45.92, lng: 6.87 };
  const provider = { enabled: true, url: base };
  const answer = (status: number, json: unknown) => async (url: string) =>
    url.endsWith("meta.json")
      ? new Response(JSON.stringify({ last_run_initialisation_time: 1, last_run_availability_time: 2 }))
      : new Response(JSON.stringify(json), { status });

  it("rend les jours et l'heure du calcul", async () => {
    const result = await fetchEnsemble(point, { provider, fetcher: answer(200, body()), now: () => 123 });
    expect(result).toMatchObject({ status: "ok", askedAt: 123, run: { initialised: 1, available: 2 } });
  });

  it("distingue service occupé, hors zone et panne", async () => {
    expect(await fetchEnsemble(point, { provider, fetcher: answer(429, {}) })).toEqual({ status: "busy" });
    expect(await fetchEnsemble(point, { provider, fetcher: answer(400, { reason: "No data is available for this location" }) })).toEqual({ status: "outside" });
    expect(await fetchEnsemble(point, { provider, fetcher: answer(503, {}) })).toEqual({ status: "failed" });
  });

  it("n'envoie rien quand le service est coupé", async () => {
    const fetcher = async () => {
      throw new Error("aucun appel attendu");
    };
    expect(await fetchEnsemble(point, { provider: { enabled: false, url: base }, fetcher })).toEqual({ status: "failed" });
  });
});
