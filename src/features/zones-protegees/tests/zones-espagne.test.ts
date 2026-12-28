import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createZones } from "@/features/zones-protegees/donnees/zones";
import { parseSpain } from "@/features/zones-protegees/logique/layers";
import { AREA_BOUNDS, touched } from "@/features/zones-protegees/logique/zones";
import { crossings } from "../../../../scripts/lib/espaces-espagne.mjs";

/** Carré autour d'un point réel du parc : le fichier préparé n'est pas lu ici. */
const square = (lng: number, lat: number, half = 0.02) => ({
  type: "MultiPolygon",
  coordinates: [[[[lng - half, lat - half], [lng + half, lat - half], [lng + half, lat + half], [lng - half, lat + half], [lng - half, lat - half]]]],
});
const zone = (id: string, name: string, designation: string, community: string, lng: number, lat: number, extra: Record<string, unknown> = {}) => ({
  id, name, designation, community, geometry: square(lng, lat), ...extra,
});
const ORDESA = zone("ES1", "Ordesa y Monte Perdido", "Parque Nacional", "Aragón", 0.0, 42.65);
const AIGUES = zone("ES2", "Aigüestortes i Estany de Sant Maurici", "Parque Nacional", "Cataluña", 0.95, 42.57);
const DECLARATION = "https://www.lexnavarra.navarra.es/detalle.asp?r=1";
const LARRA = { ...zone("ES3", "Larra", "Reserva Natural", "Navarra", -0.77, 42.96), declared: { url: DECLARATION, date: "2009-05-08" } };
const MONUMENT = zone("ES4", "Mallos", "Monumento Natural", "Aragón", -0.73, 42.35);
const SITE = zone("ES5", "L’Albera", "Paraje Natural de Interés Nacional", "Cataluña", 2.95, 42.48);
const FILE = { dataDate: "décembre 2025", prepared: "2026-12-28", tolerance: 20, zones: [ORDESA, AIGUES, LARRA, MONUMENT, SITE] };

const line = (...points: Array<[number, number]>) => [{ points: points.map(([lon, lat]) => ({ lon, lat })) }];
const off = { enabled: false, url: "off" };
const provider = { ch: off, fr: off, frWfs: off, vorarlberg: off, bolzano: off, spain: { enabled: true, url: "/zones/pyrenees-espagne.json" } };
const ask = async (segments: ReturnType<typeof line>, body: unknown = FILE) => {
  const fetcher = vi.fn(async () => (body instanceof Response ? body.clone() : Response.json(body)));
  const answer = await createZones({ provider, fetcher }).find(segments);
  return { spain: answer["es-enp"], fetcher };
};

describe("espaces protégés des Pyrénées espagnoles", () => {
  it("trace dans Ordesa : le parc, son appellation telle que déclarée, les dates et la tolérance", async () => {
    const { spain, fetcher } = await ask(line([-0.05, 42.62], [0.0, 42.65]));
    expect(spain.status).toBe("ok");
    expect(spain.zones).toHaveLength(1);
    expect(spain.zones[0]).toMatchObject({
      name: "Ordesa y Monte Perdido", kind: "es-parc", status: "Parque Nacional", community: "Aragón",
      rule: null, period: null, prepared: "28/12/2026", tolerance: 20,
      date: { of: "etat", value: "décembre 2025" },
    });
    expect(spain.zones[0].link).toContain("https://www.miteco.gob.es/");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect((fetcher.mock.calls[0] as unknown[])[0]).toBe("/zones/pyrenees-espagne.json");
  });

  it("trace à travers Aigüestortes, sans point dedans", async () => {
    const { spain } = await ask(line([0.9, 42.57], [1.0, 42.57]));
    expect(spain.zones.map((found) => found.name)).toEqual(["Aigüestortes i Estany de Sant Maurici"]);
  });

  it("Navarre : le texte de déclaration est le lien, sur la seule ligne de la réserve", async () => {
    const { spain } = await ask(line([-0.77, 42.96], [-0.76, 42.96]));
    expect(spain.zones).toHaveLength(1);
    expect(spain.zones[0]).toMatchObject({ kind: "es-reserve", link: DECLARATION, declared: { date: "08/05/2009" } });
  });

  it("un texte de déclaration sans date reste un texte de déclaration", () => {
    const read = parseSpain({ ...FILE, zones: [{ ...LARRA, declared: { url: DECLARATION } }] })!;
    expect(read[0]).toMatchObject({ link: DECLARATION, declared: { date: null } });
  });

  it("monument naturel et site d’intérêt national gardent leur type", () => {
    const read = parseSpain(FILE)!;
    expect(read.map((found) => found.kind)).toEqual(["es-parc", "es-parc", "es-reserve", "es-monument", "es-site"]);
  });

  it("trace qui dépasse l’emprise : le fichier est lu", async () => {
    const { spain } = await ask(line([0.0, 43.6], [0.0, 42.65]));
    expect(spain.status).toBe("ok");
    expect(spain.zones.map((found) => found.name)).toEqual(["Ordesa y Monte Perdido"]);
  });

  it("hors ligne : échec, jamais « aucune zone »", async () => {
    const fetcher = vi.fn(async () => Promise.reject(new TypeError("Failed to fetch")));
    const answer = await createZones({ provider, fetcher }).find(line([0.0, 42.65], [0.01, 42.65]));
    expect(answer["es-enp"]).toEqual({ status: "failed", zones: [], hidden: false });
  });

  it("trace à cheval sur la frontière : le fichier est lu dès que le rectangle l'atteint", async () => {
    const { spain } = await ask(line([0.0, 42.8], [0.0, 42.65]));
    expect(spain.zones.map((found) => found.name)).toEqual(["Ordesa y Monte Perdido"]);
  });

  it("loin des Pyrénées (Chamonix, Barcelone) : rien n'est chargé", async () => {
    for (const segments of [line([6.86, 45.92], [6.87, 45.93]), line([2.15, 41.4], [2.2, 41.5])]) {
      const { spain, fetcher } = await ask(segments);
      expect(spain.status).toBe("outside");
      expect(fetcher).not.toHaveBeenCalled();
    }
  });

  it("fichier qui ne charge pas, vide ou illisible : échec, jamais « aucune zone »", async () => {
    for (const body of [new Response("", { status: 404 }), new Response("<html>"), {}, { ...FILE, zones: [] }, { ...FILE, zones: [{ ...ORDESA, geometry: null }] }]) {
      const { spain } = await ask(line([0.0, 42.65], [0.01, 42.65]), body);
      expect(spain).toEqual({ status: "failed", zones: [], hidden: false });
    }
  });

  it("sans date de préparation ou tolérance, le fichier est tenu pour illisible", () => {
    expect(parseSpain({ ...FILE, prepared: undefined })).toBeNull();
    expect(parseSpain({ ...FILE, tolerance: undefined })).toBeNull();
  });
});

