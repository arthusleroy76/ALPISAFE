import { describe, expect, it } from "vitest";
import { askedPoint, isOld, parseWebcams, webcamsNear, windyUrl, type WebcamsAnswer } from "@/features/webcams/logique/webcams";
import { createWebcamSource } from "@/features/webcams/donnees/webcams-server";

/** Webcam inventée, à la forme documentée par Windy : aucune ne correspond à un lieu réel. */
const cam = (id: number, properties: Record<string, unknown> = {}) => ({
  webcamId: id, title: `Webcam Fictive ${id}`, status: "active", lastUpdatedOn: "2026-11-30T10:00:00.000Z",
  images: { current: { preview: `https://imgproxy.windy.com/fictive/${id}.jpg?token=x` } },
  location: { latitude: 45.9, longitude: 6.9, city: "Ville Fictive", region: "Région", country: "France" },
  urls: { detail: `https://www.windy.com/webcams/${id}` },
  ...properties,
});

describe("point demandé", () => {
  it("est arrondi au centième de degré", () => {
    expect(askedPoint("45.86789", "6.90321")).toEqual({ lat: 45.87, lng: 6.9 });
  });
  it("accepte les Pyrénées françaises et l'Andorre", () => {
    expect(askedPoint("42.774", "-0.147")).toEqual({ lat: 42.77, lng: -0.15 });
    expect(askedPoint("42.51", "1.52")).toEqual({ lat: 42.51, lng: 1.52 });
  });
  it("refuse ce qui n'est ni dans l'arc alpin ni dans les Pyrénées", () => {
    for (const [lat, lng] of [["", ""], ["abc", "6"], ["48.9", "2.35"], ["45", "20"], ["44", "2"], ["40.4", "-3.7"], [null, null]]) expect(askedPoint(lat, lng)).toBeNull();
  });
  it("demande 15 km autour, avec images, lieu et adresses", () => {
    const url = new URL(windyUrl("https://api.windy.com", { lat: 45.87, lng: 6.9 }));
    expect(url.pathname).toBe("/webcams/api/v3/webcams");
    expect(Object.fromEntries(url.searchParams)).toEqual({ nearby: "45.87,6.9,15", include: "images,location,urls", limit: "20", lang: "fr" });
  });
});

describe("lecture de la réponse", () => {
  it("garde titre, commune, image, page et date", () => {
    expect(parseWebcams({ total: 1, webcams: [cam(1)] })).toEqual({
      total: 1,
      webcams: [{ id: 1, title: "Webcam Fictive 1", place: "Ville Fictive", lat: 45.9, lng: 6.9, image: "https://imgproxy.windy.com/fictive/1.jpg?token=x", page: "https://www.windy.com/webcams/1", updatedAt: Date.parse("2026-11-30T10:00:00.000Z") }],
    });
  });
  it("écarte les webcams inactives, sans position, ou dont l'image ou la page ne viennent pas de Windy", () => {
    const rejected = [
      cam(2, { status: "inactive" }), cam(3, { location: {} }), cam(4, { images: { current: { preview: "https://ailleurs.test/a.jpg" } } }),
      cam(5, { urls: { detail: "javascript:alert(1)" } }), cam(6, { urls: { detail: "https://windy.com.ailleurs.test/6" } }), cam(7, { title: " " }),
    ];
    expect(parseWebcams({ total: 6, webcams: rejected })!.webcams).toEqual([]);
  });
  it("une date illisible reste inconnue", () => {
    expect(parseWebcams({ total: 1, webcams: [cam(1, { lastUpdatedOn: "hier" })] })!.webcams[0].updatedAt).toBeNull();
  });
  it("refuse une réponse d'une autre forme", () => {
    expect(parseWebcams({ message: "non" })).toBeNull();
    expect(parseWebcams(null)).toBeNull();
  });
  it("dit une image ancienne au-delà de 3 heures, ou sans date", () => {
    const now = Date.parse("2026-11-30T13:00:00.000Z");
    expect(isOld(now - 3 * 3_600_000, now)).toBe(false);
    expect(isOld(now - 3 * 3_600_000 - 1, now)).toBe(true);
    expect(isOld(null, now)).toBe(true);
  });
  it("classe au plus près du point", () => {
    const list = parseWebcams({ total: 2, webcams: [cam(1, { location: { latitude: 45.95, longitude: 6.9 } }), cam(2)] })!.webcams;
    const near = webcamsNear(list, { lat: 45.9, lng: 6.9 });
    expect(near.map((webcam) => webcam.id)).toEqual([2, 1]);
    expect(near[1].distanceM).toBeGreaterThan(5000);
  });
});

describe("relais du serveur", () => {
  const point = { lat: 45.87, lng: 6.9 };
  const setup = (options: { key?: string; responses?: Array<() => Response> } = {}) => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    let time = 0;
    const responses = options.responses ?? [() => Response.json({ total: 1, webcams: [cam(1)] })];
    const read = createWebcamSource({
      key: options.key ?? "cle-fictive", now: () => time,
      fetcher: async (url, init) => { calls.push({ url, init }); return responses[Math.min(calls.length, responses.length) - 1](); },
    });
    return { read, calls, wait: (ms: number) => { time += ms; } };
  };

  it("porte la clé en en-tête, jamais dans l'adresse ni dans la réponse", async () => {
    const { read, calls } = setup();
    const answer = await read(point);
    expect(answer).toMatchObject({ status: "ok", total: 1 });
    expect(new Headers(calls[0].init?.headers).get("x-windy-api-key")).toBe("cle-fictive");
    expect(calls[0].url).not.toContain("cle-fictive");
    expect(JSON.stringify(answer)).not.toContain("cle-fictive");
  });
  it("garde la réponse cinq minutes, pas davantage : les adresses d'images expirent", async () => {
    const { read, calls, wait } = setup();
    await read(point);
    wait(5 * 60_000 - 1);
    await read(point);
    expect(calls).toHaveLength(1);
    wait(1);
    await read(point);
    expect(calls).toHaveLength(2);
  });
  it("ne retient pas un échec", async () => {
    const { read, calls } = setup({ responses: [() => new Response("", { status: 401 }), () => Response.json({ total: 0, webcams: [] })] });
    expect(await read(point)).toEqual({ status: "failed" } satisfies WebcamsAnswer);
    expect(await read(point)).toMatchObject({ status: "ok", webcams: [] });
    expect(calls).toHaveLength(2);
  });
  it("limite les demandes envoyées à Windy à trente par minute", async () => {
    const { read, calls, wait } = setup();
    for (let i = 0; i < 30; i += 1) await read({ lat: 45 + i / 100, lng: 6.9 });
    expect(await read({ lat: 46.5, lng: 6.9 })).toEqual({ status: "busy" });
    expect(calls).toHaveLength(30);
    wait(60_000);
    expect(await read({ lat: 46.5, lng: 6.9 })).toMatchObject({ status: "ok" });
  });
  it("sans clé, rien ne part", async () => {
    const { read, calls } = setup({ key: "" });
    expect(await read(point)).toEqual({ status: "failed" });
    expect(calls).toHaveLength(0);
  });
});
