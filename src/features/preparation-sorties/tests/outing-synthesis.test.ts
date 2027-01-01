import { describe, expect, it } from "vitest";
import { EMPTY_DETAILS } from "@/features/preparation-sorties/logique/sortie/details";
import { EMPTY_RATING } from "@/features/preparation-sorties/logique/sortie/rating";
import { DEFAULT_TIMING } from "@/features/preparation-sorties/logique/sortie/schedule";
import { synthesisHtml } from "@/features/preparation-sorties/logique/sortie/sheet-synthesis";
import { buildSheet, type SheetInput } from "@/features/preparation-sorties/logique/sortie/sheet";
import { EMPTY_PLAN_B } from "@/features/preparation-sorties/logique/sortie/turnaround";
import { synthesisTexts } from "@/shared/i18n/synthesis";
import { ASPECT_MIN_SLOPE } from "@/features/carte/relief/aspect";
import type { ParsedGpx } from "@/shared/gpx/types";
import { braEntry, buildSynthesis, eawsEntry, trackAltitudes, trackAspects, type SynthesisInput } from "@/features/preparation-sorties/logique/sortie/synthesis";
import type { Bra } from "@/features/meteo-avalanches/avalanches/logique/bra";
import type { Bulletin } from "@/features/meteo-avalanches/avalanches/logique/common";

const point = (lat: number, lon: number, ele: number | null) => ({ lat, lon, ele, time: null });
const gpx = (eles: Array<number | null>, origin?: ParsedGpx["origin"]): ParsedGpx =>
  ({ name: "Fictif", segments: [{ source: "track", name: null, points: eles.map((e, i) => point(45 + i * 0.001, 6, e)) }], waypoints: [], warnings: [], origin }) as unknown as ParsedGpx;

const NOW = Date.UTC(2026, 11, 21, 8, 0);
const bulletin = (over: Partial<Bulletin> = {}): Bulletin => ({
  id: "x", publishedAt: NOW - 3_600_000, validFrom: NOW - 3_600_000, validTo: NOW + 86_400_000, nextUpdate: null, regions: ["Fictive"],
  ratings: [{ level: 3, word: "marqué", subdivision: "", period: "all", elevation: "au-dessus de 2200 m" }],
  problems: [{ label: "Neige ventée", period: "all", elevation: "au-dessus de 2400 m", aspects: ["N", "NE"], text: "" }], rings: [], ...over,
});
const base: SynthesisInput = {
  gpx: gpx([1200, 2000, 2800]), now: NOW, available: { weather: true, webcams: true },
  weather: null,
  avalanche: { entries: [], withoutBulletin: [], unreachable: [], frenchMassifMissing: false },
  aspects: { status: "unknown" },
  huts: [], webcams: { step: "not-loaded" }, toVerify: [],
};
const line = (input: SynthesisInput, id: string) => buildSynthesis(input).lines.find((l) => l.id === id)!;

describe("trackAltitudes", () => {
  it("lit le plus bas et le plus haut du fichier, null sans altitude", () => {
    expect(trackAltitudes(gpx([1200, 2800, 2000]))).toEqual({ min: 1200, max: 2800 });
    expect(trackAltitudes(gpx([null, null]))).toBeNull();
  });
});

describe("trackAspects", () => {
  // Pente 30° vers l'ouest : l'altitude monte vers l'est.
  const slopeWest = ({ lon }: { lat: number; lon: number }) => (lon - 6) * 111_320 * Math.cos((45 * Math.PI) / 180) * Math.tan((30 * Math.PI) / 180);
  const line5 = Array.from({ length: 6 }, (_, i) => ({ lat: 45, lon: 6 + i * 0.0003 }));
  it("cite le versant d'une pente assez raide, même traversée sur un seul point (couloir court)", () => {
    expect(trackAspects(line5, slopeWest).aspects).toEqual(["W"]);
    expect(trackAspects(line5.slice(0, 1), slopeWest).aspects).toEqual(["W"]);
  });
  it("ignore les pentes douces", () => {
    expect(trackAspects(line5, () => 1500).aspects).toEqual([]);
  });
  it("compte les points illisibles sans rien deviner", () => {
    const result = trackAspects(line5, () => null);
    expect(result.aspects).toEqual([]);
    expect(result.unreadable).toBe(6);
  });
});

