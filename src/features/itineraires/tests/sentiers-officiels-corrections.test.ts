import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { chainLines } from "@/features/itineraires/logique/chain";
import { placeTexts } from "@/shared/i18n/fr-lieu-date";
import { cleanHtml, groupHgRecords, officialTouched, parseHgRoute, parseNavarre, navarreSummaries, parsePacaList, parsePacaRoute } from "@/features/itineraires/logique/official";
import { officialCredits } from "@/features/itineraires/logique/official-sets";
import { modifiedLabel } from "@/features/itineraires/logique/routes";
import { createOfficialServer } from "@/features/itineraires/donnees/official-server";
import { createRoutes } from "@/features/itineraires/donnees/routes";
import { routeToGpx } from "@/features/itineraires/logique/route-gpx";
import { routesDisclosure } from "@/features/itineraires/logique/disclosure";
import RouteComparator from "@/features/itineraires/composants/RouteComparator";
import { buildProgramme, creditOf, readProgramme, encodeProgramme, programmeText } from "@/features/programme/logique/programme";
import { parseGpx } from "@/shared/gpx/parse";
import { routeFileName } from "@/shared/validation/links";

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const paca = fixture("paca-wfs.json");
const hgExport = fixture("hg-export.json");
const navarre = fixture("navarre-wfs.json");
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const on = (url: string) => ({ enabled: true, url });
const off = { enabled: false, url: "" };
const PROVIDER = { c2c: on("x"), osm: off, ch: off, paca: on("/x"), hg: on("/x"), nav: on("/data/nav.json") };
const C2C = { source: "c2c", id: 1, name: "X", activities: ["hiking"], grades: [], heightDiffUp: null, elevationMax: null, hasGeometry: false, bbox: null, at: null };
const sheets = () => [
  parsePacaRoute({ features: [paca.features[0]] })!,
  parseHgRoute(hgExport, "Le lac vert", "2026-12-27")!,
  parseNavarre(navarre)![0],
];

/** Points en mètres environ autour d'un lieu fictif : 0,001° de latitude ≈ 111 m. */
const p = (n: number, e = 0) => ({ lat: 44 + n / 1000, lon: 6 + e / 1000 });
const line = (...points: Array<[number, number?]>) => points.map(([n, e]) => p(n, e));

describe("ordre des morceaux", () => {
  it("chaîne et oriente par les extrémités, quel que soit l'ordre du jeu", () => {
    const found = chainLines([line([2], [3]), line([0], [1]), line([2], [1])]);
    expect(found).toEqual({ segments: [line([0], [1], [2], [3])], gaps: false, unordered: false });
  });
  it("une boucle reste une ligne fermée", () => {
    const found = chainLines([line([0, 0], [1, 0]), line([1, 1], [0, 1]), line([1, 0], [1, 1]), line([0, 1], [0, 0])]);
    expect(found.unordered).toBe(false);
    expect(found.segments).toHaveLength(1);
    expect(found.segments[0]).toHaveLength(5);
  });
  it("un embranchement : les morceaux sont gardés, l'ordre est dit inconnu, sans trou", () => {
    const lines = [line([0], [1]), line([1], [2]), line([1, 0], [1, 1])];
    expect(chainLines(lines)).toEqual({ segments: lines, gaps: false, unordered: true });
  });
  it("deux groupes de deux qui ne se touchent pas : un trou, et aucun ordre forcé", () => {
    const lines = [line([0], [1]), line([1], [2]), line([10], [11]), line([11], [12])];
    expect(chainLines(lines)).toEqual({ segments: lines, gaps: true, unordered: true });
  });
  it("un bout de quelques mètres au raccord ne fait pas un embranchement", () => {
    const stub = [p(1), { lat: 44.00101, lon: 6 }];
    expect(chainLines([line([0], [1]), stub, line([1], [2])]).unordered).toBe(false);
  });
  it("Haute-Garonne et Chemins des Parcs passent par le même chaînage", () => {
    const feature = (coordinates: number[][][]) => ({ properties: { nom_itineraire: "A", type_itineraire: "PR (x)" }, geometry: { type: "MultiLineString", coordinates } });
    const hg = parseHgRoute({ features: [feature([[[6, 44.002], [6, 44.001]]]), feature([[[6, 44], [6, 44.001]]])] }, "A", null)!;
    expect(hg.segments).toHaveLength(1);
    expect(hg.unordered).toBeUndefined();
    const split = parseHgRoute({ features: [feature([[[6, 44], [6, 44.001]], [[6, 44.01], [6, 44.011]]])] }, "A", null)!;
    expect(split).toMatchObject({ gaps: true, unordered: true });
    const park = parsePacaRoute({ features: [{ ...paca.features[0], geometry: { type: "MultiLineString", coordinates: [[[6, 44.002], [6, 44.001]], [[6, 44], [6, 44.001]]] } }] })!;
    expect(park.segments).toHaveLength(1);
  });
  it("l'ordre inconnu suit la trace dans le GPX", () => {
    const route = { ...sheets()[1], unordered: true };
    const whole = { ...sheets()[1], unordered: undefined };
    expect(parseGpx(routeToGpx(route, "2026-12-28")).origin?.unordered).toBe(true);
    expect(parseGpx(routeToGpx(whole, "2026-12-28")).origin?.unordered).toBeUndefined();
  });
});

