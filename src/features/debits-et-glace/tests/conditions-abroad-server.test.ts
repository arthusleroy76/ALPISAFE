import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createAustriaRelay, createBolzanoWaterRelay, createSwissRelay } from "@/features/debits-et-glace/donnees/hydro-abroad-server";

const read = (name: string) => readFileSync(`tests/fixtures/network/${name}`, "utf8");
const lindas = read("ofev-lindas-rivieres-reduit-2026-12-28.json");
const bmluk = read("bmluk-pegel-aktuell-reduit-2026-12-28.json");
const bzStations = read("bolzano-stations-eau-reduit-2026-12-28.json");
const bzSensors = read("bolzano-capteurs-eau-reduit-2026-12-28.json");
const NOW = Date.parse("2026-12-28T02:15:00+01:00");
const fixed = (body: string, status = 200) => vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => new Response(body, { status }));

describe("relais suisse (LINDAS)", () => {
  it("une seule requête nationale toutes les 10 minutes, sans coordonnées, quel que soit le point", async () => {
    let time = NOW;
    const fetcher = fixed(lindas);
    const relay = createSwissRelay({ url: "https://lindas.exemple.test/query", fetcher, now: () => time });
    expect(await relay.read({ lat: 46.68, lng: 7.87 })).toMatchObject({ status: "ok", radiusKm: 15, receivedAt: NOW, stations: [{ code: "2109" }] });
    time += 9 * 60_000;
    expect((await relay.read({ lat: 46.49, lng: 9.9 })).status).toBe("ok");
    expect(fetcher).toHaveBeenCalledTimes(1);
    const url = new URL(fetcher.mock.calls[0][0]);
    expect(url.searchParams.get("query")).toContain("https://lindas.admin.ch/foen/hydro");
    expect(url.search).not.toMatch(/46\.6|7\.87/);
    time += 2 * 60_000;
    await relay.read({ lat: 46.68, lng: 7.87 });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("un échec aussi est gardé 10 minutes : la source n'est pas rappelée avant", async () => {
    let time = NOW;
    const fetcher = fixed("{}", 503);
    const relay = createSwissRelay({ url: "https://lindas.exemple.test/query", fetcher, now: () => time });
    expect(await relay.read({ lat: 46.68, lng: 7.87 })).toEqual({ status: "failed" });
    time += 9 * 60_000;
    await relay.read({ lat: 46.68, lng: 7.87 });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("loin de la Suisse ou coupé : rien n'est demandé ; près mais sans station : « none »", async () => {
    const fetcher = fixed(lindas);
    const relay = createSwissRelay({ url: "https://lindas.exemple.test/query", fetcher, now: () => NOW });
    expect(await relay.read({ lat: 45.19, lng: 5.72 })).toEqual({ status: "out" });
    expect(await createSwissRelay({ url: "off", fetcher }).read({ lat: 46.68, lng: 7.87 })).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
    expect(await relay.read({ lat: 46.02, lng: 7.75 })).toEqual({ status: "none", radiusKm: 15 });
  });
});

describe("relais autrichien", () => {
  it("demande un rectangle autour du point arrondi, gardé 10 minutes", async () => {
    let time = NOW;
    const fetcher = fixed(bmluk);
    const relay = createAustriaRelay({ url: "https://at.exemple.test/v1", fetcher, now: () => time });
    const answer = await relay.read({ lat: 47.0549, lng: 10.9651 });
    expect(answer).toMatchObject({ status: "ok", stations: [{ label: "Huben" }, { label: "Tumpen" }] });
    const url = new URL(fetcher.mock.calls[0][0]);
    expect(url.pathname).toBe("/v1/collections/i000501:pegel_aktuell/items");
    const [west, south, east, north] = url.searchParams.get("bbox")!.split(",").map(Number);
    expect((west + east) / 2).toBeCloseTo(10.97, 6);
    expect((south + north) / 2).toBeCloseTo(47.05, 6);
    expect((north - south) * 111.2).toBeGreaterThanOrEqual(30);
    expect((east - west) * 111.2 * Math.cos((47.05 * Math.PI) / 180)).toBeGreaterThanOrEqual(30);
    time += 9 * 60_000;
    await relay.read({ lat: 47.0501, lng: 10.9699 });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("échec : « failed »", async () => {
    expect(await createAustriaRelay({ url: "https://at.exemple.test/v1", fetcher: fixed("{}", 500) }).read({ lat: 47.05, lng: 10.97 })).toEqual({ status: "failed" });
  });
});

describe("relais de Bolzano", () => {
  const service = () => vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) => new Response(url.endsWith("/stations") ? bzStations : bzSensors));
  it("lit capteurs et stations sans aucune coordonnée, capteurs gardés 10 minutes, stations un jour", async () => {
    let time = NOW;
    const fetcher = service();
    const relay = createBolzanoWaterRelay({ url: "https://bz.exemple.test/v1", fetcher, now: () => time });
    expect(await relay.read({ lat: 46.48, lng: 11.3 })).toMatchObject({ status: "ok", stations: [{ code: "29850PG" }] });
    await relay.read({ lat: 46.67, lng: 11.08 });
    expect(fetcher.mock.calls.map(([url]) => url).sort()).toEqual(["https://bz.exemple.test/v1/sensors", "https://bz.exemple.test/v1/stations"]);
    time += 11 * 60_000;
    await relay.read({ lat: 46.48, lng: 11.3 });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
});
