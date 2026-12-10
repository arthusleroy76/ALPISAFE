import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GpxError, parseGpx } from "@/domain/gpx/parse";
import { answer, OFF_THREAD_FROM_BYTES, readGpxOffThread, type GpxWorker } from "@/domain/gpx/off-thread";

const fixture = (name: string) => readFileSync(`tests/fixtures/${name}`, "utf8");
/** Un fichier assez gros pour partir dans le worker. */
const big = (() => {
  const points = Array.from({ length: 4000 }, (_, i) => `<trkpt lat="${(45.9 + i * 1e-5).toFixed(6)}" lon="${(6.87 + i * 1e-5).toFixed(6)}"><ele>${1000 + i}</ele></trkpt>`).join("");
  return `<?xml version="1.0"?><gpx version="1.1" creator="t"><trk><name>Grosse trace</name><trkseg>${points}</trkseg></trk></gpx>`;
})();

/** Un worker qui répond comme le vrai, dans le même fil, et compte ce qu'il reçoit. */
function fakeWorker(behaviour: "answer" | "crash" = "answer") {
  const sent: unknown[] = [];
  const listeners: Record<string, Array<(event: { data?: unknown }) => void>> = { message: [], error: [] };
  const worker: GpxWorker = {
    postMessage(data) {
      sent.push(data);
      queueMicrotask(() => {
        if (behaviour === "crash") listeners.error.forEach((listener) => listener({}));
        else listeners.message.forEach((listener) => listener({ data: answer(data as Parameters<typeof answer>[0]) }));
      });
    },
    addEventListener: (type, listener) => void listeners[type].push(listener as (event: { data?: unknown }) => void),
    terminate() {},
  };
  return { worker, sent };
}

describe("analyse d'un GPX hors du fil principal", () => {
  it("un gros fichier part dans le worker et revient identique à l'analyse directe", async () => {
    expect(big.length).toBeGreaterThan(OFF_THREAD_FROM_BYTES);
    const { worker, sent } = fakeWorker();
    await expect(readGpxOffThread(big, () => worker)).resolves.toEqual(parseGpx(big));
    expect(sent).toHaveLength(1);
  });

  it("un petit fichier est lu tout de suite, sans worker", async () => {
    const text = fixture("ligne-fictive.gpx");
    const { worker, sent } = fakeWorker();
    await expect(readGpxOffThread(text, () => worker)).resolves.toEqual(parseGpx(text));
    expect(sent).toHaveLength(0);
  });

  it("un refus du worker redevient la même erreur, avec son code", async () => {
    const text = big.replace("<trk>", "<!DOCTYPE x><trk>");
    const { worker } = fakeWorker();
    const error = await readGpxOffThread(text, () => worker).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GpxError);
    expect((error as GpxError).code).toBe("unsafe-xml");
  });

  it("sans worker possible, ou si le worker tombe, on lit dans le fil principal", async () => {
    await expect(readGpxOffThread(big, () => null)).resolves.toEqual(parseGpx(big));
    await expect(readGpxOffThread(big, () => { throw new Error("pas de worker"); })).resolves.toEqual(parseGpx(big));
    const { worker } = fakeWorker("crash");
    await expect(readGpxOffThread(big, () => worker)).resolves.toEqual(parseGpx(big));
  });

  it("le worker répond une erreur illisible par un code nul", () => {
    expect(answer({ id: 3, text: "rien" })).toEqual({ id: 3, ok: false, code: "not-xml" });
    expect(answer({ id: 4, text: big })).toMatchObject({ id: 4, ok: true });
  });
});
