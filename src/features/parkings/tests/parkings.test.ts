import { describe, expect, it } from "vitest";
import { parkingQuery, parseParkings, parseRoadRestrictions, trackStart, walkToStart } from "@/features/parkings/logique/parkings";
import { frParkings } from "@/shared/i18n/fr-parkings";
import { createParkings } from "@/features/parkings/donnees/parkings";

const from = { lat: 45.05, lng: 6.4 };
const provider = { enabled: true, url: "https://overpass.example/api/interpreter" };
const reply = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status });
const node = (id: number, lat: number, tags: Record<string, string> = {}, extra: object = {}) =>
  ({ type: "node", id, lat, lon: 6.4, timestamp: "2024-05-02T10:00:00Z", tags: { amenity: "parking", ...tags }, ...extra });

describe("parkingQuery", () => {
  it("cherche autour du point, sans les accès privés ou interdits", () => {
    const query = parkingQuery({ lat: 45.0500049, lng: 6.4000051 });
    expect(query).toContain("around:1500,45.05,6.4)");
    expect(query).toContain('["amenity"="parking"]');
    expect(query).toContain('["access"!~"^(private|no)$"]');
    expect(query).toContain("out meta center");
  });

  it("demande dans la même requête les routes proches qui déclarent une interdiction à date", () => {
    const query = parkingQuery({ lat: 45.05, lng: 6.4 });
    expect(query.match(/\[out:json\]/g)).toHaveLength(1);
    expect(query).toContain('way(around:1500,45.05,6.4)["highway"]');
    expect(query).toContain("(motor_vehicle|motorcar|vehicle|access):conditional");
    expect(query).toContain("no ?@");
    expect(query.trim().endsWith("out meta center;")).toBe(true);
  });
});

describe("parseParkings", () => {
  it("trie par distance à vol d'oiseau et ne garde que ce qui est déclaré", () => {
    const list = parseParkings({ elements: [
      node(1, 45.06),
      { type: "way", id: 2, center: { lat: 45.051, lon: 6.4 }, tags: { amenity: "parking", name: "Parking du Lac", fee: "yes", capacity: "40", ele: "1850", maxheight: "2.1", access: "customers" } },
    ] }, from)!;
    expect(list.map((p) => p.id)).toEqual([2, 1]);
    expect(list[0]).toMatchObject({ type: "way", name: "Parking du Lac", fee: "yes", capacity: "40", ele: "1850", maxheight: "2.1", access: "customers", modified: null });
    expect(list[0].distanceM).toBeGreaterThan(100);
    expect(list[0].distanceM).toBeLessThan(125);
    expect(list[1]).toMatchObject({ name: null, fee: null, capacity: null, ele: null, maxheight: null, access: null, modified: "2024-05-02" });
  });

  it("écarte les accès privés, les autres objets et ceux sans position", () => {
    const list = parseParkings({ elements: [
      node(1, 45.05, { access: "private" }), node(2, 45.05, { access: "no" }), node(3, 45.05, { amenity: "bench" }),
      { type: "way", id: 4, tags: { amenity: "parking" } }, node(5, 45.05, { access: "permit" }),
    ] }, from)!;
    expect(list.map((p) => p.id)).toEqual([5]);
  });

  it("ne garde que les accès ouverts au public, sur autorisation ou aux clients, ou non précisés", () => {
    const kept: Array<Record<string, string>> = [{}, { access: "yes" }, { access: "public" }, { access: "permissive" }, { access: "customers" }, { access: "permit" }, { access: "destination" }, { access: "private;customers" }];
    const out: Array<Record<string, string>> = [
      { access: "residents" }, { access: "employees" }, { access: "military" }, { access: "agricultural" }, { access: "forestry" }, { access: "delivery" },
      { access: "private;residents" }, { motor_vehicle: "no" }, { motor_vehicle: "private" }, { motorcar: "no" }, { access: "yes", motorcar: "private" },
    ];
    const list = parseParkings({ elements: [...kept, ...out].map((tags, i) => node(i + 1, 45.05, tags)) }, from)!;
    expect(list.map((p) => p.id).sort((a, b) => a - b)).toEqual(kept.map((_, i) => i + 1));
  });

  it("ignore une hauteur maximale « default » ou « none »", () => {
    const list = parseParkings({ elements: [node(1, 45.05, { maxheight: "default" }), node(2, 45.06, { maxheight: "none" }), node(3, 45.07, { maxheight: "1.9" })] }, from)!;
    expect(list.map((p) => p.maxheight)).toEqual([null, null, "1.9"]);
  });

  it("ne confond pas une réponse illisible ou tronquée avec une liste vide", () => {
    expect(parseParkings({}, from)).toBeNull();
    expect(parseParkings({ elements: [] }, from)).toEqual([]);
  });
});

