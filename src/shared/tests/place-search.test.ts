import { describe, expect, it, vi } from "vitest";
import { searchPlaces } from "@/shared/recherche-lieux/place-search";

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

  const named = (name: string) => ({ type: "FeatureCollection", features: [{ ...found.features[0], properties: { toponym: name, category: ["col"] } }] });
  /** Répond par zone, d'après les départements demandés. Sans Corse donnée, elle ne trouve rien. */
  const nothing = () => new Response(JSON.stringify({ type: "FeatureCollection", features: [] }));
  const split = (alpes: () => Response, pyrenees: () => Response, corse: () => Response = nothing) =>
    vi.fn(async (url: string) => {
      const departments = new URL(url).searchParams.get("depcode")!;
      return departments.startsWith("2A") ? corse() : departments.startsWith("09") ? pyrenees() : alpes();
    });
  const ok = (name: string) => () => new Response(JSON.stringify(named(name)));
  const down = (status: number) => () => new Response("{}", { status });

  it("demande les trois zones et réunit les réponses", async () => {
    const fetcher = split(ok("Col Alpin"), ok("Col Pyrénéen"));
    const result = await searchPlaces("ign", "col", { providers, fetcher });
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(result).toEqual({ status: "ok", places: [expect.objectContaining({ name: "Col Alpin" }), expect.objectContaining({ name: "Col Pyrénéen" })] });
  });
  it("garde les résultats d'un massif quand l'autre ne répond pas, et dit lequel manque", async () => {
    expect(await searchPlaces("ign", "col", { providers, fetcher: split(ok("Col Alpin"), down(503)) })).toEqual({ status: "ok", places: [expect.objectContaining({ name: "Col Alpin" })], missing: "pyrenees" });
    expect(await searchPlaces("ign", "col", { providers, fetcher: split(down(429), ok("Col Pyrénéen")) })).toEqual({ status: "ok", places: [expect.objectContaining({ name: "Col Pyrénéen" })], missing: "alpes" });
  });
  it("ne fait pas passer une panne partielle pour « rien trouvé »", async () => {
    const empty = () => new Response(JSON.stringify({ type: "FeatureCollection", features: [] }));
    expect(await searchPlaces("ign", "col", { providers, fetcher: split(empty, down(503)) })).toEqual({ status: "failed" });
    expect(await searchPlaces("ign", "col", { providers, fetcher: split(down(429), empty) })).toEqual({ status: "busy" });
    expect(await searchPlaces("ign", "col", { providers, fetcher: split(empty, empty) })).toEqual({ status: "ok", places: [] });
  });
});
