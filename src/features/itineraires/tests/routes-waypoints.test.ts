import { describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/itineraires/c2c/route";
import { plainText } from "@/features/itineraires/logique/c2c-text";
import { c2cWaypointsUrl, parseC2cWaypoint, parseC2cWaypoints, WAYPOINTS_LIMIT } from "@/features/itineraires/logique/waypoints";
import { c2cSource, createC2cSource } from "@/features/itineraires/donnees/routes-server";
import { createWaypoints } from "@/features/itineraires/donnees/waypoints";

/** Point inventé (mètres EPSG:3857 : environ 6,9 E, 45,9 N). */
const hut = {
  document_id: 7, waypoint_type: "hut", elevation: 2038,
  geometry: { geom: JSON.stringify({ type: "Point", coordinates: [768111.0, 5767000.0] }) },
  locales: [{ lang: "fr", title: "Refuge Inventé", description: "## Titre\n**Gardé** l'été [img=12 right/] voir [[waypoints/5|Les Granges]] <sup>er</sup>", access: "Par le sentier", access_period: null, summary: null }],
  capacity: 40, capacity_staffed: null, custodianship: "key_needed", matress_unstaffed: true, blanket_unstaffed: false, gas_unstaffed: null,
  phone: "00 00", url: "javascript:alert(1)", license: { url: "https://creativecommons.org/licenses/by-sa/3.0/" },
};
const history = { versions: [{ written_at: "2025-03-02T10:00:00+00:00", name: "Une Autrice", masked: false }] };

describe("texte d'un contributeur", () => {
  it("retire le balisage sans rien interpréter", () => {
    expect(plainText(hut.locales[0].description)).toBe("Titre\nGardé l'été  voir Les Granges er");
    expect(plainText("[url=https://exemple.test]ici[/url] et [là](https://exemple.test/a) [img=3 left]légende[/img] [[123]]")).toBe("ici et là (https://exemple.test/a)");
    expect(plainText("pente < 30° et > 20°")).toBe("pente < 30° et > 20°");
    expect(plainText(null)).toBe("");
  });
});

describe("points de passage de camptocamp", () => {
  it("demande les seuls types utiles, dans un rectangle en mètres", () => {
    const url = new URL(c2cWaypointsUrl("https://api.camptocamp.org", [6.8, 45.8, 7, 46]));
    expect(url.pathname).toBe("/waypoints");
    expect(url.searchParams.get("wtyp")).toBe("hut,gite,shelter,bivouac,waterpoint,access");
    expect(url.searchParams.get("limit")).toBe(String(WAYPOINTS_LIMIT));
    expect(url.searchParams.get("bbox")).toMatch(/^\d+,\d+,\d+,\d+$/);
  });

  it("liste : nom, type, altitude ; écarte les autres types et dit quand elle est incomplète", () => {
    const read = parseC2cWaypoints({ total: 3, documents: [hut, { ...hut, document_id: 8, waypoint_type: "summit" }] });
    expect(read).toMatchObject({ truncated: true, points: [{ id: 7, type: "hut", name: "Refuge Inventé", altitude: 2038 }] });
    expect(read?.points).toHaveLength(1);
    expect(read?.points[0].lat).toBeCloseTo(45.9, 1);
    expect(parseC2cWaypoints({})).toBeNull();
  });

  it("fiche : champs renseignés, inconnu à null, lien douteux écarté, date et contributeurs", () => {
    expect(parseC2cWaypoint(hut, history)).toMatchObject({
      id: 7, type: "hut", capacity: 40, capacityStaffed: null, custodianship: "key_needed",
      unstaffed: { matress: true, blanket: false, gas: null, heating: null }, phone: "00 00", url: null,
      modified: "2025-03-02", authors: ["Une Autrice"], textLang: "fr",
      texts: [{ key: "access", text: "Par le sentier" }, { key: "description", text: "Titre\nGardé l'été  voir Les Granges er" }],
    });
    expect(parseC2cWaypoint({ ...hut, waypoint_type: "summit" }, history)).toBeNull();
    expect(parseC2cWaypoint(hut, null)).toMatchObject({ modified: null, authors: [] });
  });

  it("serveur : une liste compte une demande, une fiche deux ; coupé, rien ne part", async () => {
    const calls: string[] = [];
    const fetcher = async (url: string) => {
      calls.push(new URL(url).pathname);
      if (url.includes("/history/")) return Response.json(history);
      return Response.json(url.includes("/waypoints?") ? { total: 1, documents: [hut] } : hut);
    };
    const source = createC2cSource({ url: "https://api.camptocamp.org", userAgent: "essai", fetcher });
    expect(await source.points([6.8, 45.8, 7, 46])).toMatchObject({ status: "ok", points: [{ id: 7 }] });
    expect(await source.point(7)).toMatchObject({ status: "ok", point: { id: 7, modified: "2025-03-02" } });
    expect(calls).toEqual(["/waypoints", "/waypoints/7", "/document/7/history/fr"]);
    const off = createC2cSource({ url: "off", userAgent: "essai", fetcher: async () => { throw new Error("ne doit pas partir"); } });
    expect(await off.points([6.8, 45.8, 7, 46])).toEqual({ status: "failed" });
    expect(await off.point(7)).toEqual({ status: "failed" });
  });

  it("relais : valide la zone et le numéro", async () => {
    const ask = (query: string) => GET(new Request(`https://alpisafe.exemple.test/api/itineraires/c2c?${query}`));
    const points = vi.spyOn(c2cSource, "points").mockResolvedValueOnce({ status: "ok", points: [], truncated: false });
    const point = vi.spyOn(c2cSource, "point").mockResolvedValueOnce({ status: "busy" });
    expect((await ask("points=6.4,45,6.5,45.1")).status).toBe(200);
    expect(points).toHaveBeenCalledWith([6.4, 45, 6.5, 45.1]);
    expect((await ask("points=0,0,10,10")).status).toBe(400);
    expect((await ask("point=abc")).status).toBe(400);
    expect((await ask("point=7")).status).toBe(429);
    expect(point).toHaveBeenCalledWith(7);
    vi.restoreAllMocks();
  });

  it("client : relais seulement, mémoire de page, échec et occupé distincts", async () => {
    const calls: string[] = [];
    const client = createWaypoints({ fetcher: async (url) => { calls.push(url); return Response.json({ status: "ok", points: [], truncated: false }); } });
    expect(await client.list([6.4, 45, 6.5, 45.1])).toEqual({ status: "ok", points: [], truncated: false });
    await client.list([6.4, 45, 6.5, 45.1]);
    expect(calls).toEqual(["/api/itineraires/c2c?points=6.4%2C45%2C6.5%2C45.1"]);
    expect(await createWaypoints({ fetcher: async () => Response.json({ status: "busy" }, { status: 429 }) }).details(7)).toEqual({ status: "busy" });
    expect(await createWaypoints({ fetcher: async () => { throw new TypeError("réseau"); } }).details(7)).toEqual({ status: "failed" });
  });
});
