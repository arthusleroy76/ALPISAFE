import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createSnowRelay } from "@/lib/snow-server";

const read = (name: string) => readFileSync(`tests/fixtures/network/${name}`, "utf8");
const stations = read("slf-stations-enregistre-2026-12-21.json");
const dav2 = read("slf-dav2-mesures-enregistre-2026-12-21.json");
const BASE = "https://slf.exemple.test/imis";

function service(options: { failStations?: boolean; failMeasures?: boolean } = {}) {
  return vi.fn(async (url: string) => {
    if (url === `${BASE}/stations`) return new Response(stations, { status: options.failStations ? 503 : 200 });
    if (url.includes("/station/") && url.endsWith("/measurements?period_in_days=1")) return new Response(dav2, { status: options.failMeasures ? 503 : 200 });
    return new Response("{}", { status: 404 });
  });
}

describe("relais des mesures de neige du SLF", () => {
  it("lit la liste des stations une fois par heure, même sous plusieurs demandes à la fois", async () => {
    let time = 0;
    const fetcher = service();
    const relay = createSnowRelay({ base: BASE, fetcher, now: () => time });
    const answers = await Promise.all([relay.stations(), relay.stations()]);
    expect(answers[0]).toMatchObject({ status: "ok", receivedAt: 0 });
    expect(answers[0].status === "ok" && answers[0].stations.map((s) => s.code)).toContain("DAV2");
    time += 59 * 60_000;
    await relay.stations();
    expect(fetcher).toHaveBeenCalledTimes(1);
    time += 2 * 60_000;
    await relay.stations();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("rend la dernière hauteur de chaque station demandée, gardée dix minutes", async () => {
    let time = 0;
    const fetcher = service();
    const relay = createSnowRelay({ base: BASE, fetcher, now: () => time });
    const answer = await relay.readings(["DAV2", "MUT2"]);
    expect(answer).toMatchObject({ status: "ok", readings: [{ code: "DAV2", depth: 68.63 }, { code: "MUT2", depth: 68.63 }] });
    const calls = fetcher.mock.calls.length;
    time += 9 * 60_000;
    await relay.readings(["DAV2"]);
    expect(fetcher.mock.calls.length).toBe(calls);
    time += 2 * 60_000;
    await relay.readings(["DAV2"]);
    expect(fetcher.mock.calls.length).toBe(calls + 1);
    expect(fetcher.mock.calls.every(([url]) => !/lat|lng|lon/.test(String(url).replace("/station/", "")))).toBe(true);
  });

  it("refuse un code hors de la liste, plus de trois codes, ou une demande vide, sans appeler le SLF pour eux", async () => {
    const fetcher = service();
    const relay = createSnowRelay({ base: BASE, fetcher });
    expect(await relay.readings(["../x"])).toEqual({ status: "failed" });
    expect(await relay.readings(["DAV2", "MUT2", "TUM2", "ADE2"])).toEqual({ status: "failed" });
    expect(await relay.readings([])).toEqual({ status: "failed" });
    expect(fetcher.mock.calls.filter(([url]) => String(url).includes("/station/"))).toEqual([]);
  });

  it("signale l'échec sans insister aussitôt, et ne sert pas une ancienne valeur à la place", async () => {
    let time = 0;
    const fetcher = service({ failStations: true });
    const relay = createSnowRelay({ base: BASE, fetcher, now: () => time });
    expect(await relay.stations()).toEqual({ status: "failed" });
    time += 30_000;
    await relay.stations();
    expect(fetcher).toHaveBeenCalledTimes(1);
    const broken = createSnowRelay({ base: BASE, fetcher: service({ failMeasures: true }) });
    expect(await broken.readings(["DAV2"])).toEqual({ status: "failed" });
  });

  it("ne demande rien quand la source est coupée", async () => {
    const fetcher = service();
    const relay = createSnowRelay({ base: "off", fetcher });
    expect(await relay.stations()).toEqual({ status: "failed" });
    expect(await relay.readings(["DAV2"])).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
