import { describe, expect, it } from "vitest";
import type { ParsedGpx, TrackPoint, TrackSegment } from "@/shared/gpx/types";
import { compareRoutes, type CompareOptions, type Side } from "@/features/preparation-sorties/logique/sortie/compare";
import { describeRating, EMPTY_RATING, EMPTY_TRACK_RATING, sourceAge, swapRatings, type Rating } from "@/features/preparation-sorties/logique/sortie/rating";
import { DEFAULT_TIMING } from "@/features/preparation-sorties/logique/sortie/schedule";
import { steepestSlope } from "@/shared/trace/slope";

const p = (lat: number, ele: number | null): TrackPoint => ({ lat, lon: 6, ele, time: null });
const seg = (...points: TrackPoint[]): TrackSegment => ({ source: "track", name: null, points });
const gpx = (...segments: TrackSegment[]): ParsedGpx => ({ name: "fictive", segments, waypoints: [], warnings: [] });
// 0,009° de latitude font environ 1 km.
const climb = gpx(seg(p(45, 1000), p(45.009, 1300), p(45.018, 1600), p(45.027, 1350), p(45.036, 1350)));
const short = gpx(seg(p(45, 1000), p(45.015, 1200)));
const side = (route: ParsedGpx, rating: Rating = EMPTY_RATING): Side => ({ gpx: route, rating, checkpoints: [], turn: { checkpoint: "", limit: "" } });
const options: CompareOptions = { timing: DEFAULT_TIMING, severalDays: false, thisYear: 2026 };
/** Les unités sont précédées d'une espace insécable : on la ramène à une espace simple. */
const plain = (text: string) => text.replace(/\s/g, " ");

const compare = (main: Side, variant: Side, extra: Partial<CompareOptions> = {}) => compareRoutes(main, variant, { ...options, ...extra });
const rows = (result: ReturnType<typeof compare>) => result.groups.flatMap((group) => group.rows);
const row = (result: ReturnType<typeof compare>, label: string) => {
  const found = rows(result).find((r) => r.label === label);
  return found && { main: { ...found.main, value: plain(found.main.value) }, variant: { ...found.variant, value: plain(found.variant.value) } };
};

describe("pente la plus forte sur 100 m", () => {
  it("la calcule le long de la trace, montée ou descente", () => {
    expect(steepestSlope(climb.segments)).toBeCloseTo(30, 0);
    expect(steepestSlope(short.segments)).toBeCloseTo(12, 0);
  });

  it("lisse les points serrés sur au moins 100 m", () => {
    // Un ressaut de 20 m entre deux points voisins de 11 m, puis du plat : sur 100 m, environ 20 %.
    const step = gpx(seg(p(45, 1000), p(45.0001, 1020), ...Array.from({ length: 12 }, (_, i) => p(45.0002 + i * 0.0001, 1020))));
    expect(steepestSlope(step.segments)).toBeGreaterThan(15);
    expect(steepestSlope(step.segments)).toBeLessThan(21);
  });

  it("ne dit rien sans altitude, sur moins de 100 m, ou à travers une coupure", () => {
    expect(steepestSlope(gpx(seg(p(45, null), p(45.01, null))).segments)).toBeNull();
    expect(steepestSlope(gpx(seg(p(45, 1000), p(45.0005, 1050))).segments)).toBeNull();
    expect(steepestSlope(gpx(seg(p(45, 1000), p(45.0004, 1000)), seg(p(45.0006, 2000), p(45.001, 2000))).segments)).toBeNull();
  });
});

