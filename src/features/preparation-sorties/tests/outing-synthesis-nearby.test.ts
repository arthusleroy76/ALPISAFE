import { describe, expect, it } from "vitest";
import { parkingsRubric, roadsRubric, zonesRubric } from "@/features/preparation-sorties/logique/sortie/nearby";
import { buildSynthesis } from "@/features/preparation-sorties/logique/sortie/synthesis";
import type { Roads } from "@/features/routes-et-cols/donnees/roads";
import type { ZoneSearch } from "@/features/zones-protegees/composants/useZones";
import type { ZoneAnswer } from "@/features/zones-protegees/donnees/zones";
import { SOURCE_IDS } from "@/features/zones-protegees/logique/zones";
import { synthesisTexts } from "@/shared/i18n/synthesis";
import { findAreas } from "@/features/preparation-sorties/donnees/elsewhere-contour";

const at = Date.parse("2026-12-28T13:02:00Z");
const start = { lat: 45, lng: 6 };
const idle = { step: "idle" as const };
const found = { step: "found" as const, from: start, askedAt: at, list: {} as never };
const failed = { step: "failed" as const, from: start };
const busy = { step: "busy" as const, from: start };

describe("parkings et transports", () => {
  it("deux demandes distinctes, dites chacune", () => {
    expect(parkingsRubric(idle, idle, start)).toEqual({ state: "not-asked", summary: "pas demandé" });
    const half = parkingsRubric(found, idle, start);
    expect(half.state).toBe("partial");
    expect(half.summary).toMatch(/^Parkings : réponse le .+ à \d{2}:\d{2} · Transports : pas demandé$/);
    expect(parkingsRubric(found, found, start).state).toBe("answered");
    expect(parkingsRubric(failed, idle, start)).toEqual({ state: "failed", summary: "Parkings : échec · Transports : pas demandé" });
    expect(parkingsRubric(busy, busy, start)).toEqual({ state: "failed", summary: "Parkings : échec · Transports : échec" });
    expect(parkingsRubric(found, failed, start).state).toBe("partial");
    expect(parkingsRubric({ step: "asking", from: start }, idle, start).state).toBe("asking");
  });

  it("une réponse sur le départ d'une autre trace ne vaut pas", () => {
    expect(parkingsRubric(found, found, { lat: 46, lng: 7 }).state).toBe("not-asked");
  });
});

type Status = "ok" | "failed";
const roads = (parts: Partial<Record<"bison" | "ign" | "bolzano" | "navarre" | "osm", Status>>, { publishedAt = at - 600_000, truncated = false } = {}) => ({
  step: "found" as const, from: start, askedAt: at,
  roads: {
    bison: null, ign: null, bolzano: null, navarre: null, osm: null,
    ...Object.fromEntries(Object.entries(parts).map(([id, status]) => [id, { status, publishedAt, events: [], list: [], truncated }])),
  } as unknown as Roads,
});
const france = ["france"];
const both = { bison: "ok", ign: "ok" } as const;