describe("lecture des jeux", () => {
  it("Haute-Garonne : GR et PR seulement, sens inverse et autre nom écartés", () => {
    const rows = ["PR (sentier de Promenade et Randonnée)", "GR (sentier de Grande Randonnée)", "RPV", "RPE", "AUTRE"].map((type, i) => ({ nom_itineraire: `N${i}`, type_itineraire: type }));
    expect(groupHgRecords({ results: rows })!.map((r) => r.name)).toEqual(["N0", "N1"]);
    const feature = (name: string, type: string, coordinates: number[][]) => ({ properties: { nom_itineraire: name, type_itineraire: type }, geometry: { type: "LineString", coordinates } });
    const route = parseHgRoute({ features: [
      feature("A", "PR (x)", [[6, 44], [6, 44.001]]), feature("A", "PR (x)", [[6, 44.001], [6, 44]]),
      feature("B", "PR (x)", [[6, 44.5], [6, 44.501]]), feature("A", "RPV", [[6, 44.7], [6, 44.701]]),
    ] }, "A", null)!;
    expect(route.segments).toEqual([line([0], [1])]);
    expect(route.gaps).toBe(false);
  });
  it("Navarre : la seule zone demandée, sans altitude tant que son unité n'est pas écrite par la source", () => {
    const routes = parseNavarre(navarre)!;
    const zone = navarreSummaries(routes, [-0.98, 42.815, -0.86, 42.905]);
    expect(zone.map((r) => r.name).sort()).toEqual(routes.filter((r) => r.name.includes("Isaba")).map((r) => r.name).sort());
    expect(routes.length).toBeGreaterThan(zone.length);
    expect(zone[0].elevationMax).toBeNull();
    expect(routes[0].note).toContain("La date est la même pour toutes les étapes");
  });
  it("chacun des quatre parcs est demandé, et rien juste hors emprise", () => {
    const at = (lng: number, lat: number) => officialTouched([lng, lat, lng + 0.001, lat + 0.001]);
    for (const [lng, lat] of [[6.8, 44.7], [6.3, 43.8], [6.9, 43.8], [5.4, 44.3]]) expect(at(lng, lat)).toEqual(["paca"]);
    expect(at(6.1, 44.3)).toEqual([]);
    expect(at(5.4, 44.6)).toEqual([]);
  });
  it("les entités d'un texte de source ne restent pas à l'écran", () => {
    expect(cleanHtml("12&nbsp;km&sup2; &rarr; 3&frac12;&nbsp;h &inconnue1; fin")).toBe("12 km² → 3½ h fin");
  });
  it("le sens de la date suit le jeu", () => {
    const [park, hg, nav] = sheets();
    expect(modifiedLabel("off", park.id, "1 mai 2026")).toBe("Fiche datée du 1 mai 2026");
    expect(modifiedLabel("off", hg.id, "1 mai 2026")).toBe("Jeu mis à jour le 1 mai 2026");
    expect(modifiedLabel("off", nav.id, "1 mai 2026")).toBe("Couche datée du 1 mai 2026");
    expect(hg.note).toBe("La date est celle de la dernière mise à jour du jeu entier par le Département, pas d’une révision de cet itinéraire.");
  });
});

