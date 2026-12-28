import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { countriesNear } from "@/features/debits-et-glace/logique/countries";
import { describeReading } from "@/features/debits-et-glace/logique/hydro";
import { parseBmluk, parseBolzanoWater, parseLindas, stationsAround } from "@/features/debits-et-glace/logique/hydro-abroad";

const read = (name: string) => JSON.parse(readFileSync(`tests/fixtures/network/${name}`, "utf8")) as unknown;
const at = (iso: string) => Date.parse(iso) / 1000;
const NOW = at("2026-12-28T02:15:00+01:00");

describe("pays proches d'un point : seuls eux sont interrogés", () => {
  it.each([
    ["Grenoble", 45.19, 5.72, ["fr"]],
    ["Ajaccio", 41.93, 8.74, ["fr"]],
    ["Pyrénées, Gavarnie", 42.73, -0.01, ["fr"]],
    ["Chamonix", 45.92, 6.87, ["fr", "ch"]],
    ["Zermatt", 46.02, 7.75, ["ch"]],
    ["Pontresina", 46.49, 9.9, ["ch"]],
    ["Sölden", 46.97, 11.01, ["at", "it-bz"]],
    ["Innsbruck", 47.27, 11.39, ["at"]],
    ["Salzbourg", 47.8, 13.04, ["at"]],
    ["Bolzano", 46.5, 11.35, ["it-bz"]],
    ["Brennero", 47.0, 11.5, ["at", "it-bz"]],
    ["Martina (Basse-Engadine)", 46.88, 10.47, ["ch", "at", "it-bz"]],
    ["Turin", 45.07, 7.69, []],
    ["Barcelone", 41.39, 2.17, []],
  ])("%s", (_name, lat, lng, expected) => {
    expect(countriesNear({ lat, lng })).toEqual(expected);
  });
});

describe("OFEV sur LINDAS", () => {
  const stations = parseLindas(read("ofev-lindas-rivieres-reduit-2026-12-28.json"))!;

  it("lit nom, cours d'eau, position, débit en m³/s rendu en l/s, sans hauteur ni niveau de danger", () => {
    expect(stations.find((s) => s.code === "2109")).toEqual({
      code: "2109", label: "Gsteig", river: "Lütschine", lat: 46.66420605490735, lng: 7.871526412008137, height: null,
      flow: { value: 4085, measuredAt: at("2026-12-28T02:00:00+01:00"), method: null },
      url: "https://www.hydrodaten.admin.ch/fr/seen-und-fluesse/stationen-und-daten/2109",
    });
  });
  it("écarte la station arrêtée : Blatten garde une mesure de mai 2025", () => {
    expect(stations.some((s) => s.code === "2269")).toBe(true);
    expect(stationsAround({ lat: 46.42, lng: 7.82 }, stations, NOW).map((s) => s.code)).not.toContain("2269");
  });
  it("rend les stations à 15 km au plus, les plus proches d'abord", () => {
    const near = stationsAround({ lat: 46.68, lng: 7.87 }, stations, NOW);
    expect(near.map((s) => s.code)).toEqual(["2109"]);
    expect(near[0].distanceKm).toBeLessThan(3);
  });
  it("une réponse mal formée donne null ; une station en double n'apparaît qu'une fois", () => {
    expect(parseLindas({ results: {} })).toBeNull();
    const raw = read("ofev-lindas-rivieres-reduit-2026-12-28.json") as { results: { bindings: unknown[] } };
    raw.results.bindings.push(...raw.results.bindings);
    expect(parseLindas(raw)).toHaveLength(stations.length);
  });
});

describe("Autriche, pegel_aktuell", () => {
  const stations = parseBmluk(read("bmluk-pegel-aktuell-reduit-2026-12-28.json"))!;

  it("lit débit en l/s et niveau en mm ; écarte les vides et les altitudes de lac ; ne garde aucune classe de crue", () => {
    expect(stations.map((s) => s.label)).toEqual(["Huben", "Tumpen", "Rohr"]);
    expect(stations[0]).toEqual({
      code: "201392", label: "Huben", river: "Ötztaler Ache", lat: 47.04378143, lng: 10.97179842, height: null,
      flow: { value: 3580, measuredAt: at("2026-12-28T01:45:00+01:00"), method: null },
      url: "https://hydro.tirol.gv.at/#/Wasserstand?station=201392", tyrol: true,
    });
    expect(stations[2]).toMatchObject({ height: { value: 720 }, flow: null });
  });
  it("3e chiffre de gesamtcode à 1 : mesure ancienne même si l'envoi est récent", () => {
    const raw = read("bmluk-pegel-aktuell-reduit-2026-12-28.json") as { features: Array<{ properties: { gesamtcode: number } }> };
    raw.features[0].properties.gesamtcode = 131;
    const [huben] = parseBmluk(raw)!;
    expect(huben.flow?.flaggedOld).toBe(true);
    expect(describeReading(huben.flow, NOW)).toBe("old");
  });
  it("un lien qui n'est pas en https d'un service officiel n'est pas repris", () => {
    const raw = read("bmluk-pegel-aktuell-reduit-2026-12-28.json") as { features: Array<{ properties: { internet: string } }> };
    raw.features[0].properties.internet = "javascript:alert(1)";
    raw.features[1].properties.internet = "https://exemple.test/x";
    const [huben, tumpen] = parseBmluk(raw)!;
    expect(huben.url).toBeNull();
    expect(tumpen.url).toBeNull();
  });
  it("une réponse mal formée donne null", () => {
    expect(parseBmluk(null)).toBeNull();
    expect(parseBmluk({ features: "x" })).toBeNull();
  });
});

describe("province de Bolzano", () => {
  const stations = parseBolzanoWater(read("bolzano-stations-eau-reduit-2026-12-28.json"), read("bolzano-capteurs-eau-reduit-2026-12-28.json"))!;

  it("ne garde que les rivières (codes PG) : ni lac, ni date vide, ni température", () => {
    expect(stations.map((s) => s.code).sort()).toEqual(["19850PG", "29850PG", "54650PG"]);
  });
  it("lit le débit en l/s et le niveau à l'échelle en mm, heure CET", () => {
    expect(stations.find((s) => s.code === "19850PG")).toMatchObject({
      label: "ADIGE A TEL / ETSCH BEI TÖLL", river: null, lat: 46.67202, lng: 11.07961,
      flow: { value: 12500, measuredAt: at("2026-12-28T02:00:00+01:00"), method: null },
      height: { value: 1140, measuredAt: at("2026-12-28T02:00:00+01:00"), method: null },
      url: "https://meteo.provincia.bz.it/it/stazioni-idrometriche",
    });
  });
  it("une réponse mal formée donne null", () => {
    expect(parseBolzanoWater(null, [])).toBeNull();
    expect(parseBolzanoWater({ features: [] }, {})).toBeNull();
  });
});
