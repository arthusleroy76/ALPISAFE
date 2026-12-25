import { describe, expect, it } from "vitest";
import { ACTIVITIES, describeRating, EMPTY_RATING, GRADE_MAX, withActivity } from "@/features/preparation-sorties/logique/sortie/rating";
import { readGrade, SCALES, scalesFor, shadeOf, type ScaleId } from "@/features/preparation-sorties/logique/sortie/scales";

const ids = (activity: Parameters<typeof scalesFor>[0]) => scalesFor(activity).map((scale) => scale.id);
const code = (id: ScaleId, grade: string) => readGrade(id, grade)?.code ?? null;
const meaning = (id: ScaleId, grade: string) => readGrade(id, grade)?.meaning ?? "";

describe("référentiels de cotation", () => {
  it("propose à chaque activité ses échelles publiées, jamais une note commune", () => {
    expect(ids("randonnee")).toEqual(["cas-rando", "ffrando"]);
    expect(ids("alpinisme")).toEqual(["cas-montagne", "ffme-global"]);
    expect(ids("ski")).toEqual(["cas-ski"]);
    expect(ids("escalade")).toEqual(["ffme-falaise", "ffme-bloc", "ffme-artif", "ffme-global"]);
    expect(ids("via-ferrata")).toEqual(["cas-ferrata"]);
    expect(ids("")).toEqual([]);
    for (const activity of ACTIVITIES) expect(scalesFor(activity.id).length).toBeGreaterThan(0);
  });

  it("donne pour chacun un éditeur, une date, une adresse, ce qu'il mesure et ses limites", () => {
    for (const scale of SCALES) {
      for (const field of [scale.name, scale.publisher, scale.dated, scale.summary, scale.limits, scale.writing]) expect(field.length).toBeGreaterThan(3);
      expect(scale.url).toMatch(/^https:\/\/www\.(sac-cas\.ch|ffme\.fr|ffrandonnee\.fr)\//);
      expect(scale.checkedOn).toBe("30 novembre 2026");
    }
  });

  it("n'emploie jamais un mot qui promettrait la sécurité", () => {
    const text = JSON.stringify(SCALES.map((scale) => [scale.summary, scale.limits, scale.degrees]));
    expect(text).not.toMatch(/\bsûr\b|\bsûre\b|sans danger|feu vert/i);
  });

  it("chaque degré listé se relit dans son propre référentiel et tient dans le champ", () => {
    for (const scale of SCALES) {
      for (const degree of scale.degrees) {
        expect(degree.code.length).toBeLessThanOrEqual(GRADE_MAX);
        if (scale.id !== "ffrando") expect(code(scale.id, degree.code)).toBe(degree.code);
      }
    }
  });

  it("randonnée CAS : T1 à T6, affinés par – et +", () => {
    expect(code("cas-rando", " t 3 + ")).toBe("T3+");
    expect(code("cas-rando", "T4–")).toBe("T4-");
    expect(code("cas-rando", "T1")).toBe("T1");
    for (const wrong of ["T0", "T7", "3", "PD", "T3++", ""]) expect(code("cas-rando", wrong)).toBeNull();
    expect(meaning("cas-rando", "T6")).toContain("sans chemin");
  });

  it("haute montagne CAS : F à EX, – et + à partir de PD, ABO lu comme EX", () => {
    expect(code("cas-montagne", "pd−")).toBe("PD-");
    expect(code("cas-montagne", "ED+")).toBe("ED+");
    expect(code("cas-montagne", "abo")).toBe("EX");
    for (const wrong of ["F+", "F-", "T3", "6a"]) expect(code("cas-montagne", wrong)).toBeNull();
    expect(meaning("cas-montagne", "AD+")).toContain("crevasses");
  });

  it("ski CAS : F ou F+, – et + de PD à ED, EX seul", () => {
    expect(code("cas-ski", "f+")).toBe("F+");
    expect(code("cas-ski", "TD-")).toBe("TD-");
    expect(code("cas-ski", "EX")).toBe("EX");
    for (const wrong of ["F-", "EX+", "ABO", "5.3"]) expect(code("cas-ski", wrong)).toBeNull();
    expect(meaning("cas-ski", "AD")).toContain("35°");
    expect(meaning("cas-ski", "EX")).toContain("extraordinairement difficile");
  });

  it("FFME : falaise de 3 à 9, bloc de 1b à 8c, artificielle de A0 à A5", () => {
    expect(code("ffme-falaise", " 6A+ ")).toBe("6a+");
    expect(code("ffme-falaise", "9b+")).toBe("9b+");
    for (const wrong of ["2c", "10a", "6d", "A1", "VI"]) expect(code("ffme-falaise", wrong)).toBeNull();
    expect(code("ffme-bloc", "1b")).toBe("1b");
    expect(code("ffme-bloc", "8c")).toBe("8c");
    for (const wrong of ["1a", "8c+", "9a", "5"]) expect(code("ffme-bloc", wrong)).toBeNull();
    expect(code("ffme-artif", "a2+")).toBe("A2+");
    for (const wrong of ["A6", "2", "6a"]) expect(code("ffme-artif", wrong)).toBeNull();
  });

  it("FFME global : F à ABO, avec le nom publié", () => {
    expect(code("ffme-global", "abo-")).toBe("ABO-");
    expect(meaning("ffme-global", "ABO")).toContain("abominable");
    expect(code("ffme-global", "EX")).toBeNull();
  });

  it("via ferrata CAS : K1 à K6, sans intermédiaire inventé", () => {
    expect(code("cas-ferrata", "k3")).toBe("K3");
    expect(meaning("cas-ferrata", "K1")).toContain("Facile");
    for (const wrong of ["K0", "K7", "K3+", "K2/K3"]) expect(code("cas-ferrata", wrong)).toBeNull();
  });

  it("FFRandonnée : trois critères séparés, un critère absent reste non coté", () => {
    expect(code("ffrando", "e4/t2/r3")).toBe("E4 T2 R3");
    expect(meaning("ffrando", "E4 T2 R3")).toBe("Effort 4 sur 5 : assez difficile. Technicité 2 sur 5 : assez facile. Risque 3 sur 5 : peu élevé.");
    expect(meaning("ffrando", "E2")).toBe("Effort 2 sur 5 : assez facile. Technicité : non cotée. Risque : non coté.");
    expect(meaning("ffrando", "R5")).toContain("danger de mort");
    for (const wrong of ["E6", "T0", "4", "E1 E2", "R3 E1", "E1x"]) expect(code("ffrando", wrong)).toBeNull();
  });
});

describe("crans : la place du degré dans sa propre échelle", () => {
  const places = (id: ScaleId, grade: string) => readGrade(id, grade)?.gauges.map((g) => g.label);

  it("compte la place dans l'échelle choisie, sans que – ou + la change", () => {
    expect(places("cas-rando", "T3+")).toEqual(["3 sur 6"]);
    expect(places("cas-montagne", "AD-")).toEqual(["3 sur 7"]);
    expect(places("cas-ski", "EX")).toEqual(["7 sur 7"]);
    expect(places("ffme-global", "F")).toEqual(["1 sur 7"]);
    expect(places("cas-ferrata", "K6")).toEqual(["6 sur 6"]);
    expect(places("ffme-falaise", "6b+")).toEqual(["4 sur 7"]);
    expect(places("ffme-bloc", "8a")).toEqual(["8 sur 8"]);
    expect(places("ffme-artif", "A0")).toEqual(["1 sur 6"]);
  });

  it("garde les trois critères FFRandonnée séparés, un critère absent restant vide", () => {
    expect(readGrade("ffrando", "E4 R3")?.gauges).toEqual([
      { at: 4, of: 5, label: "Effort 4 sur 5" },
      { at: null, of: 5, label: "Technicité : non cotée" },
      { at: 3, of: 5, label: "Risque 3 sur 5" },
    ]);
  });

  it("étale les sept teintes du début à la fin de chaque échelle", () => {
    for (const of of [5, 6, 7, 8]) {
      const shades = Array.from({ length: of }, (_, i) => shadeOf(i + 1, of));
      expect([shades[0], shades.at(-1)]).toEqual([1, 7]);
      expect(shades).toEqual([...shades].sort((a, b) => a - b));
    }
  });

  it("aucun cran sans degré reconnu", () => {
    const rating = { activity: "randonnee", scale: "cas-rando", grade: "", source: "", year: "" } as const;
    expect(describeRating(rating).gauges).toBeUndefined();
    expect(describeRating({ ...rating, grade: "PD" }).gauges).toBeUndefined();
    expect(describeRating({ ...rating, scale: "", grade: "T3" }).gauges).toBeUndefined();
    expect(describeRating({ ...rating, grade: "T3" }).gauges).toHaveLength(1);
  });
});

describe("cotation dans son référentiel", () => {
  const rating = { activity: "randonnee", scale: "cas-rando", grade: "t3", source: "Topo fictif", year: "" } as const;

  it("explique le degré reconnu et dit d'où vient le référentiel", () => {
    const shown = describeRating(rating);
    expect(shown.title).toBe("T3 · Randonnée");
    expect(shown.meaning).toContain("Sentier");
    expect(shown.scale?.publisher).toBe("Club Alpin Suisse (CAS)");
    expect(shown.scale?.dated).toContain("8 août 2023");
    expect(shown.warning).toBeUndefined();
  });

  it("garde l'écriture saisie et demande de vérifier quand elle n'est pas du référentiel", () => {
    const shown = describeRating({ ...rating, grade: "PD" });
    expect(shown.title).toBe("PD · Randonnée");
    expect(shown.meaning).toBeUndefined();
    expect(shown.warning).toContain("À vérifier");
    expect(shown.warning).toContain("T1 à T6");
  });

  it("montre le référentiel même sans degré, sans rien en déduire", () => {
    const shown = describeRating({ ...rating, grade: "" });
    expect(shown.title).toBe("Non coté");
    expect(shown.meaning).toBeUndefined();
    expect(shown.warning).toBeUndefined();
    expect(shown.scale?.id).toBe("cas-rando");
    expect(describeRating(EMPTY_RATING).scale).toBeUndefined();
  });

  it("ignore un référentiel qui n'est pas celui de l'activité", () => {
    const shown = describeRating({ ...rating, activity: "ski" });
    expect(shown.scale).toBeUndefined();
    expect(shown.meaning).toBeUndefined();
  });

  it("changer d'activité garde la saisie, mais pas un référentiel qui ne vaut plus", () => {
    expect(withActivity(rating, "ski")).toEqual({ ...rating, activity: "ski", scale: "" });
    expect(withActivity({ ...rating, activity: "alpinisme", scale: "ffme-global" }, "escalade").scale).toBe("ffme-global");
    expect(withActivity(rating, "").scale).toBe("");
  });
});