describe("relais : un plafond par source", () => {
  const providers = { paca: on("https://paca.test/ows"), hg: on("https://hg.test/ds") };
  const never = () => new Promise<Response>(() => {});
  const box = (i: number): [number, number, number, number] => [6 + i / 100, 44, 6.01 + i / 100, 44.01];
  it("DataSud muet ne fait pas refuser la Haute-Garonne ; la cinquième demande simultanée attend", async () => {
    const fetcher = vi.fn(async (...[url]: [string, RequestInit?]) => (url.startsWith("https://paca") ? never() : json({ results: [], metas: {} })));
    const server = createOfficialServer({ providers, fetcher });
    for (let i = 0; i < 4; i += 1) void server.list("paca", box(i));
    expect((await server.list("paca", box(9))).status).toBe("busy");
    expect((await server.list("hg", [0.5, 42.7, 0.6, 42.8])).status).toBe("ok");
    expect(fetcher.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });
  it("la trente et unième demande de la minute est refusée, le 429 de la source est dit « busy »", async () => {
    const server = createOfficialServer({ providers, fetcher: async () => json({ features: [] }), now: () => 1000 });
    for (let i = 0; i < 30; i += 1) expect((await server.list("paca", box(i))).status).toBe("ok");
    expect((await server.list("paca", box(31))).status).toBe("busy");
    expect((await createOfficialServer({ providers, fetcher: async () => json({}, 429) }).list("paca", box(0))).status).toBe("busy");
  });
  it("fiche d'un parc : le numéro et le parc lus dans la liste, avec le conseil", async () => {
    const fetcher = vi.fn<(url: string) => Promise<Response>>(async () => json({ features: [paca.features[0]] }));
    const id = parsePacaList(paca)![0].id;
    expect((await createOfficialServer({ providers, fetcher }).pacaRoute(id)).status).toBe("ok");
    const query = new URL(fetcher.mock.calls[0][0]).searchParams;
    expect(query.get("cql_filter")).toContain("id=25657 AND name='PNR Queyras'");
    expect(query.get("propertyName")).toContain("advice_fr");
  });
  it("Haute-Garonne : la liste porte la date du jeu", async () => {
    const fetcher = async (url: string) => json(url.includes("/records") ? { results: [{ nom_itineraire: "A", type_itineraire: "PR (x)" }] } : { metas: { default: { modified: "2026-12-27T08:00:00+00:00" } } });
    const found = await createOfficialServer({ providers, fetcher }).list("hg", [0.5, 42.7, 0.6, 42.8]);
    expect(found.status === "ok" && found.routes[0].modified).toBe("2026-12-27");
  });
});

describe("source lente", () => {
  afterEach(() => vi.useRealTimers());
  const QUEYRAS = { lat: 44.7, lng: 6.87 };
  it("une source qui ne répond jamais ne retient pas la liste", async () => {
    const fetcher = async (url: string) => (url.includes("source=paca") ? new Promise<Response>(() => {}) : json({ status: "ok", routes: [C2C], cut: false }));
    const found = await createRoutes({ provider: PROVIDER, fetcher }).list(QUEYRAS, "", () => {});
    expect(found.routes.map((r) => r.source)).toEqual(["c2c"]);
    expect(found.pending).toEqual(["Chemins des Parcs"]);
    expect(found.officialAsked).toEqual(["Chemins des Parcs"]);
  });
  it("sa réponse s'ajoute ensuite à la fin, sans déplacer les lignes déjà lues", async () => {
    let answer!: (response: Response) => void;
    const slow = new Promise<Response>((resolve) => { answer = resolve; });
    const fetcher = async (url: string) => (url.includes("source=paca") ? slow : json({ status: "ok", routes: [C2C], cut: false }));
    const updates: Array<{ routes: Array<{ source: string }>; pending?: string[]; late?: number }> = [];
    await createRoutes({ provider: PROVIDER, fetcher }).list(QUEYRAS, "", (next) => updates.push(next));
    answer(json({ status: "ok", routes: parsePacaList(paca) }));
    await vi.waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0].routes.map((r) => r.source)).toEqual(["c2c", "off", "off"]);
    expect(updates[0]).toMatchObject({ pending: [], late: 2 });
  });
  it("en échec : elle reste comptée comme demandée et se redemande", async () => {
    const fetcher = async (url: string) => (url.includes("source=paca") ? json({ status: "busy" }, 429) : json({ status: "ok", routes: [], cut: false }));
    const found = await createRoutes({ provider: PROVIDER, fetcher }).list(QUEYRAS, "");
    expect(found.officialAsked).toEqual(["Chemins des Parcs"]);
    expect(found.officialFailed).toEqual(["Chemins des Parcs"]);
  });
});