describe("entrées de bulletin", () => {
  it("EAWS : niveau, dates, altitudes et orientations citées", () => {
    const entry = eawsEntry(bulletin(), "SLF", NOW, "Europe/Zurich");
    expect(entry.state).toBe("valable");
    expect(entry.elevations).toEqual(["au-dessus de 2200 m", "au-dessus de 2400 m"]);
    expect(entry.aspects).toEqual(["N", "NE"]);
    expect(entry.levels[0]).toContain("marqué");
  });
  it("périmé et à venir sont reconnus", () => {
    expect(eawsEntry(bulletin({ validTo: NOW - 1 }), "SLF", NOW, "Europe/Zurich").state).toBe("expire");
    expect(eawsEntry(bulletin({ validFrom: NOW + 10 }), "SLF", NOW, "Europe/Zurich").state).toBe("a-venir");
  });
  it("BRA : aspects et niveau repris tels que publiés", () => {
    const bra = { massifId: 3, massif: "Mont-Blanc", amended: false, writtenAt: null, publishedAt: NOW - 1000, validTo: NOW + 1000, levels: [{ level: 3, where: "au-dessus de 2200 m", evolution: null }], maxLevel: 3, summary: "", aspects: ["N", "NE"], aspectsNote: "", warning: "", text: "", stability: "", trend: null } as unknown as Bra;
    const entry = braEntry(bra, NOW);
    expect(entry.area).toBe("Mont-Blanc");
    expect(entry.levels).toEqual(["Degré 3 sur 5 : marqué"]);
    expect(entry.aspects).toEqual(["N", "NE"]);
    expect(entry.elevations).toEqual(["au-dessus de 2200 m"]);
  });
});

