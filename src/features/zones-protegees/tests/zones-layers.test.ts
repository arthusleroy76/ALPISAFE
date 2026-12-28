import { describe, expect, it, vi } from "vitest";
import { createZones } from "@/features/zones-protegees/donnees/zones";

const line = (...points: Array<[number, number]>) => [{ points: points.map(([lon, lat]) => ({ lon, lat })) }];
const square = (lng: number, lat: number, half = 0.005) => ({
  type: "MultiPolygon",
  coordinates: [[[[lng - half, lat - half], [lng + half, lat - half], [lng + half, lat + half], [lng - half, lat + half], [lng - half, lat - half]]]],
});
const provider = {
  ch: { enabled: true, url: "https://api3.geo.admin.ch/rest/services" },
  fr: { enabled: true, url: "https://apicarto.ign.fr/api" },
  frWfs: { enabled: true, url: "https://data.geopf.fr/wfs/ows" },
  vorarlberg: { enabled: true, url: "https://vogis.cnv.at/geoserver/ows" },
  spain: { enabled: false, url: "off" },
  bolzano: { enabled: true, url: "https://geoservices1.civis.bz.it/geoserver/p_bz-TerritorialPlans/ows" },
};

/** Réponses réelles du 28/12/2026, réduites : seuls les contours sont remplacés par des carrés. */
const patrinat = (nom_site: string, at: [number, number], extra: Record<string, unknown> = {}) => ({
  id: `apb.${nom_site}`, geometry: square(...at),
  properties: { nom_site, date_crea: "2013-07-11Z", modif_geo: "2014-08-12Z", url_fiche: "https://inpn.mnhn.fr/espace/protege/FR9300139", ...extra },
});
const district = (at: [number, number], extra: Record<string, unknown> = {}) => ({
  featureId: 1001, geometry: square(...at),
  properties: {
    gebietsname: "Val Ferret / Combe de l'A", typ_de: "Gebiet mit partiellen Schutzbestimmungen", typ_fr: "Zones soumises à des dispositions de protection partielle",
    refobjblatt: "https://api3.geo.admin.ch/featureattachments/ch.bafu.bundesinventare-jagdbanngebiete/objectsheets/2023revision/nr37.pdf", ...extra,
  },
});
const range = (id: string, at: [number, number], days: Array<[string, string, string, boolean]> | null) => ({
  featureId: id, geometry: square(...at),
  properties: {
    belplan_id: "1202.160", bezeichnung: "La Rosseline/Dailly", bezeichnung_ort: id, infotelefonnr: "058 483 37 61", infoemail: "adresse@exemple.invalid",
    url_fr: "https://www.armee.ch/avisdetir/1202.160",
    belegungsdatum: days && days.map(([date]) => date), zeit_von: days && days.map(([, from]) => from), zeit_bis: days && days.map(([, , to]) => to),
    kein_schiessen: days && days.map(([, , , none]) => none),
  },
});
const quiet = (name: string, from: string | null, to: string | null, at: [number, number]) => ({
  id: `wildruhezone.${name}`, geometry: square(...at),
  properties: { name, befristet_: from, befristet1: to, bescheid_d: "12.02.2018", zahl: "BHBL-II-5320-30//-15" },
});
const park = (it: string, de: string, at: [number, number], type = "PN") => ({
  id: `p.${it}`, geometry: square(...at),
  properties: { NSO_DESC_IT: it, NSO_DESC_DE: de, PP_TYPE: type, NSO_LINK_IT: "https://naturparks.provinz.bz.it/downloads/Dekret_NP_FSP.pdf" },
});

type Answers = Partial<Record<"apb" | "rnr" | "rncfs" | "rb" | "districts" | "tirs" | "vorarlberg" | "bolzano", unknown>>;
const fetcherFor = (answers: Answers) =>
  vi.fn(async (input: string) => {
    const url = new URL(input, "https://alpisafe.invalid");
    const layer = url.searchParams.get("layers");
    const type = url.searchParams.get("TYPENAMES");
    const key =
      type ? type.split(":")[1] : layer === "all:ch.bafu.bundesinventare-jagdbanngebiete" ? "districts" : layer === "all:ch.vbs.schiessanzeigen" ? "tirs"
      : url.pathname === "/api/zones/vorarlberg" ? "vorarlberg" : url.hostname === "geoservices1.civis.bz.it" ? "bolzano" : "";
    const body = answers[key as keyof Answers] ?? { type: "FeatureCollection", features: [], results: [] };
    return body instanceof Response ? body.clone() : Response.json(body);
  });
const ask = async (answers: Answers, at: [number, number]) => {
  const fetcher = fetcherFor(answers);
  const answer = await createZones({ provider, fetcher }).find(line([at[0] - 0.001, at[1]], [at[0] + 0.001, at[1]]));
  return { answer, urls: fetcher.mock.calls.map(([url]) => url) };
};