const road = (id: number, tags: Record<string, string>, timestamp = "2024-09-01T08:00:00Z") =>
  ({ type: "way", id, center: { lat: 45.05, lon: 6.4 }, timestamp, tags: { highway: "unclassified", ...tags } });

describe("horaires et restrictions du parking", () => {
  it("reprend tels quels opening_hours et les valeurs conditionnelles", () => {
    const [parking] = parseParkings({ elements: [node(1, 45.05, {
      opening_hours: "Mo-Su 06:00-22:00", "fee:conditional": "no @ (Nov-Apr)", "access:conditional": "no @ (Dec 01-Mar 31)", "motor_vehicle:conditional": "no @ snow",
    })] }, from)!;
    expect(parking.hours).toBe("Mo-Su 06:00-22:00");
    expect(parking.conditions).toEqual([
      { key: "fee:conditional", value: "no @ (Nov-Apr)" },
      { key: "access:conditional", value: "no @ (Dec 01-Mar 31)" },
      { key: "motor_vehicle:conditional", value: "no @ snow" },
    ]);
  });

  it("n'invente rien quand rien n'est déclaré", () => {
    const [parking] = parseParkings({ elements: [node(1, 45.05)] }, from)!;
    expect(parking.hours).toBeNull();
    expect(parking.conditions).toEqual([]);
  });

  it("ne prend pas une route pour un parking", () => {
    expect(parseParkings({ elements: [road(5, { "access:conditional": "no @ winter" })] }, from)).toEqual([]);
  });
});

describe("parseRoadRestrictions", () => {
  it("garde les routes avec une interdiction à date, sans doublon de nom ou de ref", () => {
    const list = parseRoadRestrictions({ elements: [
      road(1, { name: "Route du Col", "motor_vehicle:conditional": "no @ (Nov 15-May 15)" }, "2023-01-02T00:00:00Z"),
      road(2, { name: "Route du Col", "motor_vehicle:conditional": "no @ (Nov 15-May 15)" }, "2024-03-04T00:00:00Z"),
      road(3, { ref: "D902", "vehicle:conditional": "no @ winter" }),
      road(4, { name: "Chemin du Pré", "access:conditional": "yes @ summer" }),
      road(5, { name: "Rue", highway: "residential" }),
      road(6, { name: "Piste", "motorcar:conditional": "no @ (snow)" }),
      { type: "node", id: 9, lat: 45, lon: 6, tags: { highway: "bus_stop", "access:conditional": "no @ x" } },
      node(10, 45.05, { "access:conditional": "no @ winter" }),
    ] })!;
    expect(list).toEqual([
      { label: "D902", key: "vehicle:conditional", value: "no @ winter", modified: "2024-09-01" },
      { label: "Piste", key: "motorcar:conditional", value: "no @ (snow)", modified: "2024-09-01" },
      { label: "Route du Col", key: "motor_vehicle:conditional", value: "no @ (Nov 15-May 15)", modified: "2024-03-04" },
      ]);
  });

  it("garde une route sans nom ni ref, signalée comme telle", () => {
    const [one] = parseRoadRestrictions({ elements: [road(1, { "access:conditional": "no @ winter" })] })!;
    expect(one.label).toBeNull();
  });

  it("refuse une réponse illisible", () => {
    expect(parseRoadRestrictions({})).toBeNull();
  });
});

