import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseBisonFute } from "@/features/routes-et-cols/logique/bison";
import { bolzanoUrl, parseBolzano } from "@/features/routes-et-cols/logique/bolzano";
import { closuresUrl, parseClosures } from "@/features/routes-et-cols/logique/ign";
import { fileAge, nearbyEvents, RADIUS_KM, sectorsFor } from "@/features/routes-et-cols/logique/events";
import { frRoutes } from "@/shared/i18n/fr-routes";

const file = (name: string) => readFileSync(path.join(__dirname, "../../../../tests/fixtures/routes-et-cols", name), "utf8");
const NOW = Date.parse("2026-12-28T03:00:00+01:00");
const iseran = { lat: 45.42, lng: 7.03 };

/** Enregistrement DATEX fabriqué, à la forme du fichier réel. */
function record({ text = "Texte fictif.", lat = 45.42, end = "2027-05-28T10:00:00+02:00" as string | null, management = "" } = {}) {
  return `<situationRecord xsi:type="ns2:ConstructionWorks"><validity><validityTimeSpecification><overallStartTime>2026-11-05T13:00:00+01:00</overallStartTime>${end ? `<overallEndTime>${end}</overallEndTime>` : ""}</validityTimeSpecification></validity><generalPublicComment><comment><values><value lang="fr">${text}</value></values></comment><commentType>description</commentType></generalPublicComment><groupOfLocations><tpegPointLocation><point><pointCoordinates><latitude>${lat}</latitude><longitude>7.03</longitude></pointCoordinates></point></tpegPointLocation></groupOfLocations>${management}</situationRecord>`;
}
const bison = (...records: string[]) => parseBisonFute(`<Envelope><Body><d2LogicalModel><payloadPublication><publicationTime>2026-12-28T02:00:00+01:00</publicationTime><situation id="S1">${records.join("")}</situation></payloadPublication></d2LogicalModel></Body></Envelope>`, NOW)!.events;
const lifecycle = (tag: "end" | "cancel") => `<management><lifeCycleManagement><${tag}>true</${tag}></lifeCycleManagement></management>`;

/** Annonce fabriquée, à la forme d'Open Data Hub. */
function announcement({ id = "a", it = "Testo fittizio." as string | null, de = "Fiktiver Text." as string | null, tags = ["closure"], start = "2026-12-01T23:00:00Z", end = null as string | null, license = "CC0", active = true, lat = 46.5 } = {}) {
  return {
    Id: id, Active: active, TagIds: tags.map((tag) => `traffic-event:${tag}`), StartTime: start, EndTime: end, LastChange: "2026-12-20T09:00:00Z",
    LicenseInfo: { License: license }, Geo: { position: { Latitude: lat, Longitude: 11.35 } }, Detail: { it: { BaseText: it }, de: { BaseText: de } },
  };
}
const bolzano = (...items: object[]) => parseBolzano({ TotalPages: 1, Items: items }, NOW)!;

const segment = (road: string, lat: number, date = "2025-01-01", periods = '[{"cycle": "Hiver"}]') =>
  ({ geometry: { coordinates: [[7.03, lat]] }, properties: { cpx_numero: road, periode_de_fermeture: periods, date_modification: `${date}T00:00:00Z` } });