const FR: [number, number] = [6.5, 45.7];
const CH: [number, number] = [7.1, 46.1];
const AT: [number, number] = [10.01, 47.1];
const IT: [number, number] = [12.05, 46.7];

describe("sources demandées", () => {
  it("seules les sources du pays touché sont demandées, les autres sont dites hors rectangle", async () => {
    const { answer, urls } = await ask({}, IT);
    expect(urls).toHaveLength(1);
    expect(answer["it-bolzano"].status).toBe("ok");
    for (const id of ["fr-mnhn", "fr-apb", "fr-rnr", "fr-rncfs", "fr-rb", "ch-tranquillite", "ch-districts", "ch-tirs", "at-vorarlberg"] as const) expect(answer[id].status, id).toBe("outside");
  });

  it("au Vorarlberg, rien du tracé ne part : la couche entière est demandée au relais", async () => {
    const { urls } = await ask({}, AT);
    expect(urls.find((url) => url.includes("vorarlberg"))).toBe("/api/zones/vorarlberg");
  });

  it("les services publics ne reçoivent que le rectangle", async () => {
    const { urls } = await ask({}, FR);
    const wfs = urls.filter((url) => url.includes("data.geopf.fr"));
    expect(wfs).toHaveLength(4);
    for (const url of wfs) expect(new URL(url).searchParams.get("BBOX")).toBe("6.49,45.69,6.51,45.71,EPSG:4326");
  });

  it("une couche en panne n'efface pas les autres", async () => {
    const { answer } = await ask({ rnr: new Response("", { status: 503 }), apb: { features: [patrinat("Arrêté Fictif", FR)] } }, FR);
    expect(answer["fr-rnr"]).toEqual({ status: "failed", zones: [], hidden: false });
    expect(answer["fr-apb"].zones).toHaveLength(1);
  });

  it("une réponse illisible ou coupée est un échec", async () => {
    for (const rb of [{ erreur: true }, { features: [{ properties: {} }] }, { features: [patrinat("A", FR)], numberMatched: 2 }]) {
      const { answer } = await ask({ rb }, FR);
      expect(answer["fr-rb"].status, JSON.stringify(rb).slice(0, 60)).toBe("failed");
    }
  });
});