describe("walkToStart", () => {
  it("compte la montée quand les deux altitudes sont connues", () => {
    const flat = walkToStart(1000, 2000, 2000)!;
    const up = walkToStart(1000, "1850", 2150)!;
    expect(flat).toMatchObject({ withElevation: true });
    expect(up.minutes).toBeGreaterThan(flat.minutes);
    expect(up.withElevation).toBe(true);
  });

  it("estime à plat et le dit quand une altitude manque ou n'est pas un nombre", () => {
    expect(walkToStart(1000, null, 2000)).toMatchObject({ withElevation: false, minutes: 15 });
    expect(walkToStart(1000, "1850", null)).toMatchObject({ withElevation: false });
    expect(walkToStart(1000, "environ 1800", 2000)).toMatchObject({ withElevation: false });
  });
});

describe("textes", () => {
  it("écrit l'accès à pied sans promettre", () => {
    expect(frParkings.walk({ minutes: 25, withElevation: true })).toBe("Au moins ~25 min à pied, à vol d’oiseau : le chemin réel est plus long.");
    expect(frParkings.walk({ minutes: 2, withElevation: true })).toContain("Moins de 5 min");
    expect(frParkings.walk({ minutes: 25, withElevation: false })).toContain("altitude inconnue");
  });

  it("donne une unité à une hauteur nue, sans toucher une valeur qui en porte une", () => {
    expect(frParkings.maxheight("2.1")).toBe("Hauteur maximale : 2.1 m");
    expect(frParkings.maxheight("6'7\"")).toBe("Hauteur maximale : 6'7\"");
    expect(frParkings.maxheight("2 m")).toBe("Hauteur maximale : 2 m");
  });

  it("signale clients et autorisation même parmi plusieurs valeurs", () => {
    expect(frParkings.access("private;customers")).toBe("Accès déclaré : private ; réservé aux clients");
  });
});

describe("trackStart", () => {
  it("est le premier point du premier segment qui en a", () => {
    expect(trackStart([{ points: [] }, { points: [{ lat: 1, lon: 2 }, { lat: 3, lon: 4 }] }])).toEqual({ lat: 1, lng: 2, ele: null });
    expect(trackStart([{ points: [{ lat: 1, lon: 2, ele: 1800 }] }])).toEqual({ lat: 1, lng: 2, ele: 1800 });
    expect(trackStart([])).toBeNull();
  });
});

describe("createParkings", () => {
  it("passe par le relais du serveur, avec les cookies du site seulement", async () => {
    const seen: Array<{ url: string; init?: RequestInit }> = [];
    const client = createParkings({ provider, fetcher: async (url: string, init?: RequestInit) => { seen.push({ url, init }); return reply(200, { status: "ok", data: { elements: [node(1, 45.05)] } })(); } });
    expect(await client.find(from)).toMatchObject({ status: "ok", parkings: [{ id: 1 }], roads: [] });
    expect(seen[0].url).toBe("/api/osm?kind=parkings&lat=45.05&lng=6.4");
    expect(seen[0].init?.credentials).toBe("same-origin");
  });

  it("distingue occupé, en échec et illisible", async () => {
    expect(await createParkings({ provider, fetcher: reply(429, { status: "busy" }) }).find(from)).toEqual({ status: "busy" });
    expect(await createParkings({ provider, fetcher: reply(502, { status: "failed" }) }).find(from)).toEqual({ status: "failed" });
    expect(await createParkings({ provider, fetcher: reply(200, { status: "ok", data: { rien: 1 } }) }).find(from)).toEqual({ status: "failed" });
    expect(await createParkings({ provider, fetcher: async () => new Response("<html>", { status: 502 }) }).find(from)).toEqual({ status: "failed" });
    expect(await createParkings({ provider, fetcher: async () => { throw new Error("hors ligne"); } }).find(from)).toEqual({ status: "failed" });
  });
});
