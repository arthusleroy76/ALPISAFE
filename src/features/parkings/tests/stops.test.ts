import { describe, expect, it } from "vitest";
import { createStops } from "@/features/parkings/donnees/stops";
import { listedStops, parseStops, stopsQuery, STOPS_SHOWN } from "@/features/parkings/logique/stops";
import { overpassQuery, overpassRequest } from "@/shared/osm/osm-server";
import { frStops } from "@/shared/i18n/fr-arrets";

const from = { lat: 45.05, lng: 6.4 };
const provider = { enabled: true, url: "https://overpass.example/api/interpreter" };
const reply = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status });
const node = (id: number, lat: number, tags: Record<string, string>, extra: object = {}) =>
  ({ type: "node", id, lat, lon: 6.4, timestamp: "2024-05-02T10:00:00Z", tags, ...extra });
const busStop = (id: number, lat: number, tags: Record<string, string> = {}) => node(id, lat, { highway: "bus_stop", ...tags });
const line = (id: number, tags: Record<string, string>) => ({ type: "relation", id, tags: { type: "route", route: "bus", ...tags } });
const member = (id: number, type = "node") => ({ type, id });
const parse = (...elements: object[]) => parseStops({ elements }, from, "2026-12-28")!;

describe("stopsQuery", () => {
  const query = stopsQuery({ lat: 45.0500049, lng: 6.4000051 });

  it("reprend le rayon et l'arrondi des parkings, en une seule requête bornée", () => {
    expect(query).toContain("around:1500,45.05,6.4)");
    expect(query.match(/\[out:json\]\[timeout:25\]/g)).toHaveLength(1);
    for (const filter of ['["highway"="bus_stop"]', '["public_transport"="platform"]["bus"="yes"]', '["amenity"="bus_station"]', '["railway"~"^(station|halt)$"]', '["aerialway"="station"]', '["railway"="tram_stop"]', '["amenity"="ferry_terminal"]']) {
      expect(query).toContain(filter);
    }
  });

  it("ne demande aux relations de ligne que leurs étiquettes et les arrêts qu'elles desservent, jamais leur tracé", () => {
    expect(query).toContain("rel(bn.stops)");
    expect(query).toContain('["route"~"^(bus|');
    expect(query).not.toMatch(/hiking|out body|out geom/);
    expect(query).toContain("out tags");
    expect(query).toContain("out ids");
  });

  it("passe par le relais, avec un point et rien d'autre", () => {
    const asked = overpassRequest(new URLSearchParams("kind=stops&lat=45.05&lng=6.4"));
    expect(asked).toEqual({ kind: "stops", lat: 45.05, lng: 6.4 });
    expect(overpassQuery(asked!)).toBe(stopsQuery({ lat: 45.05, lng: 6.4 }));
    expect(overpassRequest(new URLSearchParams("kind=stops&lat=95&lng=6.4"))).toBeNull();
    expect(overpassRequest(new URLSearchParams("kind=stops&lat=45"))).toBeNull();
  });
});