describe("attribution partout", () => {
  it("le crédit d'une liste nomme l'éditeur et sa licence", () => {
    const [credit] = officialCredits(parsePacaList(paca)!);
    expect(credit).toMatchObject({ licence: { name: "Licence Ouverte 2.0" } });
    expect(credit.text).toContain("Chemins des Parcs, PNR Queyras");
  });
  it("les trois jeux se relisent d'un GPX, éditeur, licence et date dans <copyright>", () => {
    for (const route of sheets()) {
      const gpx = routeToGpx(route, "2026-12-28");
      expect(parseGpx(gpx).origin).toMatchObject({ id: route.id, licence: route.licence, pageUrl: route.pageUrl, modified: route.modified });
      const author = /<copyright author="([^"]*)"/.exec(gpx)![1];
      expect(author).toContain(route.licence.name.slice(0, 20));
      expect(gpx).toContain(route.licence.url);
      expect(author).toMatch(/(Fiche datée du|Jeu mis à jour le|Couche datée du) \d/);
    }
    expect(routeFileName("off", sheets()[0].id)).toBe(`sentier-publie-${sheets()[0].id}.gpx`);
  });
  it("le programme partagé nomme l'éditeur, la licence et la date ; un ancien lien reste lisible", () => {
    for (const route of sheets()) {
      const credit = creditOf({ name: "n", where: "", lat: 44, lng: 6, source: "off", id: route.id, dated: route.modified! });
      expect(credit.text).toContain(route.licence.name.replace(/\)$/, ""));
      expect(credit.text).toMatch(/(Fiche datée du|Jeu mis à jour le|Couche datée du) \d/);
      expect(credit.links.map((l) => l.href)).toEqual(expect.arrayContaining([route.pageUrl, route.licence.url]));
    }
    const route = sheets()[2];
    const outing = {
      title: "t", status: "preparation", details: { date: "", days: "1", participants: [] }, planB: { note: "", limit: "", checkpoint: "" }, checkpoints: [], checklist: [], dayStarts: [], timing: { start: "" },
      prep: { place: { kind: "itineraire", name: route.name, where: "", lat: 43, lng: -1, zoom: 13, source: "off", url: route.pageUrl }, night: { planned: false } },
      main: { fileName: "a.gpx", text: routeToGpx(route, "2026-12-28"), demo: false },
    } as unknown as Parameters<typeof buildProgramme>[0];
    const programme = buildProgramme(outing, { madeAt: 1, back: { day: "", time: "" }, contact: { name: "", phone: "" }, withPeople: false, withKit: false });
    const found = readProgramme(`#${encodeProgramme(programme)}`);
    if (found.state !== "lu") throw new Error(found.state);
    const read = found.programme;
    expect(programmeText(read)).toContain("Couche datée du 23 octobre 2024");
    expect(programmeText({ ...read, place: { ...read.place!, dated: undefined } })).toContain("SITNA");
  });
  it("le comparateur nomme chaque éditeur", () => {
    const [park, hg] = sheets();
    const html = renderToStaticMarkup(createElement(RouteComparator, { routes: [park, hg], details: async () => ({ status: "failed" as const }), onBack: () => {} }));
    expect(html).toContain("Chemins des Parcs");
    expect(html).toContain("PDIPR de la Haute-Garonne");
    expect(html).not.toContain("Sentier officiel");
  });
  it("les textes d'envoi ne nomment que les sources actives et disent que la zone déborde", () => {
    const only = routesDisclosure({ c2c: false, osm: false, official: { paca: true, hg: false, nav: false } })!;
    expect(only.sent).toContain("DataSud");
    expect(only.sent).not.toContain("Haute-Garonne");
    expect(only.sent).not.toContain("GR 11");
    expect(only.sent).toContain("zone");
    expect(only.guarantee).not.toContain("officiel");
  });
  it("« Lieu et date » nomme à l'écran tous ceux qui reçoivent la recherche, et eux seuls", () => {
    const { sentLead } = placeTexts;
    expect(sentLead({ c2c: true, osm: true, ch: true, paca: true, hg: true })).toBe("Qui reçoit ta recherche : camptocamp, OpenStreetMap, IGN ou Photon et, selon la zone, geo.admin.ch, DataSud, le Département de la Haute-Garonne.");
    expect(sentLead({ c2c: false, osm: true, ch: false })).toBe("Qui reçoit ta recherche : OpenStreetMap, IGN ou Photon.");
  });
});
