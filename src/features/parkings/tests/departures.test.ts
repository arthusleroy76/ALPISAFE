import { afterEach, describe, expect, it, vi } from "vitest";
import { createDepartures } from "@/features/parkings/donnees/departures";
import { departureDay, inSwitzerland, matchStations, MAX_PAGES, PAGE_SIZE, readBoard, serviceToday, tooFarAhead } from "@/features/parkings/logique/departures";
import { parseStops, type Stop } from "@/features/parkings/logique/stops";
import { frDepartures } from "@/shared/i18n/fr-departs";

const TODAY = "2026-12-28";
const DAY = "2027-01-16";
const provider = { enabled: true, url: "https://transport.example/v1" };
const GOESCHENEN = { lat: 46.665981, lng: 8.588379 };

/** Réponse de `/v1/locations` à Göschenen lue le 28/12/2026, réduite : le car et le train sont à 38 m l'un de l'autre. */
const goeschenen = {
  stations: [
    { id: "8573106", name: "Göschenen, Bahnhof", coordinate: { type: "WGS84", x: 46.665981, y: 8.588379 }, icon: "bus" },
    { id: "8505119", name: "Göschenen", coordinate: { type: "WGS84", x: 46.665814, y: 8.58881 }, icon: "train" },
    { id: "8591899", name: "Göschenen, Ausserdorf", coordinate: { type: "WGS84", x: 46.668249, y: 8.589556 }, icon: "bus" },
  ],
};

type Row = { at: string; to?: string; number?: string; category?: string; delay?: number | null; cancelled?: boolean };
const board = (name: string, rows: Row[]) => ({
  station: { name },
  stationboard: rows.map(({ at, to = "Les Haudères, centre", number = "382", category = "B", delay = null, cancelled = false }) =>
    ({ stop: { departure: `${at}:00+0100`, delay }, category, number, to, cancelled })),
});
const noArrival = (name: string) => board(name, []);

const stop = (extra: Partial<Stop> = {}): Stop => ({
  id: 1, type: "node", kind: "bus", name: "Arrêt", lat: 46.0246, lng: 7.4811, positions: [{ lat: 46.0246, lng: 7.4811 }], distanceM: 10,
  lines: [], networks: [], operators: [], website: null, pages: [], modified: null, ...extra,
});
const station = (id: string, name: string, x = 46.0246, y = 7.4811, icon: string | null = "bus") => ({ id, name, icon, coordinate: { x, y } });

/** Un faux service : les arrêts autour d'un point, puis les tableaux par identifiant. */
function fake(locations: (url: URL) => object, boards: (url: URL) => object) {
  const asked: URL[] = [];
  const fetcher = async (address: string) => {
    const url = new URL(address);
    asked.push(url);
    return new Response(JSON.stringify(url.pathname.endsWith("/locations") ? locations(url) : boards(url)));
  };
  return { asked, find: createDepartures({ provider, fetcher, now: () => Date.parse("2026-12-28T10:00:00Z") }) };
}
const arolla = (departures: Row[], arrivals: Row[] = []) =>
  fake(() => ({ stations: [station("1", "Arolla, poste")] }), (url) => board("Arolla, poste", url.searchParams.get("type") === "arrival" ? arrivals : departures));
const found = async (service: ReturnType<typeof fake>, at = stop(), day = DAY) => {
  const result = await service.find(at, day, TODAY);
  if (result.status !== "ok") throw new Error(result.status);
  return result;
};

