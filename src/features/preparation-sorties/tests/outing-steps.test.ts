import { describe, expect, it } from "vitest";
import { DEFAULT_TIMING } from "@/features/preparation-sorties/logique/sortie/schedule";
import { EMPTY_DETAILS } from "@/features/preparation-sorties/logique/sortie/details";
import { EMPTY_RATING } from "@/features/preparation-sorties/logique/sortie/rating";
import { EMPTY_PLAN_B } from "@/features/preparation-sorties/logique/sortie/turnaround";
import { nextStep, parseStep, previousStep, stepGaps, STEPS, type StepInput } from "@/features/preparation-sorties/logique/sortie/steps";

const empty: StepInput = { details: EMPTY_DETAILS, rating: EMPTY_RATING, timing: DEFAULT_TIMING, checkpoints: [], planB: EMPTY_PLAN_B, checklist: [], pack: [] };

describe("étapes", () => {
  it("vont de l'objectif à la fiche", () => {
    expect(STEPS.map((step) => step.id)).toEqual(["objectif", "conditions", "itineraire", "equipe", "fiche"]);
  });

  it("relisent l'adresse : une valeur inconnue ouvre l'objectif", () => {
    expect(parseStep("equipe")).toBe("equipe");
    for (const raw of [null, "", "x", "Equipe"]) expect(parseStep(raw), String(raw)).toBe("objectif");
  });

  it("avancent et reculent sans sortir de la liste", () => {
    expect(nextStep("objectif")).toBe("conditions");
    expect(nextStep("fiche")).toBeNull();
    expect(previousStep("conditions")).toBe("objectif");
    expect(previousStep("objectif")).toBeNull();
  });
});

describe("ce qu'il reste à renseigner", () => {
  it("liste tout sur une sortie vide, étape par étape", () => {
    expect(stepGaps(empty)).toEqual({
      objectif: ["Activité non précisée", "Date de départ non précisée", "Cotation non renseignée"],
      conditions: [],
      itineraire: ["Heure de départ non précisée", "Aucun point de passage ajouté", "Aucun point de demi-tour choisi"],
      equipe: ["Aucun participant noté", "Checklist vide", "Sac sans objet"],
      fiche: [],
    });
  });

  it("n'écrit que ce qui manque", () => {
    const filled: StepInput = {
      details: { area: "", date: "2030-07-06", days: "2", participants: ["Sam", "Alix"], checks: { Sam: { dva: "declare", pelle: "non-fait", sonde: "declare" } } },
      rating: { activity: "ski", scale: "cas-ski", grade: "PD", source: "Topo fictif", year: "2024" },
      timing: { ...DEFAULT_TIMING, start: "07:00" },
      checkpoints: [{ id: "a", index: 2, name: "Col", origin: "ajout" }],
      planB: { checkpoint: "a", limit: "", note: "" },
      checklist: [{ label: "Eau", done: false }],
      pack: [{ name: "Corde", weight: null, count: 1 }],
    };
    expect(stepGaps(filled)).toEqual({
      objectif: [], conditions: [], itineraire: [], fiche: [],
      equipe: ["DVA non renseigné pour 1 personne", "Pelle non renseignée pour 1 personne", "Sonde non renseignée pour 1 personne"],
    });
    expect(stepGaps({ ...filled, details: { ...filled.details, days: "deux" } }).objectif).toEqual(["Nombre de jours à vérifier"]);
    expect(stepGaps({ ...filled, details: { ...filled.details, checks: {} } }).equipe).toEqual([
      "DVA non renseigné pour 2 personnes", "Pelle non renseignée pour 2 personnes", "Sonde non renseignée pour 2 personnes",
    ]);
  });

  it("ne dit jamais « prêt », « sûr » ni « complet »", () => {
    const text = JSON.stringify([stepGaps(empty), STEPS]);
    expect(text).not.toMatch(/prêt|sûr|complet|\bOK\b|tout est bon/i);
  });
});
