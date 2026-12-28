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

describe("Bison Futé", () => {
  const read = parseBisonFute(file("bison-fute.xml"), NOW)!;

  it("lit l'heure de publication du fichier", () => {
    expect(read.publishedAt).toBe(Date.parse("2026-12-28T02:24:32.581+01:00"));
  });

  it("écarte les événements finis et réunit les enregistrements jumeaux d'une situation", () => {
    expect(read.events.some((event) => event.text?.includes("Glandon"))).toBe(false);
    const col = read.events.filter((event) => event.road === "D902");
    expect(col).toHaveLength(1);
    expect(col[0]).toMatchObject({
      source: "bison", natures: ["snowBlocked", "winterClosed"], lang: "fr", emitter: expect.any(String),
      start: Date.parse("2026-11-05T13:42:03.532+01:00"), end: Date.parse("2027-05-28T10:00:00+02:00"),
      published: expect.any(Number),
    });
    expect(col[0].place).toContain("Val-d'Isère");
    expect(col[0].text).toContain("Fermeture du col de l'Iseran");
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
    expect(gorges.text).not.toContain("La mesure est obligatoire");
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
    const col = events.find((event) => event.text?.includes("Timmels"))!;
    expect(col).toMatchObject({ source: "bolzano", lang: "it", natures: ["winterClosed"], end: null, road: null });
    expect(col.points).toEqual([{ lat: 46.8825050937863, lng: 11.1133554166593 }]);
    expect(col.published).toBe(Date.parse("2026-11-26T09:40:00.3598326+00:00"));
  });

  it("ne relaie pas « aucune limitation » et écarte les annonces finies", () => {
    expect(events.some((event) => event.text?.includes("Nessuna limitazione"))).toBe(false);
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
    expect(JSON.stringify(closures.list)).not.toContain("péage");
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
    expect(sectorsFor({ lat: 45.05, lng: 6.4 })).toEqual({ france: true, bolzano: false });
    expect(sectorsFor({ lat: 46.5, lng: 11.35 })).toEqual({ france: false, bolzano: true });
    expect(sectorsFor({ lat: 46.55, lng: 7.98 })).toEqual({ france: false, bolzano: false });
    // Près de la frontière, côté italien : les sources françaises restent demandées.
    expect(sectorsFor({ lat: 45.2, lng: 7.05 }).france).toBe(true);
  });
});

describe("textes", () => {
  it("ne dit jamais qu'une route est ouverte ou sûre", () => {
    const said = JSON.stringify(frRoutes, (_, value) => (typeof value === "function" ? value.toString() : value));
    expect(said).not.toMatch(/route ouverte|praticable|déneigée|\bsûre?\b/i);
    expect(frRoutes.none).toContain("Ça ne veut pas dire que la route est ouverte");
  });
});