describe("routes et cols", () => {
  it("heure, réponse partielle, échec : jamais un nombre d'événements", () => {
    expect(roadsRubric(idle, start, at, null)).toEqual({ state: "not-asked", summary: "pas demandé" });
    const answered = roadsRubric(roads(both), start, at, france);
    expect(answered.state).toBe("answered");
    expect(answered.summary).toMatch(/^réponse le .+ à \d{2}:\d{2}$/);
    expect(roadsRubric(roads({ bison: "ok", ign: "failed" }), start, at, france).state).toBe("partial");
    expect(roadsRubric(roads({ bison: "failed", ign: "failed" }), start, at, france)).toEqual({ state: "failed", summary: "échec" });
  });

  it("une liste de l'IGN coupée est une réponse partielle", () => {
    expect(roadsRubric(roads(both, { truncated: true }), start, at, france).state).toBe("partial");
  });

  it("fichier de Bison Futé de 2 à 6 h : dit ancien, même quand il vieillit après la réponse", () => {
    const old = roadsRubric(roads(both, { publishedAt: at - 3 * 3_600_000 }), start, at, france);
    expect(old.state).toBe("answered");
    expect(old.summary).toMatch(/^réponse le .+, fichier ancien$/);
    expect(roadsRubric(roads(both, { publishedAt: at - 3_600_000 }), start, at + 2 * 3_600_000, france).summary).toContain("fichier ancien");
  });

  it("plus de 6 h, à la demande ou depuis : la liste n'est plus affichée, la réponse est partielle", () => {
    expect(roadsRubric(roads(both, { publishedAt: at - 7 * 3_600_000 }), start, at, france).state).toBe("partial");
    expect(roadsRubric(roads(both, { publishedAt: at - 5 * 3_600_000 }), start, at + 2 * 3_600_000, france).state).toBe("partial");
  });

  it("une source du secteur coupée par configuration : partielle", () => {
    expect(roadsRubric(roads({ ign: "ok" }), start, at, france).state).toBe("partial");
    expect(roadsRubric(roads({}), start, at, france).state).toBe("no-source");
  });

  it("départ hors du territoire lu, ou à sa limite : dit ce qui a été lu", () => {
    for (const areas of [["italie", "val-aoste"], ["france", "italie"]]) {
      const read = roadsRubric(roads(both), start, at, areas);
      expect(read.state).toBe("partial");
      expect(read.summary).toMatch(/^réponse le .+, France seulement$/);
    }
    // Limites pas encore lues : on ne sait pas où est le départ.
    expect(roadsRubric(roads(both), start, at, null).summary).toMatch(/^réponse partielle le /);
  });

  it("secteur sans source routière : ni « pas demandé » ni réponse", () => {
    expect(roadsRubric(idle, { lat: 48.6, lng: 16.4 }, at, null)).toEqual({ state: "no-source", summary: "aucune source lue pour ce secteur" });
  });

  it("rayon cherché en partie, annonces sans position, Navarre absente : réponse partielle", () => {
    const vic = { lat: 41.93, lng: 2.25 };
    expect(roadsRubric({ ...roads({ osm: "ok" }), from: vic }, vic, at, ["espagne"]).summary).toMatch(/^réponse partielle le /);
    const near = { lat: 43.1, lng: -1.2 };
    const asked = { ...roads({ bison: "ok", ign: "ok", osm: "ok", navarre: "ok" }), from: near };
    expect(roadsRubric(asked, near, at, ["france"]).state).toBe("answered");
    (asked.roads.navarre as { unlocated: number }).unlocated = 2;
    expect(roadsRubric(asked, near, at, ["france"]).state).toBe("partial");
    expect(roadsRubric({ ...roads({ bison: "ok", ign: "ok", osm: "ok" }), from: near }, near, at, ["france"]).state).toBe("partial");
  });

  it("Suisse et Navarre : lues sans jamais couvrir un pays, et la phrase nomme ce qui a été lu", () => {
    const swiss = { lat: 46.57, lng: 8.42 };
    const asked = { ...roads({ osm: "ok" }), from: swiss };
    expect(roadsRubric({ step: "idle" }, swiss, at, null)).toEqual({ state: "not-asked", summary: "pas demandé" });
    const read = roadsRubric(asked, swiss, at, ["suisse"]);
    expect(read.state).toBe("partial");
    expect(read.summary).toMatch(/^réponse le .+, restrictions déclarées dans OpenStreetMap seulement$/);

    const navarre = { lat: 42.91, lng: -1.09 };
    const both = { ...roads({ bison: "ok", ign: "ok", navarre: "ok", osm: "failed" }), from: navarre };
    // Départ français près d’une frontière : le fichier est cherché, sa panne ou son absence se disent.
    const border = { lat: 45.05, lng: 6.4 };
    expect(roadsRubric({ ...roads({ bison: "ok", ign: "ok", osm: "ok" }), from: border }, border, at, ["france"]).state).toBe("answered");
    expect(roadsRubric({ ...roads({ bison: "ok", ign: "ok" }), from: border }, border, at, ["france"]).state).toBe("partial");
    expect(roadsRubric(both, navarre, at, ["espagne"]).summary).toMatch(/France et Navarre seulement$/);
  });
});