describe("Bison Futé", () => {
  const read = parseBisonFute(file("bison-fute.xml"), NOW)!;

  it("lit l'heure de publication du fichier", () => {
    expect(read.publishedAt).toBe(Date.parse("2026-12-28T02:24:32.581+01:00"));
  });

  it("écarte les événements finis et réunit les enregistrements jumeaux d'une situation", () => {
    expect(read.events.some((event) => event.text.join().includes("Glandon"))).toBe(false);
    const col = read.events.filter((event) => event.road === "D902");
    expect(col).toHaveLength(1);
    expect(col[0]).toMatchObject({
      source: "bison", natures: ["snowBlocked", "winterClosed"], lang: "fr", emitter: expect.any(String),
      start: Date.parse("2026-11-05T13:42:03.532+01:00"), end: Date.parse("2027-05-28T10:00:00+02:00"),
      published: expect.any(Number),
    });
    expect(col[0].place).toContain("Val-d'Isère");
    expect(col[0].text.join()).toContain("Fermeture du col de l'Iseran");
    expect(col[0].points[0]).toEqual({ lat: 45.420246, lng: 7.0285635 });
  });

  it("réunit des jumeaux dont les heures de fin diffèrent de quelques minutes (col du Mont-Cenis, 28/12/2026)", () => {
    const shifted = file("bison-fute.xml").replace("2027-05-28T10:00:00.000+02:00", "2027-05-28T10:10:00.000+02:00");
    const col = parseBisonFute(shifted, NOW)!.events.filter((event) => event.road === "D902");
    expect(col).toHaveLength(1);
    expect(col[0].end).toBe(Date.parse("2027-05-28T10:10:00+02:00"));
  });

  it("lit le texte d'une « mesure de circulation » qui coupe la route, et garde une fin absente", () => {
    const gorges = read.events.find((event) => event.road === "D1212" && event.natures.includes("closed"))!;
    expect(gorges.end).toBeNull();
    expect(gorges.text.join()).not.toContain("La mesure est obligatoire");
  });

  it("garde les créneaux écrits par l'émetteur", () => {
    expect(read.events.some((event) => event.periods?.includes("Uniquement de jour ; sauf week-end et jours fériés"))).toBe(true);
  });

  it("rend null pour un fichier illisible, à ne pas confondre avec un réseau sans événement", () => {
    expect(parseBisonFute("<html>panne</html>", NOW)).toBeNull();
    expect(parseBisonFute("pas du XML <", NOW)).toBeNull();
  });
});

describe("Province de Bolzano", () => {
  const events = parseBolzano(JSON.parse(file("bolzano.json")), NOW)!;

  it("lit le texte, pas seulement le type, pour une fermeture d'hiver", () => {
    const col = events.find((event) => event.text.join().includes("Timmels"))!;
    expect(col).toMatchObject({ source: "bolzano", lang: "it", natures: ["winterClosed"], end: null, road: null });
    expect(col.points).toEqual([{ lat: 46.8825050937863, lng: 11.1133554166593 }]);
    expect(col.published).toBe(Date.parse("2026-11-26T09:40:00.3598326+00:00"));
  });

  it("ne relaie pas « aucune limitation » et écarte les annonces finies", () => {
    expect(events.some((event) => event.text.join().includes("Nessuna limitazione"))).toBe(false);
    expect(events.some((event) => event.natures.includes("accident"))).toBe(false);
  });

  it("compte la journée entière quand la fin n'est qu'une date", () => {
    const until = events.find((event) => event.endAt === Date.parse("2027-05-01T00:00:00Z"))!;
    expect(until.end).toBe(Date.parse("2027-05-02T00:00:00Z"));
  });

  it("demande au serveur les seules annonces non finies", () => {
    const url = new URL(bolzanoUrl("https://open.example/v1/Announcement", NOW));
    expect(url.searchParams.get("rawfilter")).toContain("ge(EndTime,'2026-12-27')");
    expect(url.searchParams.get("rawfilter")).toContain("eq(Source,'PROVINCE_BZ')");
  });

  it("rend null pour une réponse illisible ou tronquée", () => {
    expect(parseBolzano({ message: "panne" }, NOW)).toBeNull();
    expect(parseBolzano({ TotalPages: 2, Items: [] }, NOW)).toBeNull();
  });
});