describe("buildSynthesis", () => {
  it("sans rien de chargé, chaque ligne le dit et rien n'est inventé", () => {
    const { lines } = buildSynthesis(base);
    expect(lines.map((l) => l.id)).toEqual(["weather", "avalanche", "huts", "webcams", "stories"]);
    for (const id of ["weather", "avalanche", "webcams"]) expect(line(base, id).state).toBe("not-loaded");
  });

  it("omet météo et webcams quand le fournisseur est éteint", () => {
    const ids = buildSynthesis({ ...base, available: { weather: false, webcams: false } }).lines.map((l) => l.id);
    expect(ids).toEqual(["avalanche", "huts", "stories"]);
  });

  it("météo : point, date de demande, calculs des modèles et passages", () => {
    const l = line({ ...base, weather: { askedAt: NOW, point: "45.0000, 6.0000", timezone: "Europe/Paris", runs: [{ name: "ICON-D2", initialised: NOW / 1000 - 7200 }], passage: { status: "ok", shown: 2, total: 3 }, stale: false } }, "weather");
    expect(l.state).toBe("known");
    const text = l.facts.join(" ");
    expect(text).toContain("45.0000, 6.0000");
    expect(text).toContain("ICON-D2");
    expect(text).toContain("2 points de passage sur 3");
  });

  it("météo ancienne : l'avertit", () => {
    const l = line({ ...base, weather: { askedAt: NOW, point: "p", timezone: "Europe/Paris", runs: [], passage: { status: "no-date" }, stale: true } }, "weather");
    expect(l.facts.join(" ")).toContain("plus de trois heures");
    expect(l.facts.join(" ")).toContain("date de la sortie");
  });

  it("avalanche : bulletin et trace côte à côte, sans verdict", () => {
    const entry = eawsEntry(bulletin(), "SLF", NOW, "Europe/Zurich");
    const l = line({ ...base, avalanche: { entries: [entry], withoutBulletin: [], unreachable: [], frenchMassifMissing: false }, aspects: { status: "ok", aspects: ["W", "NW"], at: NOW } }, "avalanche");
    const text = l.facts.join(" ");
    expect(l.state).toBe("known");
    expect(text).toContain("Diffusé le");
    expect(text).toContain("Valable du");
    expect(text).toContain("au-dessus de 2400 m");
    expect(text).toContain("Orientations citées par le bulletin : N, NE");
    expect(text).toContain("de 1200 à 2800 m");
    expect(text).toContain("O, NO");
    expect(text).toContain("À croiser toi-même");
    expect(text).not.toMatch(/\bsûr\b|feu vert|OK/i);
  });

  it("avalanche périmée : le dit, ne reprend ni niveau ni détail", () => {
    const entry = eawsEntry(bulletin({ validTo: NOW - 1 }), "SLF", NOW, "Europe/Zurich");
    const l = line({ ...base, avalanche: { entries: [entry], withoutBulletin: [], unreachable: [], frenchMassifMissing: false } }, "avalanche");
    expect(l.state).toBe("expired");
    expect(l.facts.join(" ")).toContain("périmé");
    expect(l.facts.join(" ")).not.toContain("marqué");
    expect(l.facts.join(" ")).not.toContain("À croiser");
  });

  it("avalanche : aucun bulletin pour ce point, jamais comblé", () => {
    const l = line({ ...base, avalanche: { entries: [], withoutBulletin: ["SLF"], unreachable: [], frenchMassifMissing: false } }, "avalanche");
    expect(l.state).toBe("none");
    expect(l.facts.join(" ")).toContain("aucun bulletin");
  });

  it("avalanche : aucun versant repéré n'est dit « non repéré », jamais « aucun versant », avec le seuil et ce qui n'est pas lu", () => {
    const entry = eawsEntry(bulletin(), "SLF", NOW, "Europe/Zurich");
    const text = line({ ...base, avalanche: { entries: [entry], withoutBulletin: [], unreachable: [], frenchMassifMissing: false }, aspects: { status: "ok", aspects: [], at: NOW } }, "avalanche").facts.join(" ");
    expect(text).toContain("Non repéré par ce calcul");
    expect(text).toContain("un couloir court");
    expect(text).toContain(`${ASPECT_MIN_SLOPE}°`);
    expect(text).not.toContain("Aucun versant");
    expect(text).toContain("au-dessus de ta trace");
    expect(text).toContain("point de départ seulement");
  });

  it("avalanche : le seuil cité vient de ASPECT_MIN_SLOPE", () => {
    const text = line({ ...base, aspects: { status: "ok", aspects: ["W"], at: NOW } }, "avalanche").facts.join(" ");
    expect(text).toContain(`${ASPECT_MIN_SLOPE}° ou plus`);
  });

  it("webcams : limite de débit dite comme telle, pas « Windy ne répond pas »", () => {
    const l = line({ ...base, webcams: { step: "busy" } }, "webcams");
    expect(l.facts.join(" ")).toContain("Trop de demandes");
    expect(l.facts.join(" ")).not.toContain("ne répond pas");
  });

  it("météo de plus de trois heures : état périmé", () => {
    expect(line({ ...base, weather: { askedAt: NOW, point: "p", timezone: "Europe/Paris", runs: [], passage: { status: "no-date" }, stale: true } }, "weather").state).toBe("expired");
    expect(line({ ...base, weather: { askedAt: NOW, point: "p", timezone: "Europe/Paris", runs: [], passage: { status: "no-date" }, stale: false } }, "weather").state).toBe("known");
  });

  it("avalanche : bulletin illisible, dit sans conclure à l'absence", () => {
    const l = line({ ...base, avalanche: { entries: [], withoutBulletin: [], unreachable: ["SLF"], frenchMassifMissing: false } }, "avalanche");
    expect(l.facts.join(" ")).toContain("n’a pas pu être lu");
    expect(l.facts.join(" ")).not.toContain("aucun bulletin");
  });

  it("avalanche : massif français non choisi, et orientations impossibles à lire", () => {
    const l = line({ ...base, avalanche: { entries: [], withoutBulletin: [], unreachable: [], frenchMassifMissing: true }, aspects: { status: "failed" } }, "avalanche");
    expect(l.facts.join(" ")).toContain("choisis un massif");
    expect(l.facts.join(" ")).toContain("pas pu être lu");
  });

  it("trace sans altitude : le dit", () => {
    const l = line({ ...base, gpx: gpx([null, null]) }, "avalanche");
    expect(l.facts.join(" ")).toContain("inconnues");
  });

  it("refuges : copiés de refuges.info avec leur date, état inconnu dit inconnu", () => {
    const hut = { id: 1, name: "Refuge Fictif", kind: "refuge", altitude: 2100, places: 20, state: null, link: null, keptOn: "2026-12-02" };
    const l = line({ ...base, huts: [hut] }, "huts");
    expect(l.source).toContain("refuges.info");
    expect(l.facts.join(" ")).toContain("état écrit par les contributeurs : inconnu");
    expect(line(base, "huts").state).toBe("none");
  });

  it("refuges : un lieu du catalogue renvoie à sa fiche, et seule sa source est créditée", () => {
    const place = { id: "r00000000000a", name: "Cabane fictive", kind: "Cabane", altitude: 2100, places: null, state: null, link: null, keptOn: "2026-12-02" };
    const hut = { id: 1, name: "Refuge Fictif", kind: "refuge", altitude: 2100, places: 20, state: null, link: null, keptOn: "2026-12-02" };
    const alone = line({ ...base, huts: [place] }, "huts");
    expect(alone.source).toBe("OpenStreetMap (ODbL 1.0)");
    expect(alone.facts.join(" ")).toContain("Cabane fictive : copié le 2 décembre 2026 du catalogue, le reste est sur sa fiche.");
    expect(alone.facts.join(" ")).not.toMatch(/refuges\.info|état|ouvert :/);
    expect(line({ ...base, huts: [hut, place] }, "huts").source).toBe("refuges.info (CC BY-SA 2.0) ; OpenStreetMap (ODbL 1.0)");
    expect(line({ ...base, huts: [hut] }, "huts").source).toBe("refuges.info (CC BY-SA 2.0)");
    expect(line(base, "huts").source).toBe("la liste de ta sortie");
  });

  it("webcams : nombre, date de la plus récente, ou aucune sans conclure", () => {
    const found = line({ ...base, webcams: { step: "found", count: 2, total: 5, receivedAt: NOW, latestImage: NOW - 600_000 } }, "webcams");
    expect(found.facts.join(" ")).toContain("2 webcams (sur 5 annoncées)");
    expect(found.facts.join(" ")).toContain("Image la plus récente");
    const none = line({ ...base, webcams: { step: "found", count: 0, total: 0, receivedAt: NOW, latestImage: null } }, "webcams");
    expect(none.facts.join(" ")).toContain("ne prouve pas");
  });

  it("récits : lien camptocamp de l'itinéraire, sinon recherche générique, jamais de date", () => {
    const origin = { source: "c2c", id: 42, name: "Col Fictif", pageUrl: "https://www.camptocamp.org/routes/42", licence: { name: "", url: "", attributionUrl: "" }, modified: "2020-01-01", copied: "2026-12-01", grades: [], cut: false } as unknown as ParsedGpx["origin"];
    const withOrigin = line({ ...base, gpx: gpx([1, 2], origin) }, "stories");
    expect(withOrigin.link?.href).toBe("https://www.camptocamp.org/routes/42");
    expect(withOrigin.facts.join(" ")).not.toMatch(/2020/);
    const without = line(base, "stories");
    expect(without.link?.href).toMatch(/^https:\/\/www\.camptocamp\.org\//);
    expect(without.link?.href).not.toContain("/routes/42");
  });

  it("ce qu'AlpiSafe ne sait pas et à vérifier par toi", () => {
    const result = buildSynthesis({ ...base, toVerify: ["Pas de cotation"] });
    expect(result.unknown.join(" ")).toContain("La neige sur ton itinéraire");
    expect(result.toVerify).toEqual(["Pas de cotation"]);
  });
});

describe("synthèse dans la fiche imprimable", () => {
  const sheetInput: SheetInput = {
    title: "Montée fictive", demo: false, madeOn: "2026-12-21", gpx: gpx([1000, 1600]), checkpoints: [], timing: DEFAULT_TIMING, planB: EMPTY_PLAN_B,
    rating: EMPTY_RATING, details: EMPTY_DETAILS, variant: null, includeNames: false, checklist: [], pack: [], huts: [], nights: [], dayStarts: [],
  };
  it("sans synthèse, la fiche ne change pas d'un octet", () => {
    expect(buildSheet({ ...sheetInput, synthesisSection: "" })).toBe(buildSheet(sheetInput));
    expect(buildSheet(sheetInput)).not.toContain(synthesisTexts.title);
  });
  it("avec synthèse : chaque rubrique avec son état et sa source, le non chargé dit non chargé, tout est échappé", () => {
    const entry = { ...eawsEntry(bulletin(), "SLF", NOW, "Europe/Zurich"), area: "<b>Zone</b>" };
    const html = buildSheet({ ...sheetInput, synthesisSection: synthesisHtml(buildSynthesis({ ...base, avalanche: { entries: [entry], withoutBulletin: [], unreachable: [], frenchMassifMissing: false } })) });
    expect(html).toContain(`<h2>${synthesisTexts.title}</h2>`);
    expect(html).toContain("&lt;b&gt;Zone&lt;/b&gt;");
    expect(html).not.toContain("<b>Zone</b>");
    expect(html).toContain(synthesisTexts.sheetNotLoaded);
    expect(html).toContain("Source : la liste de ta sortie");
    expect(html).not.toContain("refuges.info");
  });
});
