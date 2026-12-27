import { describe, expect, it } from "vitest";
import { COMPARE_VALUES, FINE_MODELS, parseComparison, type CompareValueId } from "@/features/meteo-avalanches/meteo/logique/compare";
import { spreadNotes } from "@/features/meteo-avalanches/meteo/logique/spread-text";

const ids = FINE_MODELS.map((model) => model.id);
/** Minuit à Paris, le 27 décembre 2026. */
const MIDNIGHT = Date.UTC(2026, 11, 26, 23, 0) / 1000;
const hours = (from: number, count: number) => Array.from({ length: count }, (_, i) => MIDNIGHT + (from + i) * 3600);

/** Données fictives — ne pas utiliser pour une sortie. `at(model, hour)` : la valeur d'un modèle à une heure locale. */
function comparison(value: CompareValueId, at: (model: number, hour: number) => number | null) {
  const unit = { temperature_2m: "°C", wind_gusts_10m: "km/h", precipitation: "mm", snowfall: "cm" }[value];
  return parseComparison(
    {
      timezone: "Europe/Paris",
      hourly_units: Object.fromEntries(ids.map((id) => [`${value}_${id}`, unit])),
      hourly: { time: hours(0, 24), ...Object.fromEntries(ids.map((id, model) => [`${value}_${id}`, hours(0, 24).map((_, hour) => at(model, hour))])) },
    },
    FINE_MODELS,
  )!;
}

const notes = (value: CompareValueId, data: ReturnType<typeof comparison>, shown = hours(0, 24)) =>
  spreadNotes(data, ids, value, COMPARE_VALUES.find((v) => v.id === value)!.label, shown, "Europe/Paris").join(" ");

describe("le jour en cours, qui ne garde que les heures à venir", () => {
  /** 2 mm par heure de 0 h à 13 h, puis rien : la journée porte 28 mm. */
  const rain = comparison("precipitation", (_, hour) => (hour < 14 ? 2 : 0));

  it("à 14 h, parle des heures restantes et n'ajoute rien des heures passées", () => {
    const text = notes("precipitation", rain, hours(14, 10));
    expect(text).toBe("Précipitations, cumul des 10 h restantes : de 0 mm à 0 mm selon les 5 modèles.");
  });

  it("à 23 h, parle de la seule heure restante", () => {
    expect(notes("precipitation", rain, hours(23, 1))).toBe("Précipitations, cumul de l’heure restante : de 0 mm à 0 mm selon les 5 modèles.");
    expect(notes("wind_gusts_10m", comparison("wind_gusts_10m", (model) => 30 + model), hours(23, 1)))
      .toContain("Rafales, à 23 h, écart le plus grand de l’heure restante : écart faible");
  });

  it("dit la même chose pour la neige fraîche et pour les rafales", () => {
    const snow = comparison("snowfall", () => 1);
    expect(notes("snowfall", snow, hours(14, 10))).toBe("Neige fraîche, cumul des 10 h restantes : de 10,0 cm à 10,0 cm selon les 5 modèles.");
    const text = notes("wind_gusts_10m", comparison("wind_gusts_10m", (model) => 30 + model), hours(14, 10));
    expect(text).toContain("écart le plus grand des 10 h restantes");
    expect(text).not.toContain("du jour");
  });

  it("garde les heures restantes dans un cumul sur heures communes", () => {
    const partial = comparison("precipitation", (model, hour) => (model === 0 || hour < 20 ? 1 : null));
    expect(notes("precipitation", partial, hours(14, 10))).toBe("Précipitations, cumul sur 6 h sur les 10 h restantes, heures communes à 5 modèles : de 6,0 mm à 6,0 mm.");
  });

  it("une journée coupée avant 23 h ne s'appelle pas non plus « du jour »", () => {
    expect(notes("precipitation", comparison("precipitation", () => 1), hours(0, 9))).toBe("Précipitations, cumul des 9 h affichées : de 9,0 mm à 9,0 mm selon les 5 modèles.");
  });

  it("garde « du jour » sur une journée de 0 h à 23 h", () => {
    expect(notes("precipitation", rain)).toBe("Précipitations, cumul du jour : de 28,0 mm à 28,0 mm selon les 5 modèles qui couvrent les 24 h.");
  });
});

describe("une journée couverte en partie", () => {
  const partial = (compared: number, gap: number) => comparison("wind_gusts_10m", (model, hour) => (model === 0 ? 30 : model === 1 && hour < compared ? 30 + gap : null));

  it("ne dit jamais « écart faible » ni « du jour », de 1 à 23 h comparées", () => {
    for (let compared = 1; compared <= 23; compared += 1) {
      expect(notes("wind_gusts_10m", partial(compared, 5)), `${compared} h`).toBe(`Comparaison possible sur ${compared} h sur 24 seulement.`);
      expect(notes("wind_gusts_10m", partial(compared, 0)), `${compared} h`).toBe(`Comparaison possible sur ${compared} h sur 24 seulement.`);
    }
  });

  it("dit encore la divergence, avec son compte, sans « du jour »", () => {
    expect(notes("wind_gusts_10m", partial(2, 40))).toBe(
      "Comparaison possible sur 2 h sur 24 seulement. Rafales, à 00 h : les modèles divergent (de 30 km/h à 70 km/h), avec 2 modèles sur 5 qui ont une valeur à cette heure.",
    );
  });
});

describe("des modèles qui donnent la même valeur", () => {
  it("le dit sans citer d'heure", () => {
    expect(notes("temperature_2m", comparison("temperature_2m", () => -4))).toBe(
      "Température : les 5 modèles donnent la même valeur sur les heures comparées (−4 °C) ; ils peuvent se tromper ensemble.",
    );
  });

  it("donne l'étendue quand la valeur commune change d'une heure à l'autre", () => {
    expect(notes("temperature_2m", comparison("temperature_2m", (model, hour) => (model < 2 ? hour - 10 : null)))).toBe(
      "Température : les 2 modèles sur 5 donnent la même valeur sur les heures comparées (de −10 °C à 13 °C selon l’heure) ; ils peuvent se tromper ensemble.",
    );
  });
});

describe("tous les modèles ont une valeur à l'heure citée", () => {
  it("donne leur nombre sans répéter « 5 modèles sur 5 »", () => {
    const apart = notes("wind_gusts_10m", comparison("wind_gusts_10m", (model) => 30 + 12 * model));
    expect(apart).toContain("les 5 modèles divergent (de 30 km/h à 78 km/h)");
    expect(apart).not.toContain("sur 5");
    const near = notes("wind_gusts_10m", comparison("wind_gusts_10m", (model) => 30 + model));
    expect(near).toContain("écart faible entre les 5 modèles (de 30 km/h à 34 km/h) ; ils peuvent se tromper ensemble");
  });
});
