import { afterEach, describe, expect, it, vi } from "vitest";
import { createHealthCheck, type Probe } from "@/features/sante-des-sources/donnees/check";
import type { HealthReport } from "@/features/sante-des-sources/logique/sources";

const answering = (status: string, receivedAt?: number) => () => Promise.resolve({ status, receivedAt });
const states = (sources: Array<{ id: string; state: string }>) => Object.fromEntries(sources.map(({ id, state }) => [id, state]));

describe("vérification des sources relayées", () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("traduit la réponse d’un relais en l’un des quatre états", async () => {
    const off = vi.fn(answering("ok"));
    const check = createHealthCheck({
      now: () => 5_000,
      probes: [
        { id: "slf-bulletin", enabled: true, read: answering("ok", 1_000) },
        { id: "meteofrance-bulletin", enabled: true, read: answering("none") },
        { id: "euregio", enabled: true, read: answering("failed") },
        { id: "aran", enabled: false, read: off },
        { id: "webcams", enabled: true },
      ],
    });
    const report = await check();
    expect(report).toEqual({
      checkedAt: 5_000,
      sources: [
        { id: "slf-bulletin", state: "ok", receivedAt: 1_000 },
        { id: "meteofrance-bulletin", state: "ok" },
        { id: "euregio", state: "failed" },
        { id: "aran", state: "off" },
        { id: "webcams", state: "untested" },
      ],
    });
    expect(off).not.toHaveBeenCalled();
  });

  it("interroge les relais ensemble, et rend le rapport à 8 s, pas avant, malgré ceux qui ne répondent jamais", async () => {
    vi.useFakeTimers();
    const hanging = vi.fn(() => new Promise<never>(() => {}));
    const fast = vi.fn(answering("ok", 1));
    const probes: Probe[] = [
      { id: "slf-bulletin", enabled: true, read: hanging },
      { id: "euregio", enabled: true, read: hanging },
      { id: "aran", enabled: true, read: fast },
    ];
    let report: HealthReport | undefined;
    void createHealthCheck({ probes, now: () => 0 })().then((done) => { report = done; });
    expect(hanging).toHaveBeenCalledTimes(2);
    expect(fast).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(7_999);
    expect(report).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(states(report!.sources)).toEqual({ "slf-bulletin": "failed", euregio: "failed", aran: "ok" });
  });

  it("un relais qui rejette est dit sans réponse, sans recopier son message", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const probes: Probe[] = [
      { id: "slf-bulletin", enabled: true, read: () => Promise.reject(new Error("https://exemple.invalid ?cle=secret")) },
      { id: "aran", enabled: true, read: answering("ok", 1) },
    ];
    const report = await createHealthCheck({ probes, now: () => 0 })();
    expect(states(report.sources)).toEqual({ "slf-bulletin": "failed", aran: "ok" });
    expect(JSON.stringify(report)).not.toContain("secret");
  });

  it("garde sa réponse entière une minute, y compris entre deux demandes simultanées", async () => {
    let time = 0;
    const read = vi.fn(answering("ok", 1));
    const check = createHealthCheck({ probes: [{ id: "aran", enabled: true, read }], now: () => time });
    await Promise.all([check(), check()]);
    time = 59_999;
    expect((await check()).checkedAt).toBe(0);
    expect(read).toHaveBeenCalledTimes(1);
    time = 60_000;
    expect((await check()).checkedAt).toBe(60_000);
    expect(read).toHaveBeenCalledTimes(2);
  });
});