describe("le bouton suisse", () => {
  it("n'apparaît que pour un arrêt dans le contour de la Suisse", () => {
    expect(inSwitzerland({ lat: 46.0246, lng: 7.4811 })).toBe(true);
    expect(inSwitzerland(GOESCHENEN)).toBe(true);
    // Chamonix, Aoste, Grenoble.
    for (const point of [{ lat: 45.9237, lng: 6.8694 }, { lat: 45.737, lng: 7.315 }, { lat: 45.19, lng: 5.72 }]) expect(inSwitzerland(point)).toBe(false);
  });

  it("garde les arrêts de la frontière, à 2 km près du contour simplifié", () => {
    // Chiasso gare, Gondo, Martina, hospice du Grand-Saint-Bernard, Campocologno.
    for (const [lat, lng] of [[45.832, 9.031], [46.196, 8.14], [46.886, 10.464], [45.869, 7.17], [46.239, 10.144]]) {
      expect(inSwitzerland({ lat, lng }), `${lat},${lng}`).toBe(true);
    }
  });
});

describe("appariement", () => {
  it("garde les arrêts à 50 m au plus, avec un identifiant, du type qui convient", () => {
    expect(matchStations(goeschenen, GOESCHENEN, "bus")).toEqual([{ id: "8573106", name: "Göschenen, Bahnhof" }]);
    expect(matchStations(goeschenen, GOESCHENEN, "station")).toEqual([{ id: "8505119", name: "Göschenen" }]);
    expect(matchStations(goeschenen, GOESCHENEN, "lift")).toEqual([]);
  });

  it("tolère un type absent, écarte un résultat sans identifiant ou à plus de 50 m", () => {
    const json = { stations: [{ ...station("2", "Sans type"), icon: undefined }, station("3", "Type nul", 46.0246, 7.4811, null), { ...station("4", "Adresse"), id: null }, station("5", "Loin", 46.0252)] };
    expect(matchStations(json, { lat: 46.0246, lng: 7.4811 }, "bus")?.map((s) => s.id)).toEqual(["2", "3"]);
  });

  // Relevés du 28/12/2026 : nœuds OpenStreetMap `railway=station` + `station=funicular`, arrêts suisses classés « cableway ».
  it("trouve la gare d'un funiculaire, classée « cableway » par le service", () => {
    const sunnegga = { stations: [station("8530213", "Sunnegga", 46.0173, 7.769996, "cableway")] };
    expect(matchStations(sunnegga, { lat: 46.0172947, lng: 7.7700623 }, "station")).toEqual([{ id: "8530213", name: "Sunnegga" }]);
    const stoos = { stations: [station("8505090", "Schwyz Stoosbahn (Talstation)", 46.9912364, 8.6733895, "cableway")] };
    expect(matchStations(stoos, { lat: 46.9912364, lng: 8.6733895 }, "halt")).toHaveLength(1);
    expect(matchStations(stoos, { lat: 46.9912364, lng: 8.6733895 }, "lift")).toHaveLength(1);
    expect(matchStations(stoos, { lat: 46.9912364, lng: 8.6733895 }, "bus")).toEqual([]);
  });

  it("rend null pour une réponse illisible", () => {
    expect(matchStations({}, GOESCHENEN, "bus")).toBeNull();
  });

  it("garde toutes les positions fusionnées et les apparie chacune, sans doublon", async () => {
    // Deux quais à 120 m l'un de l'autre.
    const node = (id: number, lat: number) => ({ type: "node", id, lat, lon: 7.4811, tags: { highway: "bus_stop", name: "Mairie" } });
    const [merged] = parseStops({ elements: [node(1, 46.0246), node(2, 46.02568)] }, { lat: 46.0246, lng: 7.4811 }, TODAY)!;
    expect(merged.positions).toEqual([{ lat: 46.0246, lng: 7.4811 }, { lat: 46.02568, lng: 7.4811 }]);
    const service = fake(
      (url) => ({ stations: Number(url.searchParams.get("x")) > 46.025 ? [station("2", "Mairie, nord", 46.02568), station("1", "Mairie", 46.02568)] : [station("1", "Mairie")] }),
      (url) => {
        const north = url.searchParams.get("id") === "2";
        return board(north ? "Mairie, nord" : "Mairie", url.searchParams.get("type") === "arrival" ? [] : [{ at: `${DAY}T08:00`, to: north ? "Retour" : "Aller" }]);
      },
    );
    const result = await found(service, merged);
    expect(result.passages.map((p) => p.to)).toEqual(["Aller", "Retour"]);
    expect(result.stations).toEqual(["Mairie", "Mairie, nord"]);
    expect(service.asked.filter((url) => url.searchParams.get("id") === "1" && url.searchParams.get("type") !== "arrival")).toHaveLength(1);
  });

  it("dit qu'aucun arrêt ne correspond, sans demander de tableau", async () => {
    const service = fake(() => ({ stations: [station("5", "Loin", 46.03)] }), () => noArrival("x"));
    expect(await service.find(stop(), DAY, TODAY)).toEqual({ status: "unmatched" });
    expect(service.asked).toHaveLength(1);
  });
});

