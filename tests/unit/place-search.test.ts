import { describe, expect, it, vi } from "vitest";
import { searchPlaces } from "@/lib/place-search";

const providers = { ign: { enabled: true, url: "https://ign.exemple.test" }, osm: { enabled: false, url: "https://osm.exemple.test" } };
const answer = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status }));
const found = { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: [6.4, 45.06] }, properties: { toponym: "Col Fictif", category: ["col"] } }] };

describe("searchPlaces", () => {
  it("rend les lieux trouvés, sans témoin ni référent envoyé au fournisseur", async () => {
    const fetcher = answer(200, found);
    const result = await searchPlaces("ign", "col fictif", { providers, fetcher });
    expect(result).toEqual({ status: "ok", places: [expect.objectContaining({ name: "Col Fictif" })] });
    expect(fetcher).toHaveBeenCalledWith(expect.stringContaining("https://ign.exemple.test/search?"), expect.objectContaining({ credentials: "omit", referrerPolicy: "origin" }));
  });
  it("distingue un service saturé d'un service injoignable ou incompréhensible", async () => {
    expect(await searchPlaces("ign", "col", { providers, fetcher: answer(429, {}) })).toEqual({ status: "busy" });
    expect(await searchPlaces("ign", "col", { providers, fetcher: answer(503, {}) })).toEqual({ status: "failed" });
    expect(await searchPlaces("ign", "col", { providers, fetcher: answer(200, { oups: true }) })).toEqual({ status: "failed" });
    expect(await searchPlaces("ign", "col", { providers, fetcher: vi.fn(async () => Promise.reject(new TypeError("réseau"))) })).toEqual({ status: "failed" });
  });
  it("n'envoie rien vers un fournisseur coupé", async () => {
    const fetcher = answer(200, found);
    expect(await searchPlaces("osm", "col", { providers, fetcher })).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("abandonne après le délai", async () => {
    const fetcher = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => init!.signal!.addEventListener("abort", () => reject(new Error("abandon")))));
    expect(await searchPlaces("ign", "col", { providers, fetcher, timeoutMs: 20 })).toEqual({ status: "failed" });
  });
});
