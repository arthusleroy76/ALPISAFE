import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StructureSheet } from "@/features/refuges/composants/catalogue/StructureSheet";
import { claim, structure, TODAY } from "./fixtures-catalogue";

const render = (...claims: ReturnType<typeof claim>[]) =>
  renderToStaticMarkup(createElement(StructureSheet, { structure: structure({ claims }), today: TODAY, heading: null }));
const imported = { level: "importe", confirmedOn: null, sourceDate: "2026-03-01" } as const;

describe("fiche affichée", () => {
  it("une valeur importée dit sa source et sa date, et le bloc dit qu'AlpiSafe n'a rien vérifié", () => {
    const html = render(claim({ field: "capacite", value: "8", ...imported }));
    expect(html).toContain("8 places<small>OpenStreetMap, fiche modifiée le 1er mars 2026</small>");
    expect(html).toContain("Valeurs reprises de la source, non vérifiées par AlpiSafe.");
  });

  it("dernière confirmation : nomme ce qui a été vérifié", () => {
    const html = render(claim({ field: "douche", value: "oui", confirmedOn: "2026-05-01" }));
    expect(html).toContain("Douche : vérifié le 1er mai 2026, selon la source.");
  });

  it.each(["2026-03-01", "2020-03-01"])("site de la source (%s) : un lien, jamais l'adresse brute", (sourceDate) => {
    const html = render(claim({ field: "site", value: "https://exemple.test/refuge", ...imported, sourceDate }));
    expect(html).toContain('<a href="https://exemple.test/refuge" target="_blank" rel="noopener noreferrer">exemple.test</a>');
  });

  it("une adresse qui n'est pas en https reste du texte", () => {
    for (const sourceDate of ["2026-03-01", "2020-03-01"]) {
      expect(render(claim({ field: "site", value: "http://exemple.test", ...imported, sourceDate }))).not.toContain("href");
    }
  });
});