describe("parseStops", () => {
  it("reconnaît chaque type, trie par distance et dit les arrêts sans nom", () => {
    const list = parse(
      busStop(1, 45.06),
      node(2, 45.051, { railway: "station", name: "Gare du Lac" }),
      node(3, 45.052, { railway: "halt", name: "Halte du Pré" }),
      { type: "way", id: 4, center: { lat: 45.053, lon: 6.4 }, tags: { amenity: "bus_station", name: "Gare routière" } },
      node(5, 45.054, { aerialway: "station", name: "Télécabine" }),
      node(6, 45.07, { railway: "tram_stop", name: "Tram" }),
      node(7, 45.08, { amenity: "ferry_terminal", name: "Quai" }),
    );
    expect(list.map((stop) => [stop.id, stop.kind])).toEqual([[2, "station"], [3, "halt"], [4, "bus_station"], [5, "lift"], [1, "bus"], [6, "tram"], [7, "ferry"]]);
    expect(list[4]).toMatchObject({ name: null, lines: [], networks: [], operators: [], website: null, modified: "2024-05-02" });
    expect(list[0].distanceM).toBeGreaterThan(100);
    expect(list[0].distanceM).toBeLessThan(125);
  });

  it("écarte les accès privés, les petits trains de parc et ce qui n'est pas un arrêt", () => {
    const list = parse(
      busStop(1, 45.05, { access: "private" }),
      node(2, 45.05, { railway: "station", station: "miniature" }),
      node(3, 45.05, { railway: "station", usage: "tourism", name: "Gardé : train touristique déclaré gare" }),
      node(4, 45.05, { amenity: "bench" }),
      { type: "way", id: 5, tags: { highway: "bus_stop" } },
    );
    expect(list.map((stop) => stop.id)).toEqual([3]);
  });

  it("lit les lignes de l'étiquette de l'arrêt et des relations, sans doublon, en ordre naturel", () => {
    const [stop] = parse(
      busStop(1, 45.05, { route_ref: "10; 2;S1" }),
      line(100, { ref: "2", network: "Réseau fictif", operator: "Transporteur fictif" }), member(1),
      line(101, { ref: "2", network: "Réseau fictif", operator: "Transporteur fictif" }), member(1),
      line(102, { ref: "N1", opening_hours: "Jul-Aug" }), member(1),
      line(105, { ref: "N1", opening_hours: "Mo-Fr 07:12,08:42" }), member(1),
      line(103, { name: "Navette du col" }), member(1),
      line(104, { ref: "99" }), member(77),
    );
    // `opening_hours` d'une ligne porte souvent des heures de passage : jamais recopié.
    expect(stop.lines).toEqual(["2", "10", "N1", "Navette du col", "S1"]);
    expect(stop.networks).toEqual(["Réseau fictif"]);
    expect(stop.operators).toEqual(["Transporteur fictif"]);
  });

  it("réunit les deux côtés d'une route, garde le plus proche et toutes les lignes", () => {
    const list = parse(
      busStop(1, 45.0502, { name: "Mairie" }),
      busStop(2, 45.0501, { name: "Mairie", route_ref: "3" }),
      busStop(3, 45.06, { name: "Mairie" }),
      line(100, { ref: "4" }), member(1),
    );
    expect(list.map((stop) => stop.id)).toEqual([2, 3]);
    expect(list[0].lines).toEqual(["3", "4"]);
  });

  it("ne garde un site que s'il est une adresse web, celui de l'arrêt avant celui de la ligne", () => {
    const [first, second, third] = parse(
      busStop(1, 45.0501, { name: "A", website: "javascript:alert(1)" }),
      busStop(2, 45.0502, { name: "B", "operator:website": "https://arret.example/", route_ref: "1" }),
      busStop(3, 45.0503, { name: "C" }),
      line(100, { ref: "1", website: "https://ligne.example/" }), member(2), member(3),
    );
    expect(first.website).toBeNull();
    expect(second.website).toBe("https://arret.example/");
    expect(third.website).toBe("https://ligne.example/");
  });

  it("découpe les adresses multiples et passe à la clé suivante quand la première ne donne rien", () => {
    const [first, second] = parse(
      busStop(1, 45.0501, { name: "A", website: "https://un.example/; https://deux.example/" }),
      busStop(2, 45.0502, { name: "B", "operator:website": "www.sans-protocole.example", website: "https://repli.example/" }),
    );
    expect(first.website).toBe("https://un.example/");
    expect(second.website).toBe("https://repli.example/");
  });

  it("lit un quai dessiné en chemin, membre d'une ligne", () => {
    const [stop] = parse(
      { type: "way", id: 8, center: { lat: 45.051, lon: 6.4 }, tags: { public_transport: "platform", bus: "yes", name: "Quai" } },
      line(100, { ref: "5" }), member(8, "way"),
    );
    expect(stop).toMatchObject({ type: "way", kind: "bus", name: "Quai", lines: ["5"] });
  });

  // 0,00018 degré de latitude : environ 20 m.
  it("réunit un point sans nom à 20 m, le garde à 50 m", () => {
    expect(parse(busStop(1, 45.05, { name: "Mairie" }), busStop(2, 45.05018)).map((s) => s.id)).toEqual([1]);
    expect(parse(busStop(1, 45.05, { name: "Mairie" }), busStop(2, 45.05045)).map((s) => s.id)).toEqual([1, 2]);
  });

  it("reprend le nom du voisin quand le plus proche n'en a pas", () => {
    expect(parse(busStop(1, 45.05), busStop(2, 45.05018, { name: "Mairie" }))).toMatchObject([{ id: 1, name: "Mairie" }]);
  });

  it("réunit le même nom à 150 m, le sépare à 250 m, et jamais une gare avec un arrêt de bus", () => {
    const named = (id: number, lat: number) => busStop(id, lat, { name: "Gare" });
    expect(parse(named(1, 45.05), named(2, 45.05135))).toHaveLength(1);
    expect(parse(named(1, 45.05), named(2, 45.05225))).toHaveLength(2);
    expect(parse(named(1, 45.05), node(3, 45.0501, { railway: "station", name: "Gare" }))).toHaveLength(2);
  });

  it("rend null pour une réponse illisible", () => {
    expect(parseStops({}, from, "2026-12-28")).toBeNull();
  });
});