describe("zones protégées", () => {
  const segments = [{ points: [{ lat: 45, lon: 6 }, { lat: 45.01, lon: 6.01 }] }];
  const zones = (statuses: Partial<Record<(typeof SOURCE_IDS)[number], "ok" | "failed" | "off">>, hidden = false) => ({
    step: "found" as const, segments, askedAt: at,
    answer: Object.fromEntries(SOURCE_IDS.map((id) => [id, { status: statuses[id] ?? "outside", zones: [], hidden: hidden && !!statuses[id] }])) as unknown as ZoneAnswer,
  });
  const inFrance = [["france"], ["france"]];

  it("suit les couches lues, et ne vaut que pour le tracé demandé", () => {
    expect(zonesRubric(idle, segments, null).state).toBe("not-asked");
    expect(zonesRubric(zones({ "fr-mnhn": "ok" }), segments, inFrance).state).toBe("answered");
    expect(zonesRubric(zones({ "fr-mnhn": "ok", "fr-apb": "failed" }), segments, inFrance).state).toBe("partial");
    expect(zonesRubric(zones({ "fr-mnhn": "failed" }), segments, inFrance).state).toBe("failed");
    expect(zonesRubric(zones({}), segments, inFrance)).toEqual({ state: "no-source", summary: "aucune couche lue pour ce tracé" });
    expect(zonesRubric(zones({ "fr-mnhn": "ok" }), [{ points: [] }], inFrance).state).toBe("not-asked");
  });

  it("zone touchée mais non affichée : partielle", () => {
    expect(zonesRubric(zones({ "fr-mnhn": "ok" }, true), segments, inFrance).state).toBe("partial");
  });

  it("couche coupée sur le secteur de la trace : partielle ; ailleurs, sans effet", () => {
    expect(zonesRubric(zones({ "fr-mnhn": "ok", "fr-apb": "off" }), segments, inFrance).state).toBe("partial");
    expect(zonesRubric(zones({ "fr-mnhn": "ok", "it-bolzano": "off" }), segments, inFrance).state).toBe("answered");
  });

  it("trace qui sort des territoires lus : dit ce qui a été lu", () => {
    const read = zonesRubric(zones({ "fr-mnhn": "ok", "ch-tirs": "ok" }), segments, [["france"], ["italie"]]);
    expect(read.state).toBe("partial");
    expect(read.summary).toMatch(/, France et Suisse seulement$/);
  });
});

describe("titre replié de la synthèse", () => {
  it("ne parle que des infos rassemblées, jamais de « toutes les rubriques »", () => {
    expect(synthesisTexts.summary(0, null)).toBe("infos à rassembler : demandées");
    expect(synthesisTexts.summary(0, null)).not.toMatch(/toutes/);
  });
});

describe("ce qu'AlpiSafe ne sait pas sur l'accès", () => {
  const unknown = buildSynthesis({
    gpx: { name: null, segments: [], waypoints: [] } as never, now: at, available: { weather: false, webcams: false }, weather: null,
    avalanche: { entries: [], withoutBulletin: [], unreachable: [], frenchMassifMissing: false }, aspects: { status: "unknown" },
    huts: [], webcams: { step: "not-loaded" }, toVerify: [],
  }).unknown;

  it("reprend les phrases relues, hiver et zones compris", () => {
    for (const line of [
      "Les routes : AlpiSafe ne connaît pas leur état, il reprend seulement des annonces publiées. Les fermetures du moment ne sont pas lues pour les autoroutes concédées, la plupart des routes départementales et communales, ni hors de France, de la province de Bolzano et de la Navarre. Dans les Alpes hors de France, les Pyrénées espagnoles et en Andorre, AlpiSafe cherche aussi, à ta demande, les restrictions saisonnières déclarées dans OpenStreetMap : ce n’est pas l’état du jour, et il en manque. Hors de ces massifs, de la France, de la province de Bolzano et de la Navarre, aucune source routière n’est lue.",
      "Les accès fermés par décision locale (arrêté, ordonnance), les fermetures de sites d’escalade, les jours de chasse.",
      "Les transports et le stationnement : heures de passage, navettes saisonnières en service, places libres.",
      "La neige sur ton itinéraire : les mesures de stations proches, à demander dans la météo, ne sont pas reprises ici et ne disent pas ce qu’il y a sur tes pentes.",
      "L’accès au départ en hiver : neige ou verglas sur la route, fermeture préventive pour avalanche, parking déneigé ou non. Ça peut rallonger ta marche et changer ton horaire.",
      "Les équipements d’hiver obligatoires pour ta voiture : la règle change selon le pays et la route, vérifie-la avant de partir.",
      "Les zones protégées hors des couches lues.",
    ]) expect(unknown).toContain(line);
    expect(unknown.join(" ")).not.toContain("pas encore branchée");
  });
});

