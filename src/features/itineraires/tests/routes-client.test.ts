import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { areaAround } from "@/shared/geo/geo";
import { createRoutes } from "@/features/itineraires/donnees/routes";

const fixture = (name: string) => JSON.parse(readFileSync(`tests/fixtures/routes/${name}`, "utf8"));
const provider = { c2c: { enabled: true, url: "https://api.example.org" }, osm: { enabled: true, url: "https://overpass.example.org/api/interpreter" }, ch: { enabled: false, url: "off" } };
const center = { lat: 45.9, lng: 6.9 };
const area = areaAround(center);

const c2cRoute = { source: "c2c", id: 11, name: "Itinéraire fictif", activities: ["hiking"], grades: [], heightDiffUp: null, elevationMax: null, hasGeometry: true, bbox: null, at: { lat: 45.9, lon: 6.9 } };
const relay = (status: string, httpStatus: number) =>
  Response.json(status === "ok" ? { status, routes: [c2cRoute] } : { status }, { status: httpStatus });
/** Le relais d'Overpass rend la réponse brute sous `data`. */
const osmOk = (data: unknown) => Response.json({ status: "ok", data });
const osmRelay = (status: "busy" | "failed") => Response.json({ status }, { status: status === "busy" ? 429 : 502 });
const overpassList = () => osmOk(fixture("overpass-liste.json"));

/** Un faux réseau : répond selon l'adresse, et note les appels. */
const network = (c2c: () => Response | Promise<Response>, osm: () => Response | Promise<Response>) => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetcher = async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return url.startsWith("/api/itineraires/c2c") ? c2c() : osm();
  };
  return { calls, fetcher };
};
const c2cCalls = <T extends { url: string }>(calls: T[]) => calls.filter((call) => call.url.startsWith("/api/itineraires"));
const osmCalls = <T extends { url: string }>(calls: T[]) => calls.filter((call) => call.url.startsWith("/api/osm"));

