import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createBisonRelay } from "@/features/routes-et-cols/donnees/bison-server";
import { createRoads } from "@/features/routes-et-cols/donnees/roads";

const file = (name: string) => readFileSync(path.join(__dirname, "../../../../tests/fixtures/routes-et-cols", name), "utf8");
const NOW = Date.parse("2026-12-28T03:00:00+01:00");
const xml = () => new Response(file("bison-fute.xml"));

describe("relais Bison Futé", () => {
  it("lit le fichier une fois pour tout le monde pendant 15 min", async () => {
    const fetcher = vi.fn(async () => xml());
    let now = NOW;
    const relay = createBisonRelay({ url: "https://bison.example/content.xml", fetcher, now: () => now });
    await Promise.all([relay.read(), relay.read()]);
    now += 14 * 60_000;
    expect((await relay.read()).status).toBe("ok");
    expect(fetcher).toHaveBeenCalledTimes(1);
    now += 2 * 60_000;
    await relay.read();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("traite un appel qui lève (réseau, délai) comme un échec, à retenter après une minute", async () => {
    let now = NOW;
    const fetcher = vi.fn(async (): Promise<Response> => { throw new DOMException("trop long", "TimeoutError"); });
    const relay = createBisonRelay({ url: "https://bison.example/content.xml", fetcher, now: () => now });
    expect(await relay.read()).toEqual({ status: "failed" });
    now += 61_000;
    expect(await relay.read()).toEqual({ status: "failed" });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("dit l'échec, et ne le garde qu'une minute", async () => {
    let now = NOW;
    const fetcher = vi.fn(async () => new Response("panne", { status: 503 }));
    const relay = createBisonRelay({ url: "https://bison.example/content.xml", fetcher, now: () => now });
    expect(await relay.read()).toEqual({ status: "failed" });
    now += 61_000;
    await relay.read();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

describe("lecture des sources", () => {
  const providers = { bison: { enabled: true, url: "x" }, ign: { enabled: true, url: "https://wfs.example/wfs" }, bolzano: { enabled: true, url: "https://open.example/v1/Announcement" } };
  const reply = (url: string) => {
    if (url.startsWith("/api/routes/bison")) return Response.json({ status: "ok", publishedAt: NOW, events: [] });
    if (url.startsWith("https://wfs.example")) return new Response("panne", { status: 500 });
    return new Response(file("bolzano.json"));
  };

  it("n'envoie aucun point à AlpiSafe et ne demande que les sources du secteur", async () => {
    const urls: string[] = [];
    const roads = createRoads({ providers, now: () => NOW, fetcher: async (url) => { urls.push(url); return reply(url); } });
    const answer = await roads.find({ lat: 45.0458, lng: 6.405 });
    expect(urls.filter((url) => url.startsWith("/api"))).toEqual(["/api/routes/bison"]);
    expect(urls.some((url) => url.startsWith("https://open.example"))).toBe(false);
    expect(answer.bolzano).toBeNull();
    // La panne d'une source n'efface pas l'autre.
    expect(answer.bison).toMatchObject({ status: "ok" });
    expect(answer.ign).toEqual({ status: "failed" });
  });

  it("une requête qui lève (hors ligne, CORS, délai) n'efface pas les autres", async () => {
    const roads = createRoads({ providers, now: () => NOW, fetcher: async (url) => {
      if (url.startsWith("https://wfs.example")) throw new DOMException("trop long", "TimeoutError");
      return reply(url);
    } });
    const answer = await roads.find({ lat: 45.0458, lng: 6.405 });
    expect(answer.bison).toMatchObject({ status: "ok" });
    expect(answer.ign).toEqual({ status: "failed" });
  });

  it("hors de France, ne demande que la province de Bolzano et le fichier du site", async () => {
    const urls: string[] = [];
    const roads = createRoads({ providers, now: () => NOW, fetcher: async (url) => { urls.push(url); return reply(url); } });
    const answer = await roads.find({ lat: 46.5, lng: 11.35 });
    expect(urls.map((url) => url.split("?")[0]).sort()).toEqual(["/data/cols/cols-osm.json", "https://open.example/v1/Announcement"]);
    expect(answer).toMatchObject({ bison: null, ign: null, bolzano: { status: "ok" } });
  });

  it("une source coupée n'est pas appelée", async () => {
    const fetcher = vi.fn(async (url: string) => reply(url));
    const off = { enabled: false, url: "" };
    const roads = createRoads({ providers: { bison: off, ign: off, bolzano: off }, fetcher });
    expect(await roads.find({ lat: 45.0458, lng: 6.405 })).toEqual({ bison: null, ign: null, bolzano: null, navarre: null, osm: null });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