describe("date", () => {
  it("prend celle de la sortie, sinon aujourd'hui, jamais une date passée", () => {
    expect(departureDay("2027-01-16", TODAY)).toBe("2027-01-16");
    for (const outing of ["", "2026-12-01", "bientôt"]) expect(departureDay(outing, TODAY)).toBe(TODAY);
  });

  it("refuse une date vide ou passée, sans la remplacer ni rien demander", async () => {
    const service = arolla([]);
    for (const day of ["", "2026-12-27", "bientôt"]) expect(await service.find(stop(), day, TODAY), day).toEqual({ status: "bad-day" });
    expect(service.asked).toHaveLength(0);
  });

  describe("sur un appareil réglé ailleurs qu'en Suisse", () => {
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("tient avant 04 h, heure suisse, la journée de la veille pour celle en cours", () => {
      for (const zone of ["America/New_York", "Asia/Tokyo"]) {
        vi.stubEnv("TZ", zone);
        // 00 h 30, 03 h 59 puis 04 h 00 à Zurich, le 29/12.
        expect(serviceToday(Date.parse("2026-12-28T23:30:00Z")), zone).toBe("2026-12-28");
        expect(serviceToday(Date.parse("2026-12-29T02:59:00Z")), zone).toBe("2026-12-28");
        expect(serviceToday(Date.parse("2026-12-29T03:00:00Z")), zone).toBe("2026-12-29");
        // Heure d'été : 04 h à Zurich est à 02 h 00 UTC.
        expect(serviceToday(Date.parse("2027-03-28T02:00:00Z")), zone).toBe("2027-03-28");
        expect(serviceToday(Date.parse("2027-03-28T01:59:00Z")), zone).toBe("2027-03-27");
      }
    });
  });

  it("n'appelle pas le service au-delà de 80 jours", async () => {
    expect(tooFarAhead("2027-03-18", TODAY)).toBe(false);
    expect(tooFarAhead("2027-03-19", TODAY)).toBe(true);
    const service = arolla([]);
    expect(await service.find(stop(), "2027-07-17", TODAY)).toEqual({ status: "too-far" });
    expect(service.asked).toHaveLength(0);
  });

  it("borne la journée de 04 h à 04 h le lendemain et dit la nuit suivante", async () => {
    const result = await found(arolla([{ at: "2027-01-16T03:59" }, { at: "2027-01-16T04:00" }, { at: "2027-01-17T00:11" }, { at: "2027-01-17T03:59" }, { at: "2027-01-17T04:00" }]));
    expect(result.passages.map((p) => [p.time, p.nextNight])).toEqual([["04:00", false], ["00:11", true], ["03:59", true]]);
    expect(frDepartures.time("00:11", true)).toBe("00:11 (nuit suivante)");
  });

  it("tient la nuit du changement d'heure du 28/03/2027", async () => {
    const rows = [{ at: "2027-03-27T23:50" }, { at: "2027-03-28T01:59" }, { at: "2027-03-28T03:05" }, { at: "2027-03-28T04:00" }];
    const before = await arolla(rows).find(stop(), "2027-03-27", "2027-01-20");
    expect(before.status === "ok" && before.passages.map((p) => p.time)).toEqual(["23:50", "01:59", "03:05"]);
    const after = await arolla(rows).find(stop(), "2027-03-28", "2027-01-20");
    expect(after.status === "ok" && after.passages.map((p) => [p.time, p.nextNight])).toEqual([["04:00", false]]);
  });
});

