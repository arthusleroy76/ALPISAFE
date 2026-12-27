import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createTyrolRelay } from "@/features/meteo-avalanches/meteo/donnees/tyrol-server";

const body = readFileSync("tests/fixtures/network/tyrol-stations-enregistre-2026-12-27.json", "utf8");
const URL_TEST = "https://tyrol.exemple.test/ogd.geojson";
const service = (status = 200, payload = body) =>
  vi.fn(async () => new Response(payload, { status, headers: { "last-modified": "Sun, 27 Dec 2026 10:56:48 GMT" } }));

describe("relais des stations du Tyrol", () => {
  it("lit le fichier entier une fois toutes les dix minutes, même sous plusieurs demandes, sans coordonnée", async () => {
    let time = 0;
    const fetcher = service();
    const read = createTyrolRelay({ url: URL_TEST, fetcher, now: () => time });
    const [first] = await Promise.all([read(), read()]);
    expect(first).toMatchObject({ status: "ok", receivedAt: 0, lastModified: Date.parse("2026-12-27T10:56:48Z") });
    time += 9 * 60_000;
    await read();
    expect(fetcher).toHaveBeenCalledTimes(1);
    time += 2 * 60_000;
    await read();
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenLastCalledWith(URL_TEST, expect.anything());
  });

  it("ne rend que les stations du LWD Tirol", async () => {
    const answer = await createTyrolRelay({ url: URL_TEST, fetcher: service() })();
    expect(answer.status === "ok" && answer.stations).toHaveLength(4);
    expect(JSON.stringify(answer)).not.toContain("HD Tirol");
  });

  it("dit la panne, ne la retient qu'une minute et ne ressert pas l'ancienne réponse", async () => {
    let time = 0;
    let status = 200;
    const fetcher = vi.fn(async () => new Response(body, { status }));
    const read = createTyrolRelay({ url: URL_TEST, fetcher, now: () => time });
    await read();
    status = 503;
    time += 11 * 60_000;
    expect(await read()).toEqual({ status: "failed" });
    time += 30_000;
    await read();
    expect(fetcher).toHaveBeenCalledTimes(2);
    time += 31_000;
    status = 200;
    expect((await read()).status).toBe("ok");
  });

  it("tient pour une panne un fichier illisible, vide ou un réseau coupé", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const fetcher of [service(200, "<html>"), service(200, '{"features":[]}'), vi.fn(async () => Promise.reject(new Error("coupé")))]) {
      expect(await createTyrolRelay({ url: URL_TEST, fetcher })()).toEqual({ status: "failed" });
    }
    vi.restoreAllMocks();
  });

  it("coupé par « off » : aucune demande", async () => {
    const fetcher = service();
    expect(await createTyrolRelay({ url: "off", fetcher })()).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