describe("fermetures saisonnières de la BD TOPO", () => {
  const closures = parseClosures(JSON.parse(file("ign-fermetures.json")), { lat: 45.67, lng: 6.77 })!;

  it("regroupe par numéro de route, au plus près, avec la dernière date de modification", () => {
    const d902 = closures.list.filter((closure) => closure.road === "D902");
    expect(d902).toHaveLength(1);
    expect(d902[0].modified).toBe("2026-02-17");
    expect(d902[0].distanceM).toBeLessThan(500);
  });

  it("écarte les mentions de péage, qui ne sont pas des fermetures", () => {
    const near = parseClosures(JSON.parse(file("ign-fermetures.json")), { lat: 45.38, lng: 7.09 })!;
    expect(near.list).toEqual([]);
    const both = parseClosures({ features: [segment("D1", 45.42, "2025-01-01", '[{"cycle": "été", "restriction": "péage"}, {"cycle": "Hiver"}]')] }, iseran)!;
    expect(both.list.map((closure) => closure.periods)).toEqual([[{ cycle: "Hiver" }]]);
  });

  it("trie par distance et s'arrête au rayon", () => {
    const list = parseClosures({ features: [segment("LOIN", 45.6), segment("HORS", 45.8), segment("PRES", 45.43)] }, iseran)!.list;
    expect(list.map((closure) => closure.road)).toEqual(["PRES", "LOIN"]);
  });

  it("garde le tronçon le plus proche et la date la plus récente d'une route", () => {
    for (const order of [[segment("D1", 45.6, "2026-09-18"), segment("D1", 45.42, "2023-08-26")], [segment("D1", 45.42, "2023-08-26"), segment("D1", 45.6, "2026-09-18")]]) {
      const [only, ...others] = parseClosures({ features: order }, iseran)!.list;
      expect(others).toEqual([]);
      expect(only.distanceM).toBeLessThan(1);
      expect(only.modified).toBe("2026-09-18");
    }
  });

  it("garde le texte « activité » de l'IGN avec la période", () => {
    const [only] = parseClosures({ features: [segment("D1", 45.42, "2025-01-01", '[{"cycle": "Hiver", "activite": "sauf riverains"}]')] }, iseran)!.list;
    expect(frRoutes.period(only.periods[0])).toBe("hiver, dates non précisées (sauf riverains)");
  });

  it("écrit les codes en H et en J tels quels, sans perdre le cycle", () => {
    expect(frRoutes.period({ cycle: "Hiver", periode: "H09h30-H18h30" })).toBe("hiver, H09h30-H18h30 (code de l’IGN)");
    expect(frRoutes.period({ cycle: "haute saison été", periode: "J7H09h00-H18h00", debut: "M4D1", fin: "M9D15" })).toBe("haute saison été, J7H09h00-H18h00 (code de l’IGN), du 1er avril au 15 septembre");
    expect(frRoutes.period({ periode: "J7H09h00-H18h00" })).toBe("J7H09h00-H18h00 (code de l’IGN)");
  });

  it("écrit les heures « de … à », les élisions, et jamais « undefined »", () => {
    expect(frRoutes.period({ periode: "jours fériés", debut: "8h00", fin: "20h00" })).toBe("jours fériés, de 8h00 à 20h00");
    expect(frRoutes.period({ cycle: "Hiver", periode: "M10-M5" })).toBe("hiver, d’octobre à mai");
    expect(frRoutes.period({ periode: "M4-M8" })).toBe("période, d’avril à août");
    expect(frRoutes.period({ periode: "M8-M10" })).toBe("période, d’août à octobre");
  });

  it("dit les périodes en français, sans inventer de date", () => {
    const said = closures.list.flatMap((closure) => closure.periods.map(frRoutes.period));
    expect(said).toContain("hiver, dates non précisées");
    expect(said).toContain("hiver, du 1er décembre au 30 avril");
    expect(said).toContain("hiver, de décembre à mars");
    expect(frRoutes.period({ cycle: "annuel", periode: "été", debut: "01/07", fin: "31/08" })).toBe("été, du 1er juillet au 31 août");
    expect(frRoutes.period({ periode: "tous les week-ends", debut: "samedi 14h00", fin: "dimanche 20h00" })).toBe("tous les week-ends, de samedi 14h00 à dimanche 20h00");
    expect(frRoutes.period({ cycle: "Vacances scolaires", periode: "J6-J7" })).toBe("vacances scolaires, J6-J7 (code de l’IGN)");
  });

  it("signale une réponse tronquée et une réponse illisible", () => {
    expect(parseClosures({ features: [], numberMatched: 9000, numberReturned: 3000 }, iseran)!.truncated).toBe(true);
    expect(parseClosures("<ows:ExceptionReport/>", iseran)).toBeNull();
  });

  it("n'envoie à l'IGN qu'un rectangle arrondi, routes seulement", () => {
    const url = new URL(closuresUrl("https://wfs.example/wfs", { lat: 45.420246, lng: 7.028563 }));
    const filter = url.searchParams.get("CQL_FILTER")!;
    expect(filter).toContain("periode_de_fermeture IS NOT NULL");
    expect(filter).toContain("nature LIKE 'Route%'");
    expect(filter).toContain("BBOX(geometrie,6.64,45.15,7.41,45.69,'CRS:84')");
  });
});

