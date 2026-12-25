import { describe, expect, it, vi } from "vitest";
import { createBulletinSource } from "@/features/meteo-avalanches/avalanches/donnees/avalanche-server";

const reply = (status = 200, features: unknown[] = []) => new Response(JSON.stringify({ type: "FeatureCollection", features }), { status });

describe("relais du bulletin du SLF", () => {
  it("ne sollicite le SLF qu'une fois par période, même sous plusieurs demandes à la fois", async () => {
    let time = 1_000_000;
    const fetcher = vi.fn(async () => reply());
    const read = createBulletinSource({ url: "https://exemple.test/bulletin", fetcher, now: () => time });
    await Promise.all([read(), read(), read()]);
    time += 9 * 60_000;
    expect(await read()).toMatchObject({ status: "ok", bulletins: [], receivedAt: 1_000_000 });
    expect(fetcher).toHaveBeenCalledTimes(1);
    time += 2 * 60_000;
    await read();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("signale l'échec sans insister aussitôt", async () => {
    let time = 0;
    const fetcher = vi.fn(async () => reply(503));
    const read = createBulletinSource({ url: "https://exemple.test/bulletin", fetcher, now: () => time });
    expect(await read()).toEqual({ status: "failed" });
    time += 30_000;
    await read();
    expect(fetcher).toHaveBeenCalledTimes(1);
    time += 60_000;
    await read();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("ne sert pas une ancienne réponse à la place d'une demande qui échoue", async () => {
    let time = 0;
    let status = 200;
    const read = createBulletinSource({ url: "https://exemple.test/bulletin", fetcher: async () => reply(status), now: () => time });
    await read();
    status = 500;
    time += 11 * 60_000;
    expect(await read()).toEqual({ status: "failed" });
  });
  it("ne demande rien quand la source est coupée", async () => {
    const fetcher = vi.fn(async () => reply());
    expect(await createBulletinSource({ url: "off", fetcher })()).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("envoie le User-Agent fourni, et lit avec le parseur propre à la source", async () => {
    const fetcher = vi.fn(async () => reply());
    const parse = vi.fn(() => [{ id: "fictif" }] as unknown as ReturnType<typeof import("@/features/meteo-avalanches/avalanches/logique/slf").parseBulletins>);
    const read = createBulletinSource({ url: "https://exemple.test/euregio", userAgent: "AlpiSafe (+https://exemple.test)", parse, fetcher });
    const answer = await read();
    expect(fetcher).toHaveBeenCalledWith("https://exemple.test/euregio", expect.objectContaining({ headers: { "user-agent": "AlpiSafe (+https://exemple.test)" } }));
    expect(parse).toHaveBeenCalled();
    expect(answer).toMatchObject({ status: "ok", bulletins: [{ id: "fictif" }] });
  });
});