describe("demandes au service", () => {
  it("envoie la position, puis demande départs et arrivées avec les suppressions et les seuls champs lus", async () => {
    const service = arolla([]);
    await found(service);
    const [locations, departures, arrivals] = service.asked;
    expect(Object.fromEntries(locations.searchParams)).toMatchObject({ x: "46.0246", y: "7.4811", type: "station" });
    expect(Object.fromEntries(departures.searchParams)).toMatchObject({ id: "1", datetime: "2027-01-16 04:00", limit: "100", showCancelled: "1" });
    expect(departures.searchParams.get("type")).toBeNull();
    expect(arrivals.searchParams.get("type")).toBe("arrival");
    expect(departures.searchParams.getAll("fields[]")).toContain("stationboard/stop/departure");
    expect(departures.searchParams.getAll("fields[]")).toContain("station/name");
  });

  it("garde la réponse en mémoire, sans redemander", async () => {
    const service = arolla([{ at: `${DAY}T09:11` }]);
    const first = await found(service);
    expect(await found(service)).toBe(first);
    expect(service.asked).toHaveLength(3);
  });

  it("redemande le jour même après 2 minutes, et dès que le jour de la demande ou les positions changent", async () => {
    let clock = Date.parse("2026-12-28T10:00:00Z");
    let asked = 0;
    const find = createDepartures({
      provider, now: () => clock,
      fetcher: async (address) => {
        asked += 1;
        return new Response(JSON.stringify(address.includes("/locations") ? { stations: [station("1", "Arolla, poste")] } : board("Arolla, poste", [])));
      },
    });
    const count = async (at: Stop, day: string, today: string) => {
      const before = asked;
      await find(at, day, today);
      return asked - before;
    };
    expect(await count(stop(), TODAY, TODAY)).toBe(3);
    clock += 119_000;
    expect(await count(stop(), TODAY, TODAY)).toBe(0);
    clock += 2_000;
    expect(await count(stop(), TODAY, TODAY)).toBe(3);
    expect(await count(stop(), DAY, TODAY)).toBe(3);
    clock += 600_000;
    expect(await count(stop(), DAY, TODAY)).toBe(0);
    expect(await count(stop(), DAY, "2026-12-29")).toBe(3);
    const twoSides = stop({ positions: [{ lat: 46.0246, lng: 7.4811 }, { lat: 46.0247, lng: 7.4811 }] });
    expect(await count(twoSides, DAY, "2026-12-29")).toBe(4);
  });

  it("dit en échec une station nulle, un tableau absent, un service injoignable ou éteint", async () => {
    const matched = () => ({ stations: [station("1", "Arolla, poste")] });
    for (const answer of [{ station: null, stationboard: [] }, { station: { name: "Arolla, poste" } }]) {
      expect(await fake(matched, () => answer).find(stop(), DAY, TODAY)).toEqual({ status: "failed", stations: ["Arolla, poste"] });
    }
    expect(await createDepartures({ provider, fetcher: async () => { throw new TypeError("coupé"); } })(stop(), DAY, TODAY)).toEqual({ status: "failed" });
    expect(await createDepartures({ provider, fetcher: async () => new Response("{}", { status: 429 }) })(stop(), DAY, TODAY)).toEqual({ status: "failed" });
    expect(await createDepartures({ provider: { ...provider, enabled: false } })(stop(), DAY, TODAY)).toEqual({ status: "failed" });
  });

  it("ne garde pas un échec", async () => {
    let calls = 0;
    const find = createDepartures({ provider, fetcher: async () => { calls += 1; throw new TypeError("coupé"); } });
    await find(stop(), DAY, TODAY);
    await find(stop(), DAY, TODAY);
    expect(calls).toBe(2);
  });
});

