import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { orientationLabel, parseSkitourOutings, parseSkitourTopo, parseSkitourTopos, skitourTopoUrl } from "@/features/itineraires/logique/skitour";
import { fetchSkitourTopo, fetchSkitourTopos } from "@/features/itineraires/donnees/skitour";
import { createSkitourSource } from "@/features/itineraires/donnees/skitour-server";

/**
 * Exemples JSON publiés par skitour.fr/api (lus le 24/12/2026) ; les sorties gardent leur forme mais leurs textes
 * sont inventés (licence NC-ND). Jamais essayé avec une vraie clé.
 */
const json = (name: string): unknown => JSON.parse(readFileSync(path.join("tests", "fixtures", "routes", `${name}.json`), "utf8"));
const answer = (body: unknown, status = 200) => Promise.resolve(Response.json(body, { status }));
const apiFetcher = () => vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url) => answer(json(url.includes("/sorties") ? "skitour-sorties" : url.includes("/topo/") ? "skitour-topo" : "skitour-topos")));
const POINT = { lat: 45.3, lng: 5.77 };

afterEach(() => vi.restoreAllMocks());

describe("lecture des réponses de Skitour", () => {
  it("garde les faits courts d'un topo", () => {
    expect(parseSkitourTopos(json("skitour-topos"))![0]).toEqual({
      id: 2, name: "Charmant Som, depuis les Cottaves", massif: "Chartreuse", startName: "Les Cottaves", startAltitude: 1090,
      at: { lat: 45.3119, lng: 5.77266 }, heightDiff: 780, orientation: "E", skiGrade: "2.3", difficulty: "R", exposure: "1",
    });
  });

  it("un champ absent, vide ou à zéro reste « non renseigné », jamais zéro", () => {
    const [topo] = parseSkitourTopos([{ id: "9", nom: "Nu", denivele: "0", dif_ski: "", depart: { latlon: ["", ""] } }])!;
    expect(topo).toEqual({ id: 9, name: "Nu", massif: null, startName: null, startAltitude: null, at: null, heightDiff: null, orientation: null, skiGrade: null, difficulty: null, exposure: null });
  });

  it("refuse l'erreur de l'API et tout ce qui n'est pas une liste", () => {
    expect(parseSkitourTopos({ ERROR: "type" })).toBeNull();
    expect(parseSkitourOutings({ ERROR: "type" })).toBeNull();
    expect(parseSkitourTopo({ ERROR: "type" }, 1)).toBeNull();
    expect(parseSkitourTopos([{ id: "x", nom: "Sans numéro" }, { id: "3" }])).toEqual([]);
  });

  it("d'une fiche, ne garde que l'auteur et les sommets, aucun texte", () => {
    const detail = parseSkitourTopo(json("skitour-topo"), 1);
    expect(detail).toEqual({ author: "Jeroen", summits: [{ name: "Le Queyrellet", altitude: 2776 }, { name: "Col de Beaubarnon", altitude: 2600 }] });
    expect(parseSkitourTopo(json("skitour-topo"), 2)).toBeNull();
  });

  it("d'une sortie, ne garde que la date et le lien", () => {
    const outings = parseSkitourOutings(json("skitour-sorties"))!;
    expect(Object.keys(outings[0]).sort()).toEqual(["day", "id", "url"]);
    expect(outings[0].url).toBe(`https://skitour.fr/sorties/${outings[0].id}`);
    expect(JSON.stringify(outings)).not.toMatch(/INVENT|Invent|photos/);
    // Du plus récent au plus ancien, jour de Paris.
    expect(outings.map((o) => o.day)).toEqual(["2022-12-02", "2022-12-01", "2022-11-30"]);
    expect(parseSkitourOutings([{ id: "5" }])).toEqual([{ id: 5, day: null, url: "https://skitour.fr/sorties/5" }]);
  });

  it("écrit l'orientation en français et construit l'adresse de la fiche", () => {
    expect(orientationLabel("SW")).toBe("SO");
    expect(orientationLabel("T")).toBe("T");
    expect(skitourTopoUrl(222)).toBe("https://skitour.fr/topos/222");
  });
});