describe("comparaison d'une variante", () => {
  it("range les critères en difficulté publiée, terrain et horaire", () => {
    const result = compare(side(climb), side(short));
    expect(result.groups.map((g) => g.title)).toEqual(["Difficulté publiée", "Terrain, d’après les fichiers", "Horaire et demi-tour"]);
    expect(row(result, "Distance")).toMatchObject({ main: { value: "4,0 km", status: "calcule" }, variant: { value: "1,7 km", status: "calcule" } });
    expect(row(result, "Montée")).toMatchObject({ main: { value: "600 m" }, variant: { value: "200 m" } });
    expect(row(result, "Descente")).toMatchObject({ main: { value: "250 m" }, variant: { value: "0 m" } });
    expect(row(result, "Point haut")).toMatchObject({ main: { value: "1 600 m" }, variant: { value: "1 200 m" } });
    expect(row(result, "Pente la plus forte (sur 100 m)")).toMatchObject({ main: { value: "30 %", status: "calcule" }, variant: { value: "12 %" } });
    expect(row(result, "Durée estimée")).toMatchObject({ main: { value: "3 h", status: "estime" }, variant: { value: "55 min" } });
    expect(row(result, "Arrivée estimée")).toBeUndefined();
    expect(row(result, "Demi-tour noté")).toMatchObject({ main: { value: "Aucun", status: "indisponible" } });
  });

  it("ne classe rien : aucun score, aucun feu vert, et la liste de ce qui n'est pas vérifié", () => {
    const result = compare(side(climb), side(short));
    const text = JSON.stringify(result);
    expect(text).not.toMatch(/score|meilleur|recommand|\bsûr\b|sans danger|feu vert/i);
    expect(result.unchecked).toEqual([
      "Fermetures officielles",
      "Passages raides ou délicats signalés par un topo",
      "Abris et refuges, et leur accès",
      "Météo",
      "Bulletin d’avalanche et neige",
      "Points d’eau",
    ]);
  });

  it("n'ajoute les heures d'arrivée que pour une journée avec un départ connu", () => {
    const timing = { ...DEFAULT_TIMING, start: "07:00" };
    expect(row(compare(side(climb), side(short), { timing }), "Arrivée estimée")).toMatchObject({ main: { value: "10 h 00", status: "estime" }, variant: { value: "7 h 55" } });
    const days = compare(side(climb), side(short), { timing, severalDays: true });
    expect(row(days, "Arrivée estimée")).toBeUndefined();
    expect(days.groups[2].warnings.join(" ")).toContain("pas d’heures de passage");
  });

  it("ne comble pas ce qui manque, et dit que la comparaison ne se fait pas", () => {
    const result = compare(side(climb), side(gpx(seg(p(45, null), p(45.015, null)))));
    for (const label of ["Montée", "Descente", "Point haut", "Pente la plus forte (sur 100 m)", "Durée estimée"]) {
      expect(row(result, label)!.variant.status).toBe("indisponible");
    }
    expect(row(result, "Montée")!.variant.value).toBe("Inconnue");
    expect(result.groups[1].warnings.join(" ")).toContain("La variante n’a pas d’altitude : montée, descente, pente et durée ne se comparent pas.");
  });

  it("marque « à vérifier » ce qu'un fichier incomplet rend incertain, avec la raison", () => {
    const route: ParsedGpx = { ...gpx({ source: "route", name: null, points: [p(45, 1000), p(45.015, 1200)] }), warnings: [{ code: "sparse-points" }] };
    const result = compare(side(climb), side(route));
    for (const label of ["Distance", "Montée", "Pente la plus forte (sur 100 m)", "Durée estimée"]) {
      expect(row(result, label)!.variant.status).toBe("a-verifier");
    }
    expect(row(result, "Distance")!.variant.why).toContain("lignes droites");
    const gap = compare(side(gpx(seg(p(45, 1000), p(45.01, 1100)), seg(p(45.02, 1100), p(45.03, 1200)))), side(short));
    expect(row(gap, "Distance")!.main.why).toContain("coupure");
    const partial = compare(side(gpx(seg(p(45, 1000), p(45.005, null), p(45.01, 1100)))), side(short));
    expect(row(partial, "Montée")!.main).toMatchObject({ status: "a-verifier", why: "altitude incomplète" });
  });

  it("dit qu'en alpinisme la durée vient de la règle de marche seule", () => {
    const rating: Rating = { ...EMPTY_RATING, activity: "alpinisme" };
    const result = compare(side(climb, rating), side(short, rating));
    expect(row(result, "Durée estimée")!.main).toMatchObject({ status: "a-verifier", why: "règle de marche seule" });
    expect(result.groups[2].warnings.join(" ")).toContain("Règle de marche seule (Club alpin allemand)");
  });

  it("reprend le demi-tour noté sur chaque trace", () => {
    const main: Side = { ...side(climb), checkpoints: [{ id: "ajout-1", index: 2, name: "Col", origin: "ajout" }], turn: { checkpoint: "ajout-1", limit: "11:00" } };
    expect(row(compare(main, side(short)), "Demi-tour noté")!.main).toMatchObject({ value: "Col, avant 11 h 00", status: "saisi" });
    expect(row(compare({ ...main, turn: { checkpoint: "arrivee", limit: "" } }, side(short)), "Demi-tour noté")!.main.value).toBe("Arrivée, sans heure limite");
  });
});