describe("liste coupée", () => {
  const at = (minute: number) => `${DAY}T${String(6 + Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
  /** `total` départs, un par minute ; chaque page commence à l'heure demandée et rend une ou deux lignes de plus que `limit`. */
  const many = (total: number, extra = 1) =>
    fake(
      () => ({ stations: [station("1", "Sion")] }),
      (url) => {
        if (url.searchParams.get("type") === "arrival") return noArrival("Sion");
        const from = url.searchParams.get("datetime")!.replace(" ", "T");
        const rows = Array.from({ length: total }, (_, i) => ({ at: at(i), number: String(i) })).filter((row) => row.at >= from);
        return board("Sion", rows.slice(0, Number(url.searchParams.get("limit")) + extra));
      },
    );

  it("reprend à l'heure du dernier passage, sans doublon", async () => {
    const service = many(150);
    const result = await found(service);
    expect(result.passages).toHaveLength(150);
    expect(result.cut).toEqual([]);
    expect(service.asked[2].searchParams.get("datetime")).toBe(at(PAGE_SIZE).replace("T", " "));
  });

  it("s'arrête à trois pages et le dit, même quand le service rend 101 ou 102 lignes", async () => {
    for (const extra of [0, 1, 2]) {
      const service = many(500, extra);
      const result = await found(service);
      expect(result.cut, `${extra}`).toEqual([{ station: "Sion", time: expect.stringMatching(/^\d{2}:\d{2}$/), nextNight: false }]);
      expect(service.asked.filter((url) => url.searchParams.get("id") && url.searchParams.get("type") !== "arrival")).toHaveLength(MAX_PAGES);
    }
  });

  it("dit quel arrêt est coupé et à partir de quelle heure, quand un autre va plus loin", async () => {
    const service = fake(
      () => ({ stations: [station("1", "A"), station("2", "B")] }),
      (url) => {
        const north = url.searchParams.get("id") === "2";
        if (url.searchParams.get("type") === "arrival") return board(north ? "B" : "A", []);
        if (north) return board("B", [{ at: `${DAY}T23:00` }]);
        const from = url.searchParams.get("datetime")!.replace(" ", "T");
        return board("A", Array.from({ length: 500 }, (_, i) => ({ at: at(i), number: String(i) })).filter((row) => row.at >= from).slice(0, 101));
      },
    );
    const result = await found(service);
    expect(result.cut).toEqual([{ station: "A", time: at(300).slice(11), nextNight: false }]);
    expect(frDepartures.cut("A", "11:00", false)).toBe("Liste coupée : à « A », des passages après 11:00 manquent.");
  });

  it("ne tient pas pour coupée une page pleine qui sort de la journée", async () => {
    const rows = [...Array.from({ length: 99 }, (_, i) => ({ at: at(i), number: String(i) })), { at: "2027-01-17T05:00" }];
    const result = await found(arolla(rows));
    expect(result.cut).toEqual([]);
    expect(result.passages).toHaveLength(99);
  });
});

describe("suppressions, retards, terminus", () => {
  it("garde un passage supprimé, marqué", async () => {
    const result = await found(arolla([{ at: `${DAY}T09:11`, cancelled: true }]));
    expect(result.passages).toMatchObject([{ time: "09:11", cancelled: true }]);
    expect(frDepartures.cancelled).toBe("supprimé");
  });

  it("ne dit un retard que le jour même et au-dessus de 0 ; null veut dire « pas de prévision »", async () => {
    const rows = (day: string) => [{ at: `${day}T09:00`, delay: 5 }, { at: `${day}T10:00`, delay: 0 }, { at: `${day}T11:00`, delay: null }];
    expect((await found(arolla(rows(TODAY)), stop(), TODAY)).passages.map((p) => p.delayMin)).toEqual([5, null, null]);
    expect((await found(arolla(rows(DAY)))).passages.map((p) => p.delayMin)).toEqual([null, null, null]);
    expect(frDepartures.delay(5)).toBe("Retard annoncé : 5 min");
  });

  /** Relevés du 28/12/2026 (16/01/2027), réduits : deux terminus et un arrêt de passage. */
  it("ne garde des arrivées que celles dont la destination est l'arrêt, marquées « arrivée »", async () => {
    const saasFee = await found(
      fake(
        () => ({ stations: [station("1", "Saas-Fee, Busterminal")] }),
        (url) => url.searchParams.get("type") === "arrival"
          ? board("Saas-Fee, Busterminal", [{ at: `${DAY}T05:29`, number: "511", to: "Saas-Fee, Busterminal" }, { at: `${DAY}T06:00`, number: "511", to: "Saas-Almagell, Sportplatz" }])
          : board("Saas-Fee, Busterminal", [{ at: `${DAY}T06:00`, number: "511", to: "Saas-Almagell, Sportplatz" }]),
      ),
    );
    expect(saasFee.passages.map((p) => [p.time, p.arrival])).toEqual([["05:29", true], ["06:00", false]]);
    const isenfluh = await found(arolla([], [{ at: `${DAY}T08:47`, number: "142", to: "Arolla, poste" }]));
    expect(isenfluh.passages).toMatchObject([{ arrival: true }]);
    const jaun = await found(arolla([{ at: `${DAY}T05:33`, to: "Gruyères, ville" }], [{ at: `${DAY}T05:33`, to: "Gruyères, ville" }]));
    expect(jaun.passages.map((p) => p.arrival)).toEqual([false]);
    expect(frDepartures.arrival).toBe("arrivée");
  });

  it("lit un tableau réduit : ligne, destination, heure", () => {
    expect(readBoard(board("X", [{ at: `${DAY}T05:33`, number: "260", to: "Gruyères, ville" }]))).toEqual({
      name: "X", passages: [{ at: `${DAY}T05:33`, line: "Bus 260", to: "Gruyères, ville", cancelled: false, delayMin: null }],
    });
  });
});

describe("textes de l'avis montagne", () => {
  it("sont posés mot pour mot", () => {
    expect(frDepartures.planned).toBe("Horaire prévu, pas une garantie de passage. Neige, route fermée ou changement peuvent annuler une course, et cette liste peut ne pas le montrer. Vérifie auprès de l’exploitant avant de partir, surtout pour le retour.");
    expect(frDepartures.booking).toBe("Certaines courses se réservent, parfois la veille. Cette liste ne le signale pas : vérifie auprès de l’exploitant.");
    expect(frDepartures.empty).toBe("Aucun départ renvoyé pour ce jour. Cela ne dit pas s’il en passe : vérifie auprès de l’exploitant.");
    expect(frDepartures.tooFar).toBe("Date à plus de 80 jours : AlpiSafe ne demande pas ces horaires. Regarde chez l’exploitant.");
    expect(frDepartures.unmatched).toBe("Aucun arrêt correspondant à moins de 50 m dans l’horaire suisse. Cela ne dit rien des passages ici.");
    expect(frDepartures.source("28/12 à 11:00")).toBe("Horaires : opentransportdata.swiss, via transport.opendata.ch. Demandé le 28/12 à 11:00.");
    expect(frDepartures.sent).toBe("La position de cet arrêt part vers transport.opendata.ch, qui garde les demandes 30 jours.");
  });

  it("ne dit ni « premier » ni « dernier »", () => {
    const texts = JSON.stringify(Object.values(frDepartures).map((value) => (typeof value === "function" ? String(value) : value)));
    expect(texts).not.toMatch(/premi[eè]|dernier/i);
  });
});