describe("source Skitour côté serveur", () => {
  it("sans clé, aucune demande ne part", async () => {
    const fetcher = apiFetcher();
    const source = createSkitourSource({ key: "", fetcher });
    expect(await source.topos(POINT)).toEqual({ status: "failed" });
    expect(await source.topo(1)).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("envoie la clé en en-tête seulement, sans suivre de redirection, avec la position reçue", async () => {
    const fetcher = apiFetcher();
    const found = await createSkitourSource({ key: "secrete", fetcher, now: () => 5 }).topos(POINT);
    expect(found).toMatchObject({ status: "ok", receivedAt: 5 });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://skitour.fr/api/topos?ll=45.3%2C5.77");
    expect(init).toMatchObject({ headers: { cle: "secrete" }, redirect: "error" });
    expect(url).not.toContain("secrete");
    expect(JSON.stringify(found)).not.toContain("secrete");
  });

  it("une fiche demande le topo puis ses dernières sorties, gardées une heure", async () => {
    const fetcher = apiFetcher();
    let time = 0;
    const source = createSkitourSource({ key: "k", fetcher, now: () => time });
    expect(await source.topo(1)).toMatchObject({ status: "ok", topo: { author: "Jeroen" } });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["https://skitour.fr/api/topo/1", "https://skitour.fr/api/sorties?t=1&l=5"]);
    time = 59 * 60_000;
    await source.topo(1);
    expect(fetcher).toHaveBeenCalledTimes(2);
    time = 61 * 60_000;
    await source.topo(1);
    expect(fetcher).toHaveBeenCalledTimes(4);
  });

  it("plafonne à 30 demandes par minute et 900 par 24 heures", async () => {
    const fetcher = apiFetcher();
    let time = 0;
    const source = createSkitourSource({ key: "k", fetcher, now: () => time });
    const ask = (i: number) => source.topos({ lat: 45, lng: 6 + i / 100 });
    let n = 0;
    for (; n < 30; n += 1) await ask(n);
    expect(await ask(n)).toEqual({ status: "busy" });
    expect(fetcher).toHaveBeenCalledTimes(30);
    // Une réponse gardée reste servie quand le plafond est atteint.
    expect((await ask(0)).status).toBe("ok");
    for (let minute = 1; minute < 30; minute += 1) {
      time = minute * 60_000;
      for (let i = 0; i < 30; i += 1) await ask((n += 1));
    }
    expect(fetcher).toHaveBeenCalledTimes(900);
    time = 31 * 60_000;
    expect(await ask((n += 1))).toEqual({ status: "busy" });
    time = 24 * 3_600_000;
    expect((await ask((n += 1))).status).toBe("ok");
  });

  it("un échec n'est pas gardé et la clé ne va pas au journal", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetcher = vi.fn().mockRejectedValueOnce(new Error("cle secrete refusée")).mockImplementationOnce(() => answer({ ERROR: "cle secrete" }, 403)).mockImplementation(() => answer(json("skitour-topos")));
    const source = createSkitourSource({ key: "secrete", fetcher });
    expect((await source.topos(POINT)).status).toBe("failed");
    expect((await source.topos(POINT)).status).toBe("failed");
    expect((await source.topos(POINT)).status).toBe("ok");
    expect(JSON.stringify(warn.mock.calls.map((call) => call.map(String)))).not.toContain("secrete");
  });
});

describe("relais /api/itineraires/skitour", () => {
  const load = async (key: string) => {
    vi.resetModules();
    vi.stubEnv("SKITOUR_API_KEY", key);
    const { GET } = await import("@/app/api/itineraires/skitour/route");
    return (query: string) => GET(new Request(`http://localhost/api/itineraires/skitour${query}`));
  };
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sans clé : 404, rien ne part", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const get = await load("  ");
    expect((await get("?lat=45.3&lng=5.77")).status).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("refuse les paramètres hors forme, arrondit la position à 0,01°, ne rend jamais la clé", async () => {
    const fetcher = apiFetcher();
    vi.stubGlobal("fetch", fetcher);
    const get = await load("secrete");
    for (const query of ["", "?lat=45.3", "?lat=abc&lng=6", "?lat=10&lng=10", "?topo=0", "?topo=1.5", "?topo=../x", "?topo=1&lat=45.3&lng=5.77"]) {
      expect((await get(query)).status, query).toBe(400);
    }
    expect(fetcher).not.toHaveBeenCalled();
    const response = await get("?lat=45.30449&lng=5.77266");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(fetcher.mock.calls[0][0]).toBe("https://skitour.fr/api/topos?ll=45.3%2C5.77");
    expect(await response.text()).not.toContain("secrete");
    expect((await get("?topo=1")).status).toBe(200);
  });
});

describe("demande du navigateur au relais", () => {
  it("lit une réponse, un 429 et une panne", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetcher = vi.fn()
      .mockImplementationOnce(() => answer({ status: "ok", topos: [], receivedAt: 1 }))
      .mockImplementationOnce(() => answer({ status: "busy" }, 429))
      .mockRejectedValueOnce(new Error("réseau"));
    vi.stubGlobal("fetch", fetcher);
    expect((await fetchSkitourTopos(POINT)).status).toBe("ok");
    expect((await fetchSkitourTopo(1)).status).toBe("busy");
    expect((await fetchSkitourTopos(POINT)).status).toBe("failed");
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["/api/itineraires/skitour?lat=45.3&lng=5.77", "/api/itineraires/skitour?topo=1", "/api/itineraires/skitour?lat=45.3&lng=5.77"]);
    vi.unstubAllGlobals();
  });
});