describe("fiches de ligne", () => {
  const pages = (tags: Record<string, string>, today = "2026-12-28") =>
    parseStops({ elements: [busStop(1, 45.05), line(100, { ref: "350", ...tags }), member(1)] }, from, today)![0].pages;

  it("garde l'adresse url de la relation, à défaut son website", () => {
    expect(pages({ url: "https://bus.example/lignes/350", website: "https://bus.example/autre" })).toEqual([{ lines: ["350"], url: "https://bus.example/lignes/350" }]);
    expect(pages({ website: "https://bus.example/350.pdf" })).toEqual([{ lines: ["350"], url: "https://bus.example/350.pdf" }]);
    expect(pages({ url: "https://bus.example/", website: "https://bus.example/?ligne=350" })).toEqual([{ lines: ["350"], url: "https://bus.example/?ligne=350" }]);
  });

  it("écarte un domaine seul et ce qui n'est pas en http(s)", () => {
    for (const url of ["https://bus.example", "https://bus.example/", "ftp://bus.example/350.pdf", "javascript:alert(1)", "www.bus.example/350"]) {
      expect(pages({ url }), url).toEqual([]);
    }
  });

  it("écarte un fichier d'une saison finie, garde la saison en cours et les dates", () => {
    for (const name of ["skibus_2024_25.pdf", "BDO01_2025_2026.pdf", "hiver-2025-26.pdf", "hiver%202025-2026.pdf"]) {
      expect(pages({ url: `https://bus.example/files/${name}` }), name).toEqual([]);
    }
    for (const name of ["hiver_2026_27.pdf", "plan-2025-12-01.pdf", "ligne-20-24.pdf"]) {
      expect(pages({ url: `https://bus.example/files/${name}` }), name).toHaveLength(1);
    }
    // La même adresse, lue un an plus tôt : la saison courait encore.
    expect(pages({ url: "https://bus.example/BDO01_2025_2026.pdf" }, "2026-03-01")).toHaveLength(1);
  });

  it("réunit les fiches des deux côtés d'une route, sans doublon", () => {
    const [stop] = parse(
      busStop(1, 45.0501, { name: "Mairie" }),
      busStop(2, 45.0502, { name: "Mairie" }),
      line(100, { ref: "1", url: "https://bus.example/1" }), member(1),
      line(101, { ref: "1", url: "https://bus.example/1" }), member(2),
      line(102, { ref: "2", url: "https://bus.example/2" }), member(2),
    );
    expect(stop.pages).toEqual([{ lines: ["1"], url: "https://bus.example/1" }, { lines: ["2"], url: "https://bus.example/2" }]);
  });

  it("nomme toutes les lignes d'une page partagée", () => {
    const [stop] = parse(
      busStop(1, 45.05),
      line(100, { ref: "2", url: "https://bus.example/horaires" }), member(1),
      line(101, { ref: "1", url: "https://bus.example/horaires" }), member(1),
    );
    expect(stop.pages).toEqual([{ lines: ["1", "2"], url: "https://bus.example/horaires" }]);
  });

  it("ne garde pas pour site un fichier d'une saison finie déclaré par une relation", () => {
    const site = (website: string) => parse(busStop(1, 45.05), line(100, { ref: "1", website }), member(1))[0].website;
    expect(site("https://bus.example/horaire_2024_25.pdf")).toBeNull();
    expect(site("https://bus.example/horaire_2024_25.pdf; https://bus.example/")).toBe("https://bus.example/");
  });

  it("dit la ligne, la source et la limite, et distingue deux fiches d'une même ligne", () => {
    const sentence = (lines: string[], rank?: [number, number]) => frStops.linePage.before(lines, rank) + frStops.linePage.after;
    expect(sentence(["350"])).toBe("Fiche de la ligne 350, déclarée dans OpenStreetMap : vérifie ses dates.");
    expect(sentence(["1", "2"])).toBe("Fiche des lignes 1, 2, déclarée dans OpenStreetMap : vérifie ses dates.");
    expect(frStops.linePage.before(["350"], [2, 2])).toBe("Fiche de la ligne 350 (2 sur 2)");
  });
});

