import { afterEach, describe, expect, it, vi } from "vitest";
import { createOsmSource, overpassRequest } from "@/shared/osm/osm-server";
import { GET } from "@/app/api/osm/route";
import { osmSource } from "@/shared/osm/osm-server";

const stamp = { osm3s: { timestamp_osm_base: "2026-12-21T21:22:51Z" } };
const ok = (body: unknown = { ...stamp, elements: [] }) => Response.json(body);
const noWait = async () => {};
const make = (replies: Array<Response | Error>, extra: Partial<Parameters<typeof createOsmSource>[0]> = {}) => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const next = replies.shift() ?? ok();
    if (next instanceof Error) throw next;
    return next;
  });
  return { calls, fetcher, source: createOsmSource({ url: "https://overpass.exemple.test/api", userAgent: "AlpiSafe (+https://alpisafe.exemple.test)", referer: "https://alpisafe.exemple.test", fetcher, wait: noWait, ...extra }) };
};
const bbox = [6.4, 45, 6.5, 45.1] as [number, number, number, number];

describe("source Overpass côté serveur", () => {
  it("envoie en POST un User-Agent qui nomme l'application et son site, sans cookie ni adresse e-mail", async () => {
    const { calls, source } = make([ok()]);
    await source.ask({ kind: "routes", bbox, activity: "" });
    const init = calls[0].init!;
    expect(init.headers).toMatchObject({ "user-agent": "AlpiSafe (+https://alpisafe.exemple.test)", referer: "https://alpisafe.exemple.test", accept: "*/*" });
    expect(JSON.stringify(init.headers)).not.toMatch(/@|cookie/i);
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(calls[0].url).toBe("https://overpass.exemple.test/api");
    expect(init.method).toBe("POST");
  });

  it("construit lui-même la requête de chaque type", async () => {
    const { calls, source } = make([]);
    await source.ask({ kind: "routes", bbox, activity: "vtt" });
    await source.ask({ kind: "routes", bbox, activity: "", id: 42 });
    await source.ask({ kind: "refuge-opening", lat: 45.1, lng: 6.2 });
    await source.ask({ kind: "parkings", lat: 45.2, lng: 6.3 });
    await source.ask({ kind: "ski", bbox });
    const queries = calls.map((call) => (call.init!.body as URLSearchParams).get("data"));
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

describe("instances de secours", () => {
  const fallbacks = ["https://b.exemple.test/api", "https://c.exemple.test/api"];
  const first = "https://overpass.exemple.test/api";
  const found = { ...stamp, elements: [{ type: "way" }] };
  const empty = { ...stamp, elements: [] };
  const status = (code: number) => new Response("x", { status: code });
  const urls = (calls: Array<{ url: string }>) => calls.map((call) => call.url);
  const ski = { kind: "ski", bbox } as const;

  it("la première qui répond suffit", async () => {
    const { calls, source } = make([ok(found)], { fallbacks });
    expect(await source.ask(ski)).toEqual({ status: "ok", data: found });
    expect(urls(calls)).toEqual([first]);
  });

  it.each([
    ["refus 406", status(406)],
    ["panne 502", status(502)],
    ["réseau coupé", new TypeError("réseau")],
    ["page d'erreur en 200", new Response("<html>runtime error: open64</html>")],
    ["réponse sans liste", Response.json({})],
    ["base vide, sans date de données", Response.json({ elements: [] })],
    ["hors délai d'Overpass", Response.json({ ...stamp, elements: [], remark: "runtime error: Query timed out" })],
  ])("%s : la suivante, tout de suite", async (_, reply) => {
    const wait = vi.fn(async () => {});
    const { calls, source } = make([reply, ok(found)], { fallbacks, wait });
    expect(await source.ask(ski)).toEqual({ status: "ok", data: found });
    expect(urls(calls)).toEqual([first, fallbacks[0]]);
    expect(wait).not.toHaveBeenCalled();
  });

  it("zone vide : confirmée par une seconde instance, pas plus", async () => {
    const { calls, source } = make([ok(empty), ok(empty), ok(found)], { fallbacks });
    expect(await source.ask(ski)).toEqual({ status: "ok", data: empty });
    expect(calls).toHaveLength(2);
  });

  it("vide chez l'une, des éléments chez la suivante : les éléments", async () => {
    const { source } = make([ok(empty), ok(found)], { fallbacks });
    expect(await source.ask(ski)).toEqual({ status: "ok", data: found });
  });

  it("vide datée et les autres en panne : la zone vide, sans nouvelle tentative", async () => {
    const { calls, source } = make([ok(empty), status(502), new TypeError("réseau")], { fallbacks });
    expect(await source.ask(ski)).toEqual({ status: "ok", data: empty });
    expect(calls).toHaveLength(3);
  });

  it("toutes surchargées : un second tour après 2 s, dans l'ordre, puis « occupé »", async () => {
    const wait = vi.fn(async () => {});
    const { calls, source } = make(Array.from({ length: 6 }, () => status(504)), { fallbacks, wait });
    expect(await source.ask(ski)).toEqual({ status: "busy" });
    expect(urls(calls)).toEqual([first, ...fallbacks, first, ...fallbacks]);
    expect(wait).toHaveBeenCalledExactlyOnceWith(2000);
  });

  it("toutes refusent : échec", async () => {
    const { calls, source } = make([status(406), status(406), status(406)], { fallbacks });
    expect(await source.ask(ski)).toEqual({ status: "failed" });
    expect(calls).toHaveLength(3);
  });

  it("délai total borné : chaque essai reçoit au plus ce qui reste, puis plus rien n'est demandé", async () => {
    let time = 0;
    const given: number[] = [];
    const timeout = vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => (given.push(ms), new AbortController().signal));
    const fetcher = vi.fn(async () => {
      time += given.at(-1)!;
      throw new DOMException("délai", "TimeoutError");
    });
    const many = [...fallbacks, "https://d.exemple.test/api", "https://e.exemple.test/api"];
    const source = createOsmSource({ url: first, fallbacks: many, userAgent: "a", referer: "b", fetcher, now: () => time, wait: noWait });
    expect(await source.ask(ski)).toEqual({ status: "failed" });
    timeout.mockRestore();
    expect(given).toEqual([18_000, 18_000, 4_000]);
    expect(time).toBe(40_000);
  });

  it("ne journalise que le nom de l'instance, jamais une coordonnée", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { source } = make([status(406), new TypeError("réseau 45.1234"), Response.json({})], { fallbacks });
    await source.ask({ kind: "parkings", lat: 45.1234, lng: 6.5678 });
    const said = JSON.stringify(warn.mock.calls);
    expect(said).toContain("b.exemple.test");
    expect(said).not.toMatch(/45\.1234|6\.5678|\?/);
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