describe("cotations comparées", () => {
  const rated: Rating = { activity: "alpinisme", scale: "cas-montagne", grade: "ad+", source: "Topo fictif", year: "2025" };
  const cell = (rating: Rating) => row(compare(side(climb, rating), side(short)), "Cotation publiée")!.main;

  it("une trace sans cotation est « non cotée », jamais facile", () => {
    expect(cell(EMPTY_RATING)).toMatchObject({ value: "Non coté", status: "non-cote", why: "Cela ne veut pas dire facile." });
  });

  it("montre le degré, son référentiel et sa source datée", () => {
    expect(cell(rated)).toEqual({ value: "AD+", status: "saisi", why: "CAS, haute montagne (F à EX) · Topo fictif, 2025", gauges: [{ at: 3, of: 7, label: "3 sur 7" }] });
  });

  it("garde les crans d'un degré reconnu, et les laisse vides sinon", () => {
    expect(cell({ ...rated, year: "2019" }).gauges).toHaveLength(1);
    expect(cell({ ...rated, source: "" }).gauges).toHaveLength(1);
    for (const empty of [EMPTY_RATING, { ...rated, scale: "" as const }, { ...rated, grade: "T3" }]) expect(cell(empty).gauges).toEqual([]);
    expect(row(compare(side(climb, rated), side(short)), "Distance")!.main.gauges).toBeUndefined();
  });

  it("signale une source ancienne, sans date, sans référentiel ou mal écrite", () => {
    expect(cell({ ...rated, year: "2019" })).toMatchObject({ status: "ancienne", why: "CAS, haute montagne (F à EX) · Topo fictif, 2019 : 7 ans" });
    expect(cell({ ...rated, year: "" })).toMatchObject({ status: "a-verifier", why: "CAS, haute montagne (F à EX) · année de la source non précisée" });
    expect(cell({ ...rated, source: "" })).toMatchObject({ status: "a-verifier", why: "CAS, haute montagne (F à EX) · source non précisée" });
    expect(cell({ ...rated, scale: "" })).toMatchObject({ status: "a-verifier", why: "référentiel non précisé" });
    expect(cell({ ...rated, grade: "T3" })).toMatchObject({ value: "T3", status: "a-verifier", why: "pas un degré de ce référentiel" });
  });

  it("dit quand deux degrés ne se comparent pas", () => {
    const warnings = (variant: Rating) => compare(side(climb, rated), side(short, variant)).groups[0].warnings.join(" ");
    expect(warnings({ ...rated, grade: "D" })).toBe("");
    expect(warnings({ ...rated, scale: "ffme-global", grade: "D" })).toContain("Référentiels différents : ces deux degrés ne se comparent pas.");
    expect(warnings({ ...rated, grade: "" })).toContain("Une des deux traces n’a pas de cotation reconnue : la difficulté ne se compare pas.");
  });
});

describe("année de la source", () => {
  it("ne compte que quatre chiffres plausibles", () => {
    expect(sourceAge("2019", 2026)).toBe(7);
    expect(sourceAge(" 2026 ", 2026)).toBe(0);
    for (const wrong of ["", "19", "2027", "vers 2019", "1800"]) expect(sourceAge(wrong, 2026)).toBeNull();
  });

  it("signale une information de cinq ans ou plus, avec la source", () => {
    const rating: Rating = { activity: "randonnee", scale: "cas-rando", grade: "T3", source: "Topo fictif", year: "2021" };
    expect(describeRating(rating, 2026).old).toBe("Information ancienne : source de 2021 (5 ans). Vérifie ce qui a changé depuis.");
    expect(describeRating({ ...rating, year: "2022" }, 2026).old).toBeUndefined();
    expect(describeRating(rating).old).toBeUndefined();
    expect(describeRating(rating, 2026).note).toBe("Saisie par toi, d’après : Topo fictif (2021).");
  });
});

describe("cotation de chaque trace", () => {
  const main: Rating = { activity: "randonnee", scale: "cas-rando", grade: "T3", source: "Topo A", year: "2024" };

  it("suit sa trace quand les plans s'échangent, l'activité reste à la sortie", () => {
    const variant = { ...EMPTY_TRACK_RATING, scale: "cas-rando" as const, grade: "T2" };
    const once = swapRatings(main, variant);
    expect(once.main).toEqual({ ...variant, activity: "randonnee" });
    expect(once.variant).toEqual({ scale: "cas-rando", grade: "T3", source: "Topo A", year: "2024" });
    expect(swapRatings(once.main, once.variant).main).toEqual(main);
  });

  it("une variante jamais cotée devient un plan non coté, sans référentiel d'une autre activité", () => {
    expect(swapRatings(main, undefined).main).toEqual({ ...EMPTY_RATING, activity: "randonnee" });
    expect(swapRatings({ ...main, activity: "ski", scale: "" }, { ...EMPTY_TRACK_RATING, scale: "cas-rando", grade: "T2" }).main.scale).toBe("");
  });
});
