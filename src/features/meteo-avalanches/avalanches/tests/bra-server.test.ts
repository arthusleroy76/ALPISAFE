import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createBraSource } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";

const XML = readFileSync("tests/fixtures/bra-belledonne.xml", "utf8");
const reply = (status = 200, body = XML) => new Response(body, { status });
const URL_BASE = "https://exemple.test/DPBRA/v1";

describe("relais du bulletin de Météo-France", () => {
  it("demande le massif avec la clé dans l'en-tête, jamais dans l'adresse", async () => {
    const fetcher = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => reply());
    const read = createBraSource({ key: "secret", url: URL_BASE, fetcher, now: () => 5 });
    expect(await read(8)).toMatchObject({ status: "ok", receivedAt: 5, bulletin: { massifId: 8, massif: "Belledonne" } });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe(`${URL_BASE}/massif/BRA?id-massif=8&format=xml`);
    expect(url).not.toContain("secret");
    expect(new Headers(init?.headers).get("apikey")).toBe("secret");
  });
  it("ne sollicite Météo-France qu'une fois par massif et par dix minutes", async () => {
    let time = 0;
    const fetcher = vi.fn(async () => reply());
    const read = createBraSource({ key: "k", url: URL_BASE, fetcher, now: () => time });
    await Promise.all([read(8), read(8), read(3)]);
    expect(fetcher).toHaveBeenCalledTimes(2);
    time += 9 * 60_000;
    await read(8);
    expect(fetcher).toHaveBeenCalledTimes(2);
    time += 2 * 60_000;
    await read(8);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it("dit « aucun bulletin » quand le service n'en a pas, et l'échec quand il ne répond pas bien", async () => {
    let status = 404;
    let time = 0;
    const read = createBraSource({ key: "k", url: URL_BASE, fetcher: async () => reply(status, ""), now: () => time });
    expect(await read(8)).toEqual({ status: "none" });
    status = 401;
    time += 11 * 60_000;
    expect(await read(8)).toEqual({ status: "failed" });
  });
  it("retient un échec une minute seulement, sans resservir une ancienne réponse", async () => {
    let time = 0;
    let status = 200;
    const fetcher = vi.fn(async () => reply(status, status === 200 ? XML : "<html/>"));
    const read = createBraSource({ key: "k", url: URL_BASE, fetcher, now: () => time });
    await read(8);
    status = 500;
    time += 11 * 60_000;
    expect(await read(8)).toEqual({ status: "failed" });
    time += 30_000;
    await read(8);
    expect(fetcher).toHaveBeenCalledTimes(2);
    time += 60_000;
    await read(8);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it("tient une réponse illisible pour un échec", async () => {
    const read = createBraSource({ key: "k", url: URL_BASE, fetcher: async () => reply(200, "<html><body>maintenance</body></html>") });
    expect(await read(8)).toEqual({ status: "failed" });
  });
  it("ne demande rien sans clé, ni pour un massif inconnu", async () => {
    const fetcher = vi.fn(async () => reply());
    expect(await createBraSource({ key: "", url: URL_BASE, fetcher })(8)).toEqual({ status: "failed" });
    expect(await createBraSource({ key: "k", url: URL_BASE, fetcher })(99)).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
