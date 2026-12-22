import { afterEach, describe, expect, it, vi } from "vitest";
import { createOsmSource, overpassRequest } from "@/lib/osm-server";
import { GET } from "@/app/api/osm/route";
import { osmSource } from "@/lib/osm-server";

const ok = (body: unknown = { elements: [] }) => Response.json(body);
const noWait = async () => {};
const make = (replies: Array<Response | Error>, extra: Partial<Parameters<typeof createOsmSource>[0]> = {}) => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const next = replies.shift() ?? ok();
    if (next instanceof Error) throw next;
    return next;
  });
  return { calls, fetcher, source: createOsmSource({ url: "https://overpass.exemple.test/api", userAgent: "AlpiSafe (+https://alpisafe.exemple.test)", fetcher, wait: noWait, ...extra }) };
};
const bbox = [6.4, 45, 6.5, 45.1] as [number, number, number, number];

describe("source Overpass côté serveur", () => {
  it("envoie un User-Agent qui nomme l'application et son site, sans cookie ni adresse e-mail", async () => {
    const { calls, source } = make([ok()]);
    await source.ask({ kind: "routes", bbox, activity: "" });
    const init = calls[0].init!;
    expect(init.headers).toMatchObject({ "user-agent": "AlpiSafe (+https://alpisafe.exemple.test)" });
    expect(JSON.stringify(init.headers)).not.toMatch(/@|cookie/i);
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(calls[0].url.startsWith("https://overpass.exemple.test/api?data=")).toBe(true);
  });

  it("construit lui-même la requête de chaque type", async () => {
    const { calls, source } = make([]);
    await source.ask({ kind: "routes", bbox, activity: "vtt" });
    await source.ask({ kind: "routes", bbox, activity: "", id: 42 });
    await source.ask({ kind: "refuge-opening", lat: 45.1, lng: 6.2 });
    await source.ask({ kind: "parkings", lat: 45.2, lng: 6.3 });
    await source.ask({ kind: "ski", bbox });
    const queries = calls.map((call) => decodeURIComponent(call.url.split("?data=")[1].replaceAll("+", " ")));
    expect(queries[0]).toContain("^(mtb)$");
    expect(queries[1]).toContain("relation(42)");
    expect(queries[2]).toContain("alpine_hut");
    expect(queries[3]).toContain('"amenity"="parking"');
    expect(queries[4]).toContain("winter_sports");
  });

  it.each([502, 429, 503, 504])("%i : une seule nouvelle tentative, après 2 s, puis la réponse", async (code) => {
    const wait = vi.fn(async () => {});
    const { calls, source } = make([new Response("x", { status: code }), ok({ elements: [{ type: "relation" }] })], { wait });
    expect(await source.ask({ kind: "routes", bbox, activity: "" })).toEqual({ status: "ok", data: { elements: [{ type: "relation" }] } });
    expect(calls).toHaveLength(2);
    expect(wait).toHaveBeenCalledWith(2000);
  });

  it("« occupé » après deux 502, sans troisième essai", async () => {
    const { calls, source } = make([new Response("x", { status: 502 }), new Response("x", { status: 502 }), ok()]);
    expect(await source.ask({ kind: "ski", bbox })).toEqual({ status: "busy" });
    expect(calls).toHaveLength(2);
  });

  it("autre refus (406) : échec, sans nouvelle tentative ; réseau coupé : échec", async () => {
    const refused = make([new Response("x", { status: 406 })]);
    expect(await refused.source.ask({ kind: "ski", bbox })).toEqual({ status: "failed" });
    expect(refused.calls).toHaveLength(1);
    const down = make([new TypeError("réseau")]);
    expect(await down.source.ask({ kind: "parkings", lat: 45, lng: 6 })).toEqual({ status: "failed" });
  });

  it("réponse hors délai d'Overpass (200 avec remark) : occupé", async () => {
    const { source } = make([ok({ elements: [], remark: "runtime error: Query timed out" })]);
    expect(await source.ask({ kind: "parkings", lat: 45, lng: 6 })).toEqual({ status: "busy" });
  });

  it("garde les réponses réussies, jamais les erreurs", async () => {
    let time = 0;
    const { calls, source } = make([ok(), ok(), new Response("x", { status: 406 }), ok()], { now: () => time });
    await source.ask({ kind: "ski", bbox });
    await source.ask({ kind: "ski", bbox });
    expect(calls).toHaveLength(1);
    time += 16 * 60_000;
    await source.ask({ kind: "ski", bbox });
    expect(calls).toHaveLength(2);
    const other = [6.6, 45, 6.7, 45.1] as typeof bbox;
    expect((await source.ask({ kind: "ski", bbox: other })).status).toBe("failed");
    expect((await source.ask({ kind: "ski", bbox: other })).status).toBe("ok");
    expect(calls).toHaveLength(4);
  });

  it("« off » : échec sans rien demander", async () => {
    const { calls, source } = make([], { url: "off" });
    expect(await source.ask({ kind: "ski", bbox })).toEqual({ status: "failed" });
    expect(calls).toHaveLength(0);
  });

  it("ne journalise aucune coordonnée", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { source } = make([new Response("x", { status: 502 }), new Response("x", { status: 502 }), new TypeError("réseau 45.1234")]);
    await source.ask({ kind: "parkings", lat: 45.1234, lng: 6.5678 });
    await source.ask({ kind: "parkings", lat: 45.9, lng: 6.9 });
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/45\.1234|6\.5678|45\.9|6\.9/);
    warn.mockRestore();
  });
});

