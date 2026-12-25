import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { fetchNearbySnow } from "@/features/meteo-avalanches/meteo/donnees/snow";
import list from "@/features/meteo-avalanches/meteo/donnees/meteosuisse-stations.json";
import { describeSwissStation, nearestSwissStations, parseSwissReading, type SwissReading } from "@/features/meteo-avalanches/meteo/logique/meteosuisse";

const csv = readFileSync("tests/fixtures/network/meteosuisse-zer-t-now-enregistre-2026-12-25.csv", "utf8");
const header = csv.split("\n")[0];
/** Une ligne fictive : seules les colonnes données sont remplies. */
const line = (code: string, at: string, values: Record<string, string>) =>
  header.split(";").map((name) => (name === "station_abbr" ? code : name === "reference_timestamp" ? at : (values[name] ?? ""))).join(";");
const readAt = Date.UTC(2026, 11, 25, 11, 20) / 1000;
const zermatt = { lat: 46.0207, lng: 7.7491 };
const tignes = { lat: 45.4692, lng: 6.9068 };
const zer = list.stations.find((station) => station.code === "ZER")!;
const URL_BASE = "https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn";

describe("parseSwissReading", () => {
  it("lit la dernière ligne du fichier enregistré : heure UTC, km/h, rafale d'une seconde", () => {
    expect(parseSwissReading(csv, "ZER")).toEqual({
      at: readAt, air: 2.8, humidity: 81.2, windKmh: 3.2, windFrom: 199, gustKmh: 4.3, rain: 0, sunshine: 3, depth: 15,
    });
  });
  it("écrit une valeur vide comme absente, jamais 0, et écarte une hauteur négative", () => {
    const reading = parseSwissReading(`${header}\n${line("ZER", "25.12.2026 11:20", { tre200s0: "-4.5", htoauts0: "-1" })}\n`, "ZER");
    expect(reading).toEqual({ at: readAt, air: -4.5, humidity: null, windKmh: null, windFrom: null, gustKmh: null, rain: null, sunshine: null, depth: null });
  });
  it("saute les lignes sans aucune valeur et celles d'une autre station", () => {
    const text = [header, line("ZER", "25.12.2026 11:10", { tre200s0: "1" }), line("ZER", "25.12.2026 11:20", {}), line("DAV", "25.12.2026 11:30", { tre200s0: "9" })].join("\r\n");
    expect(parseSwissReading(text, "ZER")).toMatchObject({ air: 1, at: readAt - 600 });
  });
  it("retrouve les colonnes déplacées par leur nom", () => {
    const names = header.split(";");
    const values = csv.trim().split("\n").at(-1)!.split(";");
    const order = [...names.keys()].reverse();
    const moved = [order.map((i) => names[i]).join(";"), order.map((i) => values[i]).join(";")].join("\n");
    expect(parseSwissReading(moved, "ZER")).toEqual(parseSwissReading(csv, "ZER"));
  });
  it("refuse un fichier illisible et dit qu'un fichier sans relevé est vide", () => {
    expect(parseSwissReading("<html>panne</html>", "ZER")).toBeNull();
    expect(parseSwissReading(csv.replace("fu3010z0", "autre"), "ZER")).toBeNull();
    expect(parseSwissReading(`${header}\n`, "ZER")).toBe("empty");
  });
});

describe("stations de MétéoSuisse", () => {
  it("garde une liste figée et datée", () => {
    expect(list.generated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(list.stations.length).toBeGreaterThan(100);
    expect(zer).toMatchObject({ label: "Zermatt", elevation: 1638, snow: true });
  });
  it("prend les deux plus proches à moins de 40 km, aucune au loin", () => {
    const near = nearestSwissStations(list.stations, zermatt);
    expect(near).toHaveLength(2);
    expect(near[0].station.code).toBe("ZER");
    expect(nearestSwissStations(list.stations, tignes)).toEqual([]);
  });
  const near = { station: zer, km: 20 };
  const reading = parseSwissReading(csv, "ZER") as SwissReading;
  it("signale une station loin et un relevé ancien, et retire un relevé de plus de 48 h", () => {
    expect(describeSwissStation(near, reading, (readAt + 4 * 3600) * 1000)).toMatchObject({ notes: ["far", "old"], reading: { air: 2.8 } });
    expect(describeSwissStation(near, reading, (readAt + 49 * 3600) * 1000)).toMatchObject({ notes: ["far", "expired"], reading: null, measuredAt: readAt });
    expect(describeSwissStation({ ...near, km: 1 }, "empty", readAt * 1000)).toMatchObject({ notes: ["no-value"], reading: null, measuredAt: null });
  });
});

describe("fetchNearbySnow, MétéoSuisse", () => {
  const options = { slf: false, france: false, meteoSwiss: URL_BASE, now: () => (readAt + 600) * 1000 };
  const files = (broken: string[] = []) =>
    vi.fn(async (url: string) => {
      const code = url.match(/ogd-smn\/([a-z0-9]{3})\//)![1].toUpperCase();
      return broken.includes(code) ? new Response("absent", { status: 404 }) : new Response(csv.replace(/^ZER;/gm, `${code};`));
    });
  it("lit un fichier par station proche, sans coordonnées ni témoin", async () => {
    const fetcher = files();
    const answer = await fetchNearbySnow(zermatt, { ...options, fetcher });
    expect(answer.status === "ok" && answer.swiss.map((entry) => entry.code)[0]).toBe("ZER");
    expect(fetcher.mock.calls[0][0]).toBe(`${URL_BASE}/zer/ogd-smn_zer_t_now.csv`);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[0]).toEqual([expect.any(String), expect.objectContaining({ credentials: "omit", referrerPolicy: "no-referrer" })]);
  });
  it("ne demande rien loin de la Suisse", async () => {
    const fetcher = files();
    expect(await fetchNearbySnow(tignes, { ...options, fetcher })).toEqual({ status: "none" });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("nomme la panne d'un fichier et garde les autres", async () => {
    const answer = await fetchNearbySnow(zermatt, { ...options, fetcher: files(["ZER"]) });
    expect(answer.status === "ok" && answer.failed).toEqual(["meteoswiss"]);
    expect(answer.status === "ok" && answer.swiss).toHaveLength(1);
  });
  it("échoue proprement quand rien ne répond", async () => {
    expect(await fetchNearbySnow(zermatt, { ...options, fetcher: vi.fn(async () => { throw new Error("réseau"); }) })).toEqual({ status: "failed" });
    expect(await fetchNearbySnow(zermatt, { ...options, fetcher: vi.fn(async () => new Response("<html>")) })).toEqual({ status: "failed" });
  });
});