describe("fichier livré", () => {
  const text = readFileSync("public/zones/pyrenees-espagne.json", "utf8");
  const zones = parseSpain(JSON.parse(text))!;
  const found = async (...points: Array<[number, number]>) => {
    const { spain } = await ask(line(...points), JSON.parse(text));
    return { status: spain.status, names: spain.zones.map((zone) => zone.name) };
  };

  it("l’emprise qui déclenche la lecture contient tous les contours livrés", () => {
    const [west, south, east, north] = AREA_BOUNDS.es;
    const outside = zones.filter(({ geometry }) => geometry.flat(2).some(([lon, lat]) => lon < west || lon > east || lat < south || lat > north));
    expect(outside.map((zone) => zone.name)).toEqual([]);
  });

  it("lit l’ouest de la Navarre : Urederra, Basaura, Putxerri, Urbasa", async () => {
    expect((await found([-2.15, 42.8], [-1.99, 42.8])).names).toContain("Nacedero del Urederra");
    expect((await found([-2.122, 42.753], [-1.99, 42.753])).names).toContain("Basaura");
    expect((await found([-2.054, 42.966], [-1.99, 42.966])).names).toContain("Putxerri");
    expect((await found([-2.17, 42.84], [-2.13, 42.845])).names).toContain("Sierras de Urbasa y Andía");
  });

  // Le sommet du Puig Neulós est sur la frontière, à quelques dizaines de mètres hors du contour officiel.
  it("l’Albera sous le Puig Neulós", () => {
    expect(at(2.9466, 42.479)).toContain("Massís de l’Albera");
  });

  it("garde les trous : une enclave n’est pas dans le parc", () => {
    expect(at(1.2083, 42.4256)).not.toContain("Alt Pirineu");
  });

  it("n’a aucun contour qui se croise", () => {
    const crossed = zones.filter(({ geometry }) => geometry.some((polygon) => crossings(polygon) > 0));
    expect(crossed.map((zone) => zone.name)).toEqual([]);
  });
  const at = (lon: number, lat: number) => touched(zones, line([lon, lat], [lon + 0.001, lat])).map((zone) => zone.name);

  it("reste sous 1,5 Mo", () => {
    expect(text.length).toBeLessThan(1_500_000);
  });

  it("place Ordesa, Aigüestortes et Larra là où ils sont, et rien à Chamonix ni à Jaca", () => {
    expect(at(0.041, 42.648)).toContain("Ordesa y Monte Perdido");
    expect(at(1.0, 42.585)).toContain("Aigüestortes i Estany de Sant Maurici");
    expect(at(-0.77, 42.96)).toContain("Larra");
    expect(at(6.87, 45.92)).toEqual([]);
    expect(at(-0.549, 42.57)).toEqual([]);
  });
});