describe("overpassRequest : paramètres reçus", () => {
  const params = (query: string) => new URL(`https://x.test/api/osm?${query}`).searchParams;
  it("accepte des paramètres valides", () => {
    expect(overpassRequest(params("kind=routes&bbox=6.4,45,6.5,45.1&activity=vtt"))).toEqual({ kind: "routes", bbox, activity: "vtt" });
    expect(overpassRequest(params("kind=routes&bbox=6.4,45,6.5,45.1&id=42"))).toEqual({ kind: "routes", bbox, activity: "", id: 42 });
    expect(overpassRequest(params("kind=ski&bbox=6.4,45,6.5,45.1"))).toEqual({ kind: "ski", bbox });
    expect(overpassRequest(params("kind=parkings&lat=45.2&lng=6.3"))).toEqual({ kind: "parkings", lat: 45.2, lng: 6.3 });
    expect(overpassRequest(params("kind=refuge-opening&lat=45.2&lng=6.3"))).toEqual({ kind: "refuge-opening", lat: 45.2, lng: 6.3 });
  });
  it.each([
    "", "kind=libre", "kind=routes", "kind=routes&bbox=6,45,7", "kind=routes&bbox=0,40,5,50", "kind=ski&bbox=7,45,6,46",
    "kind=routes&bbox=6.4,45,6.5,45.1&activity=parapente", "kind=routes&bbox=6.4,45,6.5,45.1&activity=alpinisme", "kind=routes&bbox=6.4,45,6.5,45.1&id=0",
    "kind=routes&bbox=6.4,45,6.5,45.1&id=12a", "kind=parkings", "kind=parkings&lat=91&lng=6", "kind=parkings&lat=45&lng=181", "kind=parkings&lat=a&lng=6",
    "kind=refuge-opening&lat=45", "kind=ski&data=node(1)",
  ])("refuse « %s »", (query) => {
    expect(overpassRequest(params(query))).toBeNull();
  });
});

describe("route /api/osm", () => {
  afterEach(() => vi.restoreAllMocks());
  const ask = (query: string) => GET(new Request(`https://alpisafe.exemple.test/api/osm?${query}`));

  it("refuse un paramètre hors bornes sans rien demander à Overpass", async () => {
    const spy = vi.spyOn(osmSource, "ask");
    for (const query of ["", "kind=libre", "kind=ski&bbox=0,40,5,50", "kind=parkings&lat=200&lng=0"]) {
      const response = await ask(query);
      expect(response.status, query).toBe(400);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
    expect(spy).not.toHaveBeenCalled();
  });

  it("200 avec un cache court, 429 occupé et 502 en échec sans cache", async () => {
    vi.spyOn(osmSource, "ask")
      .mockResolvedValueOnce({ status: "ok", data: { elements: [] } })
      .mockResolvedValueOnce({ status: "busy" })
      .mockResolvedValueOnce({ status: "failed" });
    const good = await ask("kind=ski&bbox=6.4,45,6.5,45.1");
    expect(good.status).toBe(200);
    expect(await good.json()).toEqual({ status: "ok", data: { elements: [] } });
    expect(good.headers.get("cache-control")).toMatch(/s-maxage=\d+/);
    const busy = await ask("kind=ski&bbox=6.4,45,6.5,45.1");
    expect(busy.status).toBe(429);
    expect(busy.headers.get("cache-control")).toBe("no-store");
    const failed = await ask("kind=ski&bbox=6.4,45,6.5,45.1");
    expect(failed.status).toBe(502);
    expect(failed.headers.get("cache-control")).toBe("no-store");
  });
});
