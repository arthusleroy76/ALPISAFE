import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NightInfo } from "@/features/refuges/composants/catalogue/NightHut";
import { claim, structure, TODAY } from "./fixtures-catalogue";

const render = (...claims: ReturnType<typeof claim>[]) =>
  renderToStaticMarkup(createElement(NightInfo, { structure: structure({ claims }), today: TODAY }));
const imported = { level: "importe", confirmedOn: null, sourceDate: "2026-03-01" } as const;
const old = { level: "importe", confirmedOn: null } as const;

describe("nuit en refuge : fiche du refuge choisi", () => {
  it.each([
    ["ouverture", "ouvert", "ferme"],
    ["acces", "praticable", "interdit"],
    ["reservation", "obligatoire", "non"],
  ] as const)("écrit la fiabilité de l'état %s", (field, value, against) => {
    const html = render(claim({ field, value }), claim({ field, value: against, level: "signale", sourceDate: "2026-12-23", confirmedOn: null }));
    expect(html).toContain("Signalement en cours");
  });

  it("dit « Fermé à clé » avec sa limite", () => {
    const html = render(claim({ field: "fermeACle", value: "oui", ...imported }));
    expect(html).toContain("<dt>Fermé à clé</dt>");
    expect(html).toContain("La source ne dit pas comment obtenir la clé.");
  });

  it("écrit la période habituelle avec sa limite", () => {
    const html = render(claim({ field: "periodeHabituelle", value: "Jun-Sep", ...imported }));
    expect(html).toContain("La source ne dit pas si cela concerne les nuits");
  });

  it("ne tait ni une période contradictoire ni une période ancienne", () => {
    const two = render(claim({ field: "periodeHabituelle", value: "Jun-Sep", ...imported }), claim({ field: "periodeHabituelle", value: "Jul-Aug", ...imported, source: "refuges.info" }));
    expect(two).toContain("<dt>Période habituelle indiquée</dt>");
    expect(two).toContain("Les sources se contredisent");
    const stale = render(claim({ field: "periodeHabituelle", value: "Jun-Sep", ...old, sourceDate: "2019-01-01" }));
    expect(stale).toContain("<dt>Période habituelle indiquée</dt>");
    expect(stale).toContain("Dernière information");
  });

  it("liste toutes les dernières informations quand elles diffèrent", () => {
    const html = render(
      claim({ field: "ouverture", value: "ouvert", ...old, sourceDate: "2020-02-01" }),
      claim({ field: "ouverture", value: "ferme", ...old, sourceDate: "2019-02-01", source: "refuges.info" }),
    );
    expect(html).toContain("différentes selon les saisies");
    expect(html).toContain("1er février 2020");
    expect(html).toContain("1er février 2019");
  });
});