describe("corrections après relecture", () => {
  it("écarte un enregistrement que l'émetteur déclare terminé ou annulé, sans perdre ses voisins", () => {
    expect(bison(record({ management: lifecycle("end"), end: null }))).toEqual([]);
    expect(bison(record({ management: lifecycle("cancel") }))).toEqual([]);
    const [kept] = bison(record({ text: "Fini.", management: lifecycle("end") }), record({ text: "Toujours là." }));
    expect(kept.text).toEqual(["Toujours là."]);
  });

  it("garde chaque texte différent d'une situation, sans répéter un texte contenu dans un autre", () => {
    const [event] = bison(record({ text: "Route fermée." }), record({ text: "Bretelle fermée." }), record({ text: "Route fermée. Déviation par la D1." }), record({ text: "Bretelle fermée." }));
    expect(event.text).toEqual(["Route fermée. Déviation par la D1.", "Bretelle fermée."]);
    const parts = ["Déviation.", "Route coupée.", "Route coupée. Déviation."];
    for (const order of [parts, [...parts].reverse()]) {
      expect(bison(...order.map((text) => record({ text })))[0].text).toEqual(["Route coupée. Déviation."]);
    }
  });

  it("réunit les points de jumeaux à deux endroits", () => {
    const [event, ...others] = bison(record({ lat: 45.42 }), record({ lat: 45.5 }));
    expect(others).toEqual([]);
    expect(event.points.map((point) => point.lat)).toEqual([45.42, 45.5]);
  });

  it("garde 1 500 caractères, puis coupe au mot et le dit", () => {
    // 1 500 tombe au milieu d'un mot de sept lettres.
    const long = "chaînes ".repeat(300).trim();
    const cut = `${"chaînes ".repeat(187).trim()}… (texte coupé)`;
    for (const event of [bison(record({ text: long }))[0], bolzano(announcement({ it: long }))[0]]) expect(event.text).toEqual([cut]);
    const whole = "a".repeat(1500);
    expect(bison(record({ text: whole }))[0].text).toEqual([whole]);
  });

  it("ne dit « fermeture d'hiver ou de nuit » que d'une annonce de fermeture ou de col, sinon « plusieurs cols »", () => {
    const both = "CHIUSURA NOTTURNA al Giovo. CHIUSURA INVERNALE allo Stelvio.";
    expect(bolzano(announcement({ it: both, tags: ["closure"] }))[0].natures).toEqual(["winterClosed", "nightClosed"]);
    expect(bolzano(announcement({ it: both, tags: ["mountain-pass"] }))[0].natures).toEqual(["winterClosed", "nightClosed"]);
    const [bulletin] = bolzano(announcement({ it: both, tags: ["current", "weather-related"] }));
    expect(bulletin.natures).toEqual(["severalPasses"]);
    expect(bulletin.text).toEqual([both]);
  });

  it("lit la fermeture de nuit et l'allemand seul", () => {
    const [night] = bolzano(announcement({ it: null, de: "Der Pass hat NACHTSPERRE." }));
    expect(night).toMatchObject({ natures: ["nightClosed"], lang: "de", text: ["Der Pass hat NACHTSPERRE."] });
    expect(bolzano(announcement({ it: null, de: "WINTERSPERRE." }))[0].natures).toEqual(["winterClosed"]);
  });

  it("écarte les annonces qui commencent par une piste cyclable, pas celles qui parlent d'abord d'une route", () => {
    for (const it of ["Il percorso ciclabile nr. 1 è CHIUSO.", "Sul percorso ciclabile nr. 3 lavori.", "Sulla rete ciclabile sovracomunale niente servizio invernale.", "La pista ciclabile è chiusa."]) {
      expect(bolzano(announcement({ it })), it).toEqual([]);
    }
    for (const de of ["Die Radroute Nr. 1 ist GESPERRT.", "Auf der Radroute Nr. 3 Arbeiten.", "Auf den übergemeindlichen Radrouten kein Winterdienst."]) {
      expect(bolzano(announcement({ it: null, de })), de).toEqual([]);
    }
    expect(bolzano(announcement({ it: "La SS38 è chiusa, anche il percorso ciclabile." }))).toHaveLength(1);
    expect(bolzano(announcement({ it: null, de: "Die SS12 ist gesperrt, auch die Radroute." }))).toHaveLength(1);
  });

  it("n'écarte que les licences autres que CC0, les inactives et les vrais doublons", () => {
    expect(bolzano(announcement({ license: "CC-BY" }))).toEqual([]);
    expect(bolzano(announcement({ active: false }))).toEqual([]);
    expect(bolzano(announcement({ id: "a" }), announcement({ id: "b" }))).toHaveLength(1);
    const end = "2027-01-20T00:00:00Z";
    expect(bolzano(announcement({ id: "a", end: "2026-12-31T00:00:00Z" }), announcement({ id: "b", end }))).toHaveLength(2);
    expect(bolzano(announcement({ id: "a", end }), announcement({ id: "b", end, start: "2027-01-09T23:00:00Z" }))).toHaveLength(2);
  });

  it("renvoie en fin de liste une vieille annonce sans fin qui n'est pas une fermeture", () => {
    const from = { lat: 46.5, lng: 11.35 };
    const events = bolzano(
      announcement({ id: "vieille", it: "Divieto ai rimorchi.", tags: ["mountain-pass"], start: "2011-10-16T22:00:00Z", lat: 46.5 }),
      announcement({ id: "vieille-fermeture", it: "Strada chiusa.", start: "2011-10-16T22:00:00Z", lat: 46.55 }),
      announcement({ id: "recente", it: "Lavori.", tags: ["road-work"], lat: 46.6 }),
      announcement({ id: "vieille-bornee", it: "Lavori lunghi.", tags: ["road-work"], start: "2024-01-01T00:00:00Z", end: "2027-11-30T00:00:00Z", lat: 46.65 }),
    );
    expect(nearbyEvents(events, from, NOW).map((event) => event.id)).toEqual(["vieille-fermeture", "recente", "vieille-bornee", "vieille"]);
  });

  it("ne relègue jamais une fermeture, même ancienne : hiver, nuit, bulletin de plusieurs cols, texte seul", () => {
    const old = { start: "2025-03-11T00:00:00Z" };
    const closures = bolzano(
      announcement({ ...old, id: "hiver", it: "Passo: CHIUSURA INVERNALE.", tags: ["mountain-pass"], lat: 46.51 }),
      announcement({ ...old, id: "nuit", it: "Passo: CHIUSURA NOTTURNA.", tags: ["mountain-pass"], lat: 46.52 }),
      announcement({ ...old, id: "plusieurs", it: "CHIUSURA INVERNALE: due passi.", tags: ["hindrance"], lat: 46.53 }),
      announcement({ ...old, id: "texte", it: "Passo chiuso al traffico.", tags: ["mountain-pass"], lat: 46.54 }),
      announcement({ id: "recente", it: "Lavori.", tags: ["road-work"], lat: 46.6 }),
    );
    expect(nearbyEvents(closures, { lat: 46.5, lng: 11.35 }, NOW).map((event) => event.id)).toEqual(["hiver", "nuit", "plusieurs", "texte", "recente"]);
    const french = { ...bison(record({ end: null }))[0], id: "francais", natures: ["restriction" as const], start: 0 };
    expect(nearbyEvents([bison(record({ lat: 45.5 }))[0], french], iseran, NOW)[0].id).toBe("francais");
  });

  it("trie sur le point le plus proche de chaque événement", () => {
    const events = [bison(record({ lat: 45.55 }))[0], { ...bison(record({ lat: 45.5 }))[0], id: "deux-points", points: [{ lat: 45.65, lng: 7.03 }, { lat: 45.43, lng: 7.03 }] }];
    const near = nearbyEvents(events, iseran, NOW);
    expect(near.map((event) => event.id)).toEqual(["deux-points", events[0].id]);
    expect(near[0].distanceM).toBeLessThan(1500);
  });
});