describe("zones, Pyrénées espagnoles", () => {
  const found = (segments: { points: { lat: number; lon: number }[] }[], spain: "ok" | "failed"): ZoneSearch => ({
    step: "found", segments, askedAt: at,
    answer: Object.fromEntries(SOURCE_IDS.map((id) => [id, { status: id === "es-enp" ? spain : id === "fr-mnhn" ? "ok" : "outside", zones: [], hidden: false }])) as unknown as ZoneAnswer,
  });
  const rubricFor = (points: Array<[number, number]>, areas: string[], spain: "ok" | "failed" = "ok") => {
    const segments = [{ points: points.map(([lon, lat]) => ({ lon, lat })) }];
    return zonesRubric(found(segments, spain), segments, [areas]);
  };

  it("point au Pays basque ou en La Rioja près de la Navarre : jamais une réponse complète", async () => {
    for (const [lon, lat] of [[-1.8, 43.27], [-2.43, 42.48]]) {
      const areas = (await findAreas([{ lat, lng: lon }]))![0];
      expect(rubricFor([[lon, lat], [lon + 0.002, lat + 0.002]], areas).state, `${lon} ${lat} ${areas}`).toBe("partial");
    }
  });

  it("Navarre loin de ses voisines non lues : couverte", async () => {
    const areas = (await findAreas([{ lat: 42.8, lng: -1.6 }]))![0];
    expect(rubricFor([[-1.6, 42.8], [-1.598, 42.802]], areas).state).toBe("answered");
  });

  it("trace de la France à l’Aragon : couverte, puis partielle si le fichier d’Espagne ne répond pas", () => {
    const points: Array<[number, number]> = [[0, 42.75], [0, 42.65]];
    expect(rubricFor(points, ["france", "espagne", "aragon"]).state).toBe("answered");
    expect(rubricFor(points, ["france", "espagne", "aragon"], "failed").state).toBe("partial");
  });

  it("trace qui passe sous le 42e parallèle ou dépasse au nord : partielle", () => {
    expect(rubricFor([[0, 42.05], [0, 41.95]], ["espagne", "aragon"]).state).toBe("partial");
    expect(rubricFor([[0, 43.6], [0, 42.65]], ["france", "espagne", "aragon"]).state).toBe("partial");
  });

  it("trace dans les Pyrénées d’Aragon : couverte", () => {
    expect(rubricFor([[0, 42.65], [0.02, 42.67]], ["espagne", "aragon"]).state).toBe("answered");
  });

  it("trace espagnole hors des Pyrénées ou hors des trois communautés : partielle, l’Espagne n’est pas dite lue", () => {
    expect(rubricFor([[0, 42.65], [0.2, 41.6]], ["espagne", "aragon"]).state).toBe("partial");
    expect(rubricFor([[-2, 43.1], [-1.9, 43.15]], ["espagne"]).state).toBe("partial");
    expect(rubricFor([[0, 42.65], [0.2, 41.6]], ["espagne", "aragon"]).summary).toMatch(/Pyrénées espagnoles/);
  });
});