describe("couches ajoutées", () => {
  it("France : nom, type, date du contour et fiche officielle", async () => {
    const { answer } = await ask({
      apb: { features: [patrinat("Arrêté Fictif", FR)] }, rnr: { features: [patrinat("Réserve Régionale Fictive", FR, { modif_geo: null })] },
      rncfs: { features: [patrinat("Les Bauges", FR)] }, rb: { features: [patrinat("Malissard (de)", FR, { url_fiche: "javascript:alert(1)" })] },
    }, FR);
    expect(answer["fr-apb"].zones[0]).toMatchObject({ kind: "biotope", name: "Arrêté Fictif", date: { of: "contour", value: "12/08/2014" }, link: "https://inpn.mnhn.fr/espace/protege/FR9300139", rule: null, period: null });
    expect(answer["fr-rnr"].zones[0]).toMatchObject({ kind: "reserve-regionale", date: { of: "creation", value: "11/07/2013" } });
    expect(answer["fr-rncfs"].zones[0].kind).toBe("reserve-chasse");
    expect(answer["fr-rb"].zones[0]).toMatchObject({ kind: "reserve-biologique", link: "https://inpn.mnhn.fr" });
  });

  it("réserves biologiques de même nom : le code du site les distingue, sans dire leur nature", async () => {
    const twin = (code: string) => ({ ...patrinat("Haut-Chéran (du)", FR, { id_mnhn: code }), id: `rb.${code}` });
    const { answer } = await ask({ rb: { features: [twin("FR2300178"), twin("FR2400178"), patrinat("Malissard (de)", FR, { id_mnhn: "FR2300203" })] } }, FR);
    expect(answer["fr-rb"].zones.map((zone) => zone.name)).toEqual(["Haut-Chéran (du) (FR2300178)", "Haut-Chéran (du) (FR2400178)", "Malissard (de)"]);
    expect(JSON.stringify(answer)).not.toMatch(/intégrale|dirigée/);
  });

  it("Suisse : district franc avec sa fiche ; un périmètre de dégâts de gibier et un chemin ne sont pas des zones", async () => {
    const damage = district(CH, { typ_de: "Wildschadenperimeter", typ_fr: "Périmètre de dégâts causés par le gibier" });
    const path = { featureId: 9, geometry: { type: "LineString", coordinates: [[7, 46], [7.2, 46.2]] }, properties: {} };
    const { answer } = await ask({ districts: { results: [district(CH), damage, path] } }, CH);
    expect(answer["ch-districts"].zones).toHaveLength(1);
    expect(answer["ch-districts"].zones[0]).toMatchObject({ kind: "district-franc", status: "Zones soumises à des dispositions de protection partielle", date: { of: "revision", value: "2023" } });
    expect(answer["ch-districts"].zones[0].link).toContain("nr37.pdf");
  });

  it("avis de tir : une place par ligne, les seuls jours annoncés avec tir, le téléphone, jamais le courriel", async () => {
    const { answer } = await ask({
      tirs: { results: [
        range("a", [CH[0] + 0.1, CH[1]], [["28.12.2026", "0800", "1700", false], ["05.01.2027", "0730", "2200", false]]),
        range("b", CH, [["05.01.2027", "0730", "2200", false], ["06.01.2027", "", "", true]]),
      ] },
    }, CH);
    expect(answer["ch-tirs"].zones).toHaveLength(1);
    expect(answer["ch-tirs"].zones[0]).toMatchObject({
      kind: "avis-tir", name: "La Rosseline/Dailly", phone: "058 483 37 61", link: "https://www.armee.ch/avisdetir/1202.160",
      shots: ["28/12/2026 08:00-17:00", "05/01/2027 07:30-22:00"], until: "06/01/2027",
    });
    expect(JSON.stringify(answer)).not.toContain("exemple.invalid");
  });

  it("avis de tir : l'horizon est le dernier jour publié pour la place, quel que soit l'ordre des emplacements", async () => {
    const [far, undated] = [range("a", CH, [["06.01.2027", "", "", true]]), range("b", CH, null)];
    for (const results of [[far, undated], [undated, far]]) {
      const { answer } = await ask({ tirs: { results } }, CH);
      expect(answer["ch-tirs"].zones).toHaveLength(1);
      // Que des jours sans tir : aucune date annoncée, mais l'horizon reste dit.
      expect(answer["ch-tirs"].zones[0]).toMatchObject({ shots: [], until: "06/01/2027" });
    }
  });

  it("avis de tir sans date, ou aux listes qui ne concordent pas : aucune date, la place reste listée", async () => {
    const broken = range("a", CH, [["05.01.2027", "0730", "2200", false]]);
    broken.properties.kein_schiessen = [];
    for (const result of [range("a", CH, null), broken]) {
      const { answer } = await ask({ tirs: { results: [result] } }, CH);
      expect(answer["ch-tirs"].zones[0]).toMatchObject({ shots: [], until: null });
    }
  });

  it("Vorarlberg : période recopiée telle quelle, rien de déduit d'un champ vide", async () => {
    const { answer } = await ask({ vorarlberg: { features: [quiet("Muttwald", "01.11.", "30.04.", AT), quiet("Weg", "während der Fütterungsperiode", "Forstweg gesperrt", AT), quiet("Mittagsjoch", null, " ", AT), quiet("Allmein", "20.9.-26.10 / 19:00 - 08:00", "16.12.2028", AT), quiet("Argen", "01. Juli", "31. Oktober", AT)] } }, AT);
    const zones = answer["at-vorarlberg"].zones;
    expect(zones.map((zone) => zone.period)).toEqual([
      "01.11. – 30.04.", "während der Fütterungsperiode ; Forstweg gesperrt", null, "20.9.-26.10 / 19:00 - 08:00 ; 16.12.2028", "01. Juli ; 31. Oktober",
    ]);
    expect(zones[0]).toMatchObject({ kind: "quietude-vorarlberg", date: { of: "decision", value: "12.02.2018" }, note: "BHBL-II-5320-30//-15" });
    expect(zones[0].link).toContain("https://www.data.gv.at/");
  });

  it("Vorarlberg : une couche vide est un échec, la couche entière n'est jamais vide", async () => {
    const { answer } = await ask({}, AT);
    expect(answer["at-vorarlberg"].status).toBe("failed");
  });

  it("Tyrol du Sud : parcs naturels et parc national, avec le lien vers le texte", async () => {
    const { answer, urls } = await ask({ bolzano: { features: [park("Fanes-Sennes-Braies", "Fanes-Sennes-Prags", IT), park("Stelvio", "Stilfserjoch", IT, "PNZ")] } }, IT);
    expect(answer["it-bolzano"].zones.map((zone) => [zone.kind, zone.name])).toEqual([["parc-naturel-bolzano", "Fanes-Sennes-Braies / Fanes-Sennes-Prags"], ["parc-national-bolzano", "Stelvio / Stilfserjoch"]]);
    expect(answer["it-bolzano"].zones[0].link).toContain("Dekret_NP_FSP.pdf");
    expect(new URL(urls[0]).searchParams.get("bbox")).toBe("12.04,46.69,12.06,46.71,EPSG:4326");
  });
});
