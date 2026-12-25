import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NIVO_MAX_AGE_SECONDS, nearestPosts, parseNivo, parseStudyPlots, type Post } from "@/features/meteo-avalanches/meteo/logique/nivo";
import { SNOW_FAR_KM } from "@/features/meteo-avalanches/meteo/logique/snow";

const file = readFileSync("tests/fixtures/network/mf-nivo-enregistre-2026-12-24.csv", "utf8");
const plots = JSON.parse(readFileSync("tests/fixtures/network/slf-releves-enregistre-2026-12-24.json", "utf8")) as { stations: unknown; measurements: unknown };
const posts = parseNivo(file)!;
const post = (name: string) => posts.find((p) => p.label === name)!;

const HEADER = file.split("\n")[0];
/** Une ligne fictive à la forme du fichier : seules les colonnes nommées sont remplies. */
function row(values: Record<string, string>) {
  return HEADER.split(";").map((column) => values[column] ?? "").join(";");
}
const base = { lat: "45.0", lon: "6.0", geo_id_wmo: "7000", Altitude: "2000", name: "Poste fictif", validity_time: "2026-12-23T07:00:00Z" };
const one = (values: Record<string, string>) => parseNivo(`${HEADER}\n${row({ ...base, ...values })}`)![0];

describe("parseNivo (postes enregistrés le 24/12/2026)", () => {
  it("garde le dernier relevé de chaque poste, converti en cm, °C et km/h", () => {
    expect(posts.map((p) => p.label).sort()).toEqual(["LA FLEGERE", "Le Corbier", "Meribel Mottaret", "Tignes", "Val d Isere Joseray"]);
    expect(post("Tignes")).toMatchObject({ code: "7904", elevation: 2080, lat: 45.468333, lng: 6.908333, measuredAt: Date.UTC(2026, 11, 23, 7, 5) / 1000, depth: 86, fresh: 0, air: -11.5, windKmh: 0, snowSurface: -9.8 });
    expect(post("Meribel Mottaret").drift).toBe(0);
  });
  it("laisse null une valeur vide, jamais zéro", () => {
    expect(one({})).toMatchObject({ depth: null, fresh: null, air: null, windKmh: null, windFrom: null, snowSurface: null, drift: null, avalanche: null });
  });
  it("écarte une hauteur négative et un code illisible", () => {
    expect(one({ ht_neige: "-0.01", ssfrai: "mq", chasse_neige: "/" })).toMatchObject({ depth: null, fresh: null, drift: null });
  });
  it("ne donne aucune direction à un vent nul", () => {
    expect(one({ ff: "0.0", dd: "0" })).toMatchObject({ windKmh: 0, windFrom: null });
    expect(one({ ff: "7.0", dd: "220" })).toMatchObject({ windKmh: 25.2, windFrom: 220 });
  });
  it("lit les avalanches observées quand les colonnes sont remplies", () => {
    expect(one({ aval_genre: "6", aval_depart: "5", aval_expo: "8" }).avalanche).toEqual({ kind: 6, altitude: 5, aspect: 8 });
    expect(one({ aval_genre: "0" }).avalanche).toEqual({ kind: 0, altitude: null, aspect: null });
    expect(one({ aval_genre: "/" }).avalanche).toBeNull();
  });
  it("ne lit jamais le degré estimé par l'observateur", () => {
    expect(file).toContain("aval_risque");
    expect(JSON.stringify(one({ aval_risque: "5" }))).not.toMatch(/risqu|risk|:5[,}]/i);
  });
  it("refuse un fichier sans les colonnes attendues", () => {
    expect(parseNivo("<html>en maintenance</html>")).toBeNull();
    expect(parseNivo("")).toBeNull();
  });
});

describe("parseStudyPlots (relevés à la main du SLF, enregistrés le 24/12/2026)", () => {
  it("rend la hauteur et la neige des 24 h mesurées, à leur heure", () => {
    const read = parseStudyPlots(plots.stations, plots.measurements)!;
    expect(read.find((p) => p.code === "5SE0")).toMatchObject({ label: "Sedrun", elevation: 1413, depth: 20, fresh: 1, measuredAt: Date.UTC(2026, 11, 24, 6) / 1000 });
  });
  it("garde le dernier relevé de chaque site et laisse null ce qui manque", () => {
    const rows = [
      { station_code: "5SE0", measure_date: "2026-12-23T06:00:00Z", HS: 30, HN_1D: 5 },
      { station_code: "5SE0", measure_date: "2026-12-24T06:00:00Z", HS: 28, HN_1D: null },
    ];
    expect(parseStudyPlots(plots.stations, rows)).toEqual([expect.objectContaining({ code: "5SE0", depth: 28, fresh: null })]);
    expect(parseStudyPlots({}, rows)).toBeNull();
    expect(parseStudyPlots(plots.stations, {})).toBeNull();
  });
});

describe("nearestPosts", () => {
  const now = Date.UTC(2026, 11, 24, 21);
  const tignes = { lat: 45.468, lng: 6.906 };
  it("classe par distance, trois au plus, avec l'âge du relevé", () => {
    const near = nearestPosts(posts, tignes, now, NIVO_MAX_AGE_SECONDS, 3);
    expect(near.map((n) => n.post.label)).toEqual(["Tignes", "Val d Isere Joseray", "Meribel Mottaret"]);
    expect(near[0].ageSeconds).toBe((now - Date.UTC(2026, 11, 23, 7, 5)) / 1000);
    expect(near[0].far).toBe(false);
    expect(near[2].km).toBeGreaterThan(SNOW_FAR_KM);
    expect(near[2].far).toBe(true);
  });
  it("écarte un relevé trop vieux et un point sans poste à 40 km (Corse)", () => {
    expect(nearestPosts(posts, tignes, now + 4 * 86_400_000, NIVO_MAX_AGE_SECONDS, 3)).toEqual([]);
    expect(nearestPosts(posts as Post[], { lat: 42.2, lng: 9.1 }, now, NIVO_MAX_AGE_SECONDS, 3)).toEqual([]);
  });
});