describe("client des itinéraires en ligne", () => {
  it("n'appelle pas Overpass pour l'alpinisme", async () => {
    const { calls, fetcher } = network(() => relay("ok", 200), overpassList);
    const list = await createRoutes({ provider, fetcher }).list(center, "alpinisme");
    expect(osmCalls(calls)).toHaveLength(0);
    expect(c2cCalls(calls)).toHaveLength(1);
    expect(list.missing).toEqual([]);
    expect(list.busy).toEqual([]);
    expect(list.routes.map((route) => route.id)).toEqual([11]);
  });

  it("demande les circuits VTT à Overpass pour le VTT, et rien pour l'alpinisme", async () => {
    const vtt = network(() => relay("ok", 200), overpassList);
    await createRoutes({ provider, fetcher: vtt.fetcher }).list(center, "vtt");
    expect(osmCalls(vtt.calls)).toHaveLength(1);
    const asked = new URL(osmCalls(vtt.calls)[0].url, "https://alpisafe.test").searchParams;
    expect([asked.get("kind"), asked.get("activity")]).toEqual(["routes", "vtt"]);
    expect(new URL(c2cCalls(vtt.calls)[0].url, "https://alpisafe.test").searchParams.get("activity")).toBe("vtt");
    const ski = network(() => relay("ok", 200), overpassList);
    await createRoutes({ provider, fetcher: ski.fetcher }).list(center, "alpinisme");
    expect(osmCalls(ski.calls)).toHaveLength(0);
  });

  it("appelle les deux sources sans activité, et mêle les listes par distance", async () => {
    const { calls, fetcher } = network(() => relay("ok", 200), overpassList);
    const list = await createRoutes({ provider, fetcher, now: () => 42 }).list(center, "");
    expect(c2cCalls(calls)).toHaveLength(1);
    expect(osmCalls(calls)).toHaveLength(1);
    expect(list.askedAt).toBe(42);
    expect(list.routes.some((route) => route.source === "osm")).toBe(true);
    expect(list.routes.some((route) => route.source === "c2c")).toBe(true);
    // Les relais sont sur le même site : ses cookies seulement (la protection d'accès de Vercel en dépend). Plus aucun appel direct à Overpass.
    for (const call of c2cCalls(calls)) expect(call.init).toMatchObject({ credentials: "same-origin" });
    for (const call of osmCalls(calls)) expect(call.init).toMatchObject({ credentials: "same-origin" });
  });

  it("arrondit la zone vers l'extérieur au millième de degré, pour les deux sources", async () => {
    const { calls, fetcher } = network(() => relay("ok", 200), overpassList);
    await createRoutes({ provider, fetcher }).list(center, "");
    const [west, south, east, north] = new URL(calls[0].url, "https://alpisafe.test").searchParams.get("bbox")!.split(",").map(Number);
    const [w, s, e, n] = area.bbox;
    expect(west).toBeLessThanOrEqual(w);
    expect(south).toBeLessThanOrEqual(s);
    expect(east).toBeGreaterThanOrEqual(e);
    expect(north).toBeGreaterThanOrEqual(n);
    for (const value of [west, south, east, north]) expect(Math.abs(value * 1000 - Math.round(value * 1000))).toBeLessThan(1e-6);
    expect(west).toBeGreaterThan(w - 0.001);
    expect(north).toBeLessThan(n + 0.001);
    expect(calls[0].url).toContain(`bbox=${west}%2C${south}%2C${east}%2C${north}`);
    expect(new URL(osmCalls(calls)[0].url, "https://alpisafe.test").searchParams.get("bbox")).toBe(`${west},${south},${east},${north}`);
  });

  it.each([429, 502, 503, 504])("Overpass en %i : itinéraires camptocamp et osm « occupé »", async (code) => {
    const { fetcher } = network(() => relay("ok", 200), () => Response.json({ status: "busy" }, { status: code }));
    const list = await createRoutes({ provider, fetcher }).list(center, "");
    expect(list.routes.map((route) => route.source)).toEqual(["c2c"]);
    expect(list.busy).toEqual(["osm"]);
    expect(list.missing).toEqual([]);
  });

  it("le relais occupé est signalé occupé", async () => {
    const { fetcher } = network(() => relay("busy", 429), overpassList);
    const list = await createRoutes({ provider, fetcher }).list(center, "");
    expect(list.busy).toEqual(["c2c"]);
    expect(list.missing).toEqual([]);
    expect(list.routes.every((route) => route.source === "osm")).toBe(true);
  });

  it("camptocamp injoignable : OSM seul, camptocamp manquant", async () => {
    const { fetcher } = network(() => { throw new TypeError("réseau"); }, overpassList);
    const list = await createRoutes({ provider, fetcher }).list(center, "");
    expect(list.missing).toEqual(["c2c"]);
    expect(list.routes.length).toBeGreaterThan(0);
    expect(list.routes.every((route) => route.source === "osm")).toBe(true);
  });

  it("deux sources en échec : aucune liste inventée", async () => {
    const { fetcher } = network(() => relay("failed", 502), () => { throw new TypeError("réseau"); });
    const list = await createRoutes({ provider, fetcher }).list(center, "");
    expect(list.routes).toEqual([]);
    expect(list.missing).toEqual(["c2c", "osm"]);
    expect(list.busy).toEqual([]);
  });

  it("une réponse illisible est une source manquante", async () => {
    const { fetcher } = network(() => new Response("pas du json"), () => Response.json({}));
    const list = await createRoutes({ provider, fetcher }).list(center, "");
    expect(list.missing).toEqual(["c2c", "osm"]);
  });

  it("un fournisseur coupé n'est ni appelé ni manquant", async () => {
    const { calls, fetcher } = network(() => relay("ok", 200), overpassList);
    const list = await createRoutes({ provider: { ...provider, osm: { enabled: false, url: "" } }, fetcher }).list(center, "");
    expect(osmCalls(calls)).toHaveLength(0);
    expect(list.missing).toEqual([]);
    expect(list.busy).toEqual([]);
    const off = network(() => relay("ok", 200), overpassList);
    const none = await createRoutes({ provider: { c2c: { enabled: false, url: "" }, osm: { enabled: false, url: "" }, ch: { enabled: false, url: "" } }, fetcher: off.fetcher }).list(center, "");
    expect(off.calls).toHaveLength(0);
    expect(none).toMatchObject({ routes: [], missing: [], busy: [] });
  });

  it("un second list identique ne refait aucun appel, mais un échec n'est pas gardé", async () => {
    const { calls, fetcher } = network(() => relay("ok", 200), overpassList);
    const routes = createRoutes({ provider, fetcher });
    await routes.list(center, "");
    await routes.list(center, "");
    expect(calls).toHaveLength(2);
    const failing = network(() => relay("failed", 502), () => new Response("", { status: 503 }));
    const again = createRoutes({ provider, fetcher: failing.fetcher });
    await again.list(center, "");
    await again.list(center, "");
    expect(failing.calls).toHaveLength(4);
  });

  it("Overpass hors délai (200, remark, rien) : osm « occupé », et la réponse n'est pas gardée", async () => {
    const { calls, fetcher } = network(() => relay("ok", 200), () => osmRelay("busy"));
    const routes = createRoutes({ provider, fetcher });
    const list = await routes.list(center, "");
    expect(list.busy).toEqual(["osm"]);
    expect(list.missing).toEqual([]);
    expect(list.routes.map((route) => route.source)).toEqual(["c2c"]);
    await routes.list(center, "");
    expect(osmCalls(calls)).toHaveLength(2);
  });

  it("une source qui ne répond pas dans le délai est manquante, l'autre reste", async () => {
    const silent = (init?: RequestInit) =>
      new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal!.reason)));
    const calls: string[] = [];
    const fetcher = async (url: string, init?: RequestInit) => {
      calls.push(url);
      return url.startsWith("/api/itineraires") ? silent(init) : overpassList();
    };
    const answer = await createRoutes({ provider, fetcher, timeoutMs: 20 }).list(center, "");
    expect(answer.missing).toEqual(["c2c"]);
    expect(answer.routes.length).toBeGreaterThan(0);
    expect(answer.routes.every((route) => route.source === "osm")).toBe(true);
  });
  describe("fiche", () => {
    const sheet = fixture("overpass-relation.json");
    it("camptocamp passe par le relais, par identifiant", async () => {
      const details = { ...c2cRoute, modified: "2024-01-01", pageUrl: "https://x", licence: { name: "CC BY-SA", url: "u", attributionUrl: "a" }, links: [], segments: [] };
      const { calls, fetcher } = network(() => Response.json({ status: "ok", route: details }), overpassList);
      const routes = createRoutes({ provider, fetcher });
      expect(await routes.details(c2cRoute as never, area)).toEqual({ status: "ok", route: details });
      await routes.details(c2cRoute as never, area);
      expect(calls).toHaveLength(1);
      expect(calls[0].url).toBe("/api/itineraires/c2c?id=11");
    });

    it("distingue occupé et en échec pour camptocamp", async () => {
      const busy = createRoutes({ provider, fetcher: network(() => relay("busy", 429), overpassList).fetcher });
      expect(await busy.details(c2cRoute as never, area)).toEqual({ status: "busy" });
      const failed = createRoutes({ provider, fetcher: network(() => { throw new TypeError("x"); }, overpassList).fetcher });
      expect(await failed.details(c2cRoute as never, area)).toEqual({ status: "failed" });
    });

    it("OSM : interroge Overpass sur la relation et découpe sur la zone", async () => {
      const { calls, fetcher } = network(() => relay("ok", 200), () => osmOk(sheet));
      const id = sheet.elements.find((element: { type: string }) => element.type === "relation").id;
      const result = await createRoutes({ provider, fetcher }).details({ ...c2cRoute, source: "osm", id } as never, area);
      expect(result.status).toBe("ok");
      const asked = new URL(calls[0].url, "https://alpisafe.test").searchParams;
      expect([asked.get("kind"), asked.get("id")]).toEqual(["routes", String(id)]);
      if (result.status === "ok") expect(result.route.source).toBe("osm");
    });

    it("OSM hors délai (le relais dit occupé) : occupé, et pas gardé", async () => {
      const delai = fixture("overpass-relation-delai.json");
      const { calls, fetcher } = network(() => relay("ok", 200), () => osmRelay("busy"));
      const routes = createRoutes({ provider, fetcher });
      const osm = { ...c2cRoute, source: "osm", id: delai.elements[0].id } as never;
      expect(await routes.details(osm, area)).toEqual({ status: "busy" });
      await routes.details(osm, area);
      expect(osmCalls(calls)).toHaveLength(2);
    });

    it("recherche par nom : passe par le relais, jamais Overpass", async () => {
      const { calls, fetcher } = network(() => relay("ok", 200), overpassList);
      const found = await createRoutes({ provider, fetcher }).search("couloir Whymper", "alpinisme");
      expect(found).toEqual({ status: "ok", routes: [c2cRoute] });
      expect(osmCalls(calls)).toHaveLength(0);
      const url = new URL(c2cCalls(calls)[0].url, "https://alpisafe.test");
      expect(url.searchParams.get("q")).toBe("couloir Whymper");
      expect(url.searchParams.get("activity")).toBe("alpinisme");
    });

    it("recherche par nom : occupé, en échec, ou camptocamp coupé", async () => {
      const busy = await createRoutes({ provider, fetcher: network(() => relay("busy", 429), overpassList).fetcher }).search("x", "");
      expect(busy).toEqual({ status: "busy" });
      const failed = await createRoutes({ provider, fetcher: network(() => { throw new TypeError("x"); }, overpassList).fetcher }).search("x", "");
      expect(failed).toEqual({ status: "failed" });
      const off = { ...provider, c2c: { enabled: false, url: "" } };
      const { calls, fetcher } = network(() => relay("ok", 200), overpassList);
      expect(await createRoutes({ provider: off, fetcher }).search("x", "")).toEqual({ status: "failed" });
      expect(calls).toHaveLength(0);
    });

    it("OSM : surcharge, panne et réponse illisible", async () => {
      const osm = { ...c2cRoute, source: "osm" } as never;
      expect(await createRoutes({ provider, fetcher: network(() => relay("ok", 200), () => osmRelay("busy")).fetcher }).details(osm, area)).toEqual({ status: "busy" });
      expect(await createRoutes({ provider, fetcher: network(() => relay("ok", 200), () => osmRelay("failed")).fetcher }).details(osm, area)).toEqual({ status: "failed" });
      expect(await createRoutes({ provider, fetcher: network(() => relay("ok", 200), () => new Response("<html>", { status: 502 })).fetcher }).details(osm, area)).toEqual({ status: "failed" });
      expect(await createRoutes({ provider, fetcher: network(() => relay("ok", 200), () => osmOk({})).fetcher }).details(osm, area)).toEqual({ status: "failed" });
    });
  });
});