describe("createStops", () => {
  it("demande au relais un point arrondi et rend la liste", async () => {
    let asked = "";
    const result = await createStops({ provider, fetcher: async (url) => { asked = url; return reply(200, { status: "ok", data: { elements: [busStop(1, 45.05)] } })(); } }).find({ lat: 45.0500049, lng: 6.4 });
    expect(asked).toBe("/api/osm?kind=stops&lat=45.05&lng=6.4");
    expect(result).toMatchObject({ status: "ok", stops: [{ id: 1 }] });
  });

  it("dit occupé, ou en échec, sans liste", async () => {
    expect(await createStops({ provider, fetcher: reply(429, { status: "busy" }) }).find(from)).toEqual({ status: "busy" });
    expect(await createStops({ provider, fetcher: reply(502, { status: "failed" }) }).find(from)).toEqual({ status: "failed" });
    expect(await createStops({ provider: { ...provider, enabled: false } }).find(from)).toEqual({ status: "failed" });
  });

  it("dit en échec une réponse illisible ou un relais injoignable", async () => {
    expect(await createStops({ provider, fetcher: reply(200, { status: "ok", data: {} }) }).find(from)).toEqual({ status: "failed" });
    expect(await createStops({ provider, fetcher: async () => { throw new TypeError("réseau coupé"); } }).find(from)).toEqual({ status: "failed" });
  });

  it("ne dit rien des lignes d'une gare, d'une remontée ou d'un embarcadère quand aucune n'est rattachée", () => {
    for (const kind of ["station", "halt", "lift", "ferry"] as const) expect(frStops.lines([], kind)).toBeNull();
    for (const kind of ["bus", "tram", "bus_station"] as const) expect(frStops.lines([], kind)).toBe("Aucune ligne rattachée à cet arrêt dans OpenStreetMap");
    expect(frStops.lines(["TER"], "station")).toBe("Lignes déclarées : TER");
  });

  it("nomme dans la liste vide tout ce qui a été cherché", () => {
    for (const word of ["bus", "tram", "gare", "halte", "gare routière", "remontée", "embarcadère"]) expect(frStops.none.start).toContain(word);
  });

  it("plafonne la liste à vingt sans écarter la gare, la halte ni la gare routière derrière les arrêts de bus", () => {
    const buses = Array.from({ length: 25 }, (_, index) => busStop(index + 1, 45.0502 + index * 0.0003, { name: `Bus ${index + 1}` }));
    const stops = parse(
      ...buses,
      node(100, 45.0595, { railway: "station", name: "Gare" }),
      node(101, 45.0605, { railway: "halt", name: "Halte" }),
      node(102, 45.0615, { amenity: "bus_station", name: "Gare routière" }),
    );
    const listed = listedStops(stops);
    expect(stops).toHaveLength(28);
    expect(listed).toHaveLength(STOPS_SHOWN);
    expect(listed.slice(-3).map((stop) => stop.name)).toEqual(["Gare", "Halte", "Gare routière"]);
    expect(listed.slice(0, 17).map((stop) => stop.name)).toEqual(buses.slice(0, 17).map((bus) => bus.tags.name));
    expect(listedStops(stops.slice(0, 3))).toEqual(stops.slice(0, 3));
  });
});
