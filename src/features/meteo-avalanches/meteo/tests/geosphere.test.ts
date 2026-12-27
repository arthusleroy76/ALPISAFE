import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createGeosphereRelay } from "@/features/meteo-avalanches/meteo/donnees/geosphere-server";
import { parseGeosphereDirectory, parseGeosphereStations } from "@/features/meteo-avalanches/meteo/logique/geosphere";

// Données fictives — ne pas utiliser pour une sortie.
const read = (name: string) => readFileSync(`tests/fixtures/network/${name}`, "utf8");
const data = read("geosphere-donnees-fictives-2026-12-27.json");
const meta = read("geosphere-stations-fictives-2026-12-27.json");
const directory = parseGeosphereDirectory(JSON.parse(meta))!;
const BASE = "https://geosphere.exemple.test/v1/station";
const service = () => vi.fn(async (url: string) => new Response(url.endsWith("/metadata") ? meta : data));

describe("stations TAWES de GeoSphere Austria", () => {
  it("garde les stations actives de 800 m et plus ou des Länder de l'ouest alpin", () => {
    expect(directory.map((s) => s.id)).toEqual(["90001", "90002", "90004", "90006"]);
  });

  it("lit la dernière heure, convertit les m/s en km/h et ne complète rien", () => {
    const at = (hour: string) => Date.parse(`2026-12-27T${hour}Z`) / 1000;
    const stations = parseGeosphereStations(JSON.parse(data), directory)!;
    expect(stations).toEqual([
      { id: "90001", name: "ALPE FICTIVE", lat: 47.11, lng: 12.81, elevation: 2100, measuredAt: Date.parse("2026-12-27T10:00Z") / 1000, depth: 119.4, air: -4.4, windKmh: 18, gustKmh: 36, windFrom: 270, times: { depth: at("09:50"), windKmh: at("09:50"), gustKmh: at("09:50"), windFrom: at("09:50") } },
      { id: "90002", name: "SOMMET FICTIF", lat: 47.09, lng: 12.79, elevation: 2900, measuredAt: Date.parse("2026-12-27T10:00Z") / 1000, depth: null, air: -9, windKmh: 28.8, gustKmh: 54, windFrom: 225, noDepth: true },
    ]);
    expect(parseGeosphereStations({ features: "x" }, directory)).toBeNull();
  });

  it("5 cm puis -1 : la hauteur est non fournie, jamais celle d'avant", () => {
    const answer = { timestamps: ["2026-12-27T09:50+00:00", "2026-12-27T10:00+00:00"], features: [
      { properties: { station: "90001", parameters: { SCHNEE: { data: [5, -1] }, FF: { data: [2, 2] } } } },
    ] };
    expect(parseGeosphereStations(answer, directory)![0]).toMatchObject({ depth: null, noDepth: true });
  });

  it("une demande de mesures pour toutes les stations toutes les dix minutes, la liste une fois par jour", async () => {
    let time = Date.parse("2026-12-27T10:05Z");
    const fetcher = service();
    const relay = createGeosphereRelay({ url: BASE, fetcher, now: () => time });
    await Promise.all([relay(), relay()]);
    time += 11 * 60_000;
    await relay();
    const urls = fetcher.mock.calls.map(([url]) => url);
    expect(urls.filter((url) => url.endsWith("/metadata"))).toHaveLength(1);
    expect(urls.filter((url) => !url.endsWith("/metadata"))).toHaveLength(2);
    const asked = new URL(urls[1]);
    expect(asked.pathname).toBe("/v1/station/historical/tawes-v1-10min");
    expect(asked.searchParams.get("station_ids")).toBe("90001,90002,90004,90006");
    expect(asked.searchParams.get("parameters")).toBe("TL,FF,FFX,DD,SCHNEE");
    expect(asked.searchParams.get("start")).toBe("2026-12-27T06:05");
    expect(asked.searchParams.get("end")).toBe("2026-12-27T10:05");
  });

  it("dit la panne (429, réseau) ; coupé par « off », ne demande rien", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const fetcher of [vi.fn(async () => new Response("", { status: 429 })), vi.fn(async () => Promise.reject(new Error("coupé")))]) {
      expect(await createGeosphereRelay({ url: BASE, fetcher })()).toEqual({ status: "failed" });
    }
    const fetcher = service();
    expect(await createGeosphereRelay({ url: "off", fetcher })()).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
