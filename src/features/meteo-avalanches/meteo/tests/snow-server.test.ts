import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { SNOW_CLIENT_TIMEOUT_MS } from "@/features/meteo-avalanches/meteo/logique/snow";
import { answerSnow, createSnowRelay, FETCH_TIMEOUT_MS } from "@/features/meteo-avalanches/meteo/donnees/snow-server";

const read = (name: string) => readFileSync(`tests/fixtures/network/${name}`, "utf8");
const stations = read("slf-stations-enregistre-2026-12-21.json");
const dav2 = read("slf-dav2-mesures-enregistre-2026-12-21.json");
const BASE = "https://slf.exemple.test/imis";

function service(options: { failStations?: boolean; failMeasures?: boolean; failCode?: string } = {}) {
  return vi.fn(async (url: string) => {
    if (url === `${BASE}/stations`) return new Response(stations, { status: options.failStations ? 503 : 200 });
    if (url.includes("/station/") && url.endsWith("/measurements?period_in_days=3")) {
      return new Response(dav2, { status: options.failMeasures || (options.failCode && url.includes(`/station/${options.failCode}/`)) ? 503 : 200 });
    }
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

  it("refuse un code hors de la liste, plus de cinq codes, ou une demande vide, sans appeler le SLF pour eux", async () => {
    const fetcher = service();
    const relay = createSnowRelay({ base: BASE, fetcher });
    expect(await relay.readings(["../x"])).toEqual({ status: "invalid" });
    expect(await relay.readings(["ZZZ9"])).toEqual({ status: "invalid" });
    expect(await relay.readings(["DAV2", "MUT2", "TUM2", "ADE2", "ALB2", "VSC1"])).toEqual({ status: "invalid" });
    expect(await relay.readings([])).toEqual({ status: "invalid" });
    expect(await relay.readings([""])).toEqual({ status: "invalid" });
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
  });

  it("rend les stations qui répondent et marque les autres « aucune hauteur lue »", async () => {
    const relay = createSnowRelay({ base: BASE, fetcher: service({ failCode: "MUT2" }) });
    expect(await relay.readings(["DAV2", "MUT2"])).toMatchObject({
      status: "ok", readings: [{ code: "DAV2", depth: 68.63 }, { code: "MUT2", measuredAt: null, depth: null }],
    });
    const none = createSnowRelay({ base: BASE, fetcher: service({ failMeasures: true }) });
    expect(await none.readings(["DAV2"])).toMatchObject({ status: "ok", readings: [{ code: "DAV2", measuredAt: null, depth: null }] });
  });

  it("coupe chaque appel assez tôt pour que la liste puis les mesures tiennent sous le délai du navigateur", async () => {
    expect(2 * FETCH_TIMEOUT_MS).toBeLessThan(SNOW_CLIENT_TIMEOUT_MS);
    const hanging = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("coupé")))));
    const relay = createSnowRelay({ base: BASE, fetcher: hanging, timeoutMs: 20 });
    expect(await relay.stations()).toEqual({ status: "failed" });
  });

  it("ne demande rien quand la source est coupée", async () => {
    const fetcher = service();
    const relay = createSnowRelay({ base: "off", fetcher });
    expect(await relay.stations()).toEqual({ status: "failed" });
    expect(await relay.readings(["DAV2"])).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("relevés à la main du SLF (neige sur 24 h)", () => {
  const plots = JSON.parse(read("slf-releves-enregistre-2026-12-24.json")) as { stations: unknown; measurements: unknown };
  const BASE_PLOTS = "https://slf.exemple.test/study-plot";
  const plotService = (status = 200) => vi.fn(async (url: string) => Response.json(url === `${BASE_PLOTS}/stations` ? plots.stations : plots.measurements, { status }));

  it("lit tous les sites en deux appels, gardés dix minutes, sans aucun code ni coordonnée", async () => {
    let time = 0;
    const fetcher = plotService();
    const relay = createSnowRelay({ base: BASE, fetcher, now: () => time });
    const [first] = await Promise.all([relay.plots(), relay.plots()]);
    expect(first).toMatchObject({ status: "ok" });
    expect(first.status === "ok" && first.posts.find((p) => p.code === "5SE0")).toMatchObject({ depth: 20, fresh: 1 });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([`${BASE_PLOTS}/stations`, `${BASE_PLOTS}/measurements`]);
    time += 11 * 60_000;
    await relay.plots();
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
  it("dit l'échec, et ne demande rien quand la source est coupée", async () => {
    expect(await createSnowRelay({ base: BASE, fetcher: plotService(503) }).plots()).toEqual({ status: "failed" });
    const fetcher = plotService();
    expect(await createSnowRelay({ base: "off", fetcher }).plots()).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("réponse du relais à une demande", () => {
  const relay = () => createSnowRelay({ base: BASE, fetcher: service() });
  it("répond 400 à une demande mal formée, sans appeler le SLF", async () => {
    const fetcher = service();
    const guarded = createSnowRelay({ base: BASE, fetcher });
    for (const raw of ["", ",", "DAV2,MUT2,TUM2,ADE2,ALB2,VSC1", "../x", "dav2"]) expect((await answerSnow(raw, guarded, true)).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("répond 400 à un code qui n'est pas dans la liste", async () => {
    expect((await answerSnow("ZZZ9", relay(), true)).status).toBe(400);
  });
  it("répond 404 quand la source est coupée, comme le relais de camptocamp", async () => {
    expect((await answerSnow(null, relay(), false)).status).toBe(404);
    expect((await answerSnow("DAV2", relay(), false)).status).toBe(404);
  });
  it("répond 200 avec la liste ou les mesures, 502 quand la liste manque", async () => {
    expect((await answerSnow(null, relay(), true)).status).toBe(200);
    expect((await answerSnow("DAV2", relay(), true)).status).toBe(200);
    expect((await answerSnow(null, createSnowRelay({ base: BASE, fetcher: service({ failStations: true }) }), true)).status).toBe(502);
  });
});
