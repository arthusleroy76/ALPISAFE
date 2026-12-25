import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DangerIcon } from "@/features/meteo-avalanches/avalanches/composants/DangerIcon";
import { PROBLEM_PATHS, RATING_PATHS, RiskIcon, SIGN_PATHS } from "@/ui/composants/RiskIcon";
import { compassOf, elevationSide, PROBLEMS } from "@/features/meteo-avalanches/avalanches/logique/common";
import { SIGNS } from "@/features/preparation-sorties/logique/parcours/prep";
import { GRADE_SCALES, gradeStep } from "@/features/itineraires/logique/grade-scales";

describe("pictogrammes d’évaluation", () => {
  it("dessine chaque problème avalancheux, jamais la situation favorable ni l’absence de problème marqué", () => {
    const drawn = Object.keys(PROBLEMS).filter((type) => !["favourable_situation", "no_distinct_avalanche_problem"].includes(type));
    expect(Object.keys(PROBLEM_PATHS).sort()).toEqual(drawn.sort());
    for (const type of ["favourable_situation", "no_distinct_avalanche_problem", "inconnu", undefined]) {
      expect(renderToStaticMarkup(createElement(RiskIcon, { name: type }))).toBe("");
    }
  });

  it("donne un dessin différent à chaque cotation et à chaque signe", () => {
    const all = [PROBLEM_PATHS, RATING_PATHS, SIGN_PATHS].flatMap((set) => Object.values(set));
    expect(new Set(all).size).toBe(all.length);
    expect(Object.keys(SIGN_PATHS).sort()).toEqual([...SIGNS].sort());
    for (const scale of Object.values(GRADE_SCALES)) expect(RATING_PATHS).toHaveProperty(scale.icon);
  });

  it("reste décoratif : le texte qui l’accompagne dit la chose", () => {
    const html = renderToStaticMarkup(createElement(RiskIcon, { name: "wind_slab" }));
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('stroke="currentColor"');
  });
});

describe("degré de danger en couleur", () => {
  const draw = (level: number) => renderToStaticMarkup(createElement(DangerIcon, { level }));

  it("garde les cinq barres et le contour à l’encre", () => {
    for (const level of [1, 2, 3, 4, 5]) {
      expect(draw(level).match(/<rect/g)).toHaveLength(5);
      expect(draw(level).match(/stroke="currentColor"/g)).toHaveLength(5);
    }
  });

  it("teinte les barres pleines à partir du degré 2 ; le degré 1 reste neutre, jamais vert", () => {
    expect(draw(1)).not.toContain("risk-d");
    for (const level of [2, 3, 4, 5]) expect(draw(level).match(new RegExp(`risk-d${level}`, "g"))).toHaveLength(level);
  });
});

describe("orientations et altitudes citées", () => {
  it("relit « O », « SO » et « NO » comme des points de la rose, sans rien inventer", () => {
    expect(compassOf(["NO", "N", "O", "SO", "?"])).toEqual(["N", "SW", "W", "NW"]);
    expect(compassOf([])).toEqual([]);
  });

  it("dit de quel côté de l’altitude citée on est", () => {
    expect(elevationSide("au-dessus de 2200 m")).toBe("above");
    expect(elevationSide("au-dessus de la limite de la forêt")).toBe("above");
    expect(elevationSide("en dessous de 1800 m")).toBe("below");
    expect(elevationSide("entre 1800 et 2400 m")).toBe("between");
    expect(elevationSide("zone « x »")).toBeNull();
    expect(elevationSide(null)).toBeNull();
  });
});

describe("place d’une cotation dans son échelle", () => {
  it("compte à partir du premier degré", () => {
    expect(gradeStep("risques objectifs", "X1")).toEqual({ rank: 1, total: 5 });
    expect(gradeStep("équipement en place", "P4+")).toEqual({ rank: 8, total: 8 });
    expect(gradeStep("ski, Toponeige", "2.3")).toEqual({ rank: 6, total: 18 });
  });

  it("ne place pas une valeur ou une échelle inconnues", () => {
    expect(gradeStep("risques objectifs", "X9")).toBeNull();
    expect(gradeStep("autre", "X1")).toBeNull();
  });
});
