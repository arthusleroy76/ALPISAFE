import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createC2cSource } from "@/features/itineraires/donnees/routes-server";
import { createProviders } from "@/shared/providers";
import { askedRoutesArea, type Bbox } from "@/shared/geo/geo";

const fixture = (name: string) => readFileSync(`tests/fixtures/routes/${name}.json`, "utf8");
const json = (body: string, status = 200) => new Response(body, { status });
const area: Bbox = [6.4, 45.0, 6.5, 45.1];
const base = "https://c2c.exemple.test";
const userAgent = "AlpiSafe (+https://alpisafe.exemple.test)";

describe("relais camptocamp", () => {
  it("ne demande qu'une fois la même zone en moins d'une heure, puis de nouveau après", async () => {
    let time = 1_000_000;
    const fetcher = vi.fn(async () => json(fixture("c2c-liste")));
    const source = createC2cSource({ url: base, fetcher, now: () => time, userAgent });
    const [first] = await Promise.all([source.list(area, ""), source.list(area, "")]);
    expect(first.status).toBe("ok");
    time += 59 * 60_000;
    await source.list(area, "");
    expect(fetcher).toHaveBeenCalledTimes(1);
    time += 2 * 60_000;
    await source.list(area, "");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("répond « occupé » à la 31e demande en une minute, sans appel", async () => {
    const fetcher = vi.fn(async () => json(fixture("c2c-liste")));
    const source = createC2cSource({ url: base, fetcher, now: () => 5_000, userAgent });
    for (let i = 0; i < 30; i++) await source.list([6 + i / 100, 45, 6.1 + i / 100, 45.1], "");
    expect(await source.list([7, 45, 7.1, 45.1], "")).toEqual({ status: "busy" });
    expect(fetcher).toHaveBeenCalledTimes(30);
  });
  it("se présente par un User-Agent AlpiSafe et n'envoie aucun Origin", async () => {
    const fetcher = vi.fn((...call: [string, RequestInit?]) => Promise.resolve(json(fixture("c2c-liste"), call.length ? 200 : 500)));
    await createC2cSource({ url: base, fetcher, userAgent }).list(area, "");
    const headers = new Headers(fetcher.mock.calls[0][1]?.headers);
    expect(headers.get("user-agent")).toMatch(/^AlpiSafe/);
    expect(headers.has("origin")).toBe(false);
  });
  it("donne à camptocamp le nom du site et son adresse publique comme contact, même hors production", async () => {
    const fetcher = vi.fn((...call: [string, RequestInit?]) => Promise.resolve(json(fixture("c2c-liste"), call.length ? 200 : 500)));
    vi.stubGlobal("fetch", fetcher);
    vi.resetModules();
    const fresh = (await import("@/features/itineraires/donnees/routes-server")).c2cSource;
    await fresh.list(area, "");
    vi.unstubAllGlobals();
    expect(new Headers(fetcher.mock.calls[0][1]?.headers).get("user-agent")).toBe("AlpiSafe (+https://alpisafe.vercel.app)");
  });
  it("lit l'itinéraire et son historique, sans textes de préparation sans balisage", async () => {
    const fetcher = vi.fn(async (url: string) => json(url.includes("/history/") ? fixture("c2c-historique") : fixture("c2c-itineraire")));
    const answer = await createC2cSource({ url: base, fetcher, userAgent }).route(845733);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls.map((call) => call[0])).toEqual([`${base}/routes/845733?pl=fr`, `${base}/document/845733/history/fr`]);
    expect(answer.status).toBe("ok");
    const prep = answer.status === "ok" ? answer.route.prep : undefined;
    expect(prep?.texts.map((block) => block.key)).toContain("description");
    expect(prep?.texts.map((block) => block.text).join(" ")).not.toContain("####");
  });
  it("demande l'historique dans la langue de la fiche quand elle n'existe pas en français", async () => {
    const italian = JSON.stringify({ ...JSON.parse(fixture("c2c-itineraire")), available_langs: ["it"] });
    const fetcher = vi.fn(async (url: string) => (url.includes("/history/") ? (url.endsWith("/it") ? json(fixture("c2c-historique")) : json("{}", 404)) : json(italian)));
    const answer = await createC2cSource({ url: base, fetcher, userAgent }).route(717384);
    expect(fetcher.mock.calls.map((call) => call[0])).toEqual([`${base}/routes/717384?pl=fr`, `${base}/document/717384/history/it`]);
    expect(answer.status).toBe("ok");
    expect(answer.status === "ok" && answer.route.modified).not.toBeNull();
  });
  it("garde la fiche sans date quand l'historique manque", async () => {
    const fetcher = vi.fn(async (url: string) => (url.includes("/history/") ? json("{}", 404) : json(fixture("c2c-itineraire"))));
    const answer = await createC2cSource({ url: base, fetcher, userAgent }).route(845733);
    expect(answer.status).toBe("ok");
    expect(answer.status === "ok" && answer.route.modified).toBeNull();
  });
  it("ne garde pas un échec", async () => {
    let status = 503;
    const fetcher = vi.fn(async () => json(fixture("c2c-liste"), status));
    const source = createC2cSource({ url: base, fetcher, now: () => 0, userAgent });
    expect(await source.list(area, "")).toEqual({ status: "failed" });
    status = 200;
    expect((await source.list(area, "")).status).toBe("ok");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("dit au journal du serveur quand camptocamp annonce une licence inattendue, et garde la sienne", async () => {
    const odd = JSON.stringify({ ...JSON.parse(fixture("c2c-itineraire")), license: { id: "X", url: "https://licence.exemple.test/x", attribution_url: "" } });
    const fetcher = vi.fn(async (url: string) => json(url.includes("/history/") ? fixture("c2c-historique") : odd));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const answer = await createC2cSource({ url: base, fetcher, userAgent }).route(845733);
    expect(answer.status === "ok" && answer.route.licence.url).toBe("https://creativecommons.org/licenses/by-sa/3.0/");
    expect(warn.mock.calls.flat().join(" ")).toContain("licence");
    warn.mockClear();
    await createC2cSource({ url: base, fetcher: async (url: string) => json(url.includes("/history/") ? fixture("c2c-historique") : fixture("c2c-itineraire")), userAgent }).route(845733);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
  it("échoue sur une réponse illisible ou un réseau coupé", async () => {
    expect(await createC2cSource({ url: base, fetcher: async () => json("{}"), userAgent }).list(area, "")).toEqual({ status: "failed" });
    expect(await createC2cSource({ url: base, fetcher: async () => { throw new Error("réseau"); }, userAgent }).route(1)).toEqual({ status: "failed" });
  });

  it("cherche un itinéraire par son nom, par le même relais, le même cache et la même limite de débit que la liste", async () => {
    const fetcher = vi.fn((...call: [string, RequestInit?]) => Promise.resolve(json(fixture("c2c-liste"), call.length ? 200 : 500)));
    const source = createC2cSource({ url: base, fetcher, now: () => 1000, userAgent });
    const [first] = await Promise.all([source.search("col fictif", ""), source.search("col fictif", "")]);
    expect(first.status).toBe("ok");
    expect(first.status === "ok" && first.routes.length).toBeGreaterThan(0);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0]).toContain("q=col+fictif");
    const headers = new Headers(fetcher.mock.calls[0][1]?.headers);
    expect(headers.get("user-agent")).toMatch(/^AlpiSafe/);
  });

  it("une recherche par nom occupée compte dans la même limite de débit que la liste", async () => {
    const fetcher = vi.fn(async () => json(fixture("c2c-liste")));
    const source = createC2cSource({ url: base, fetcher, now: () => 5_000, userAgent });
    for (let i = 0; i < 30; i++) await source.list([6 + i / 100, 45, 6.1 + i / 100, 45.1], "");
    expect(await source.search("un nom de plus", "")).toEqual({ status: "busy" });
  });
});

describe("zone demandée", () => {
  it("lit W,S,E,N", () => {
    expect(askedRoutesArea("6.4,45,6.5,45.1")).toEqual([6.4, 45, 6.5, 45.1]);
  });
  it("refuse une zone plus large que 0,5° ou non numérique", () => {
    for (const bad of ["6,45,7,46", "a,b,c,d", "6.4,45,6.5", "", null, "6.5,45,6.4,45.1", "NaN,45,6.5,45.1"]) expect(askedRoutesArea(bad)).toBeNull();
  });
});

describe("variables des fournisseurs d'itinéraires", () => {
  it("sont branchées par défaut et se coupent avec « off »", () => {
    expect(createProviders({}).routes).toEqual({
      ch: { enabled: true, url: "https://api3.geo.admin.ch/rest/services" },
      c2c: { enabled: true, url: "https://api.camptocamp.org" },
      paca: { enabled: true, url: "https://www.datasud.fr/geoserver/parcs-naturels-regionaux-de-provence-alpes-cote-dazur/ows" },
      hg: { enabled: true, url: "https://data.haute-garonne.fr/api/explore/v2.1/catalog/datasets/itineraires-promenades-randonnees-haute-garonne" },
      nav: { enabled: true, url: "/data/sentiers-officiels/navarre-gr11.json" },
      osm: {
        enabled: true,
        url: "https://ovp.dresel.systems/api/interpreter",
        fallbacks: ["https://overpass.private.coffee/api/interpreter", "https://overpass-api.de/api/interpreter"],
      },
    });
    const off = createProviders({ NEXT_PUBLIC_C2C_URL: "off", NEXT_PUBLIC_OVERPASS_URL: "off" }).routes;
    expect(off.c2c.enabled).toBe(false);
    expect(off.osm.enabled).toBe(false);
  });
});