describe("autour du départ", () => {
  const events = parseBisonFute(file("bison-fute.xml"), NOW)!.events;

  it("garde le rayon, trie par distance et marque ce qui est à venir", () => {
    const near = nearbyEvents(events, iseran, NOW);
    expect(near.map((event) => event.road)).toEqual(["D902"]);
    expect(near[0].distanceM).toBeLessThan(RADIUS_KM * 1000);
    expect(near[0].planned).toBe(false);
    expect(nearbyEvents(events, iseran, Date.parse("2026-11-01T00:00:00Z"))[0].planned).toBe(true);
    expect(nearbyEvents(events, iseran, Date.parse("2027-06-01T00:00:00Z"))).toEqual([]);
  });

  it("juge l'âge du fichier : ancien après 2 h, caché après 6 h", () => {
    const at = NOW;
    expect(fileAge(at, at + 2 * 3_600_000)).toBe("fresh");
    expect(fileAge(at, at + 2 * 3_600_000 + 1)).toBe("old");
    expect(fileAge(at, at + 6 * 3_600_000 + 1)).toBe("hidden");
  });

  it("ne demande que les sources du secteur", () => {
    expect(sectorsFor({ lat: 45.05, lng: 6.4 })).toEqual({ france: true, bolzano: false, navarre: false, osm: true, osmPartial: false });
    expect(sectorsFor({ lat: 46.5, lng: 11.35 })).toEqual({ france: false, bolzano: true, navarre: false, osm: true, osmPartial: false });
    expect(sectorsFor({ lat: 46.55, lng: 7.98 })).toEqual({ france: false, bolzano: false, navarre: false, osm: true, osmPartial: false });
    // Près de la frontière, côté italien : les sources françaises restent demandées.
    expect(sectorsFor({ lat: 45.2, lng: 7.05 }).france).toBe(true);
  });
});

describe("textes", () => {
  it("ne dit jamais qu'une route est ouverte ou sûre", () => {
    const said = JSON.stringify(frRoutes, (_, value) => (typeof value === "function" ? value.toString() : value));
    expect(said).not.toMatch(/route ouverte|praticable|(?<!non )déneigée|\bsûre?\b/i);
    expect(frRoutes.none).toContain("Ça ne veut pas dire que la route est ouverte");
  });
});
