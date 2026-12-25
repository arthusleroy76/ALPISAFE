import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MapNotices } from "@/features/carte/composants/MapNotices";

const html = (notices: { id: string; text: string }[]) => renderToStaticMarkup(createElement(MapNotices, { notices, onDetail: () => {} }));

describe("bandeau d'alertes de la carte", () => {
  it("n'affiche rien sans alerte", () => {
    expect(html([])).toBe("");
  });
  it("dit la première alerte en texte et le chemin vers le détail", () => {
    const out = html([{ id: "a", text: "Vent fort annoncé" }]);
    expect(out).toContain("Vent fort annoncé");
    expect(out).toContain("Voir le détail");
    expect(out).not.toContain("autre");
  });
  it("compte les autres alertes", () => {
    expect(html([{ id: "a", text: "A" }, { id: "b", text: "B" }])).toContain("et 1 autre");
    expect(html([{ id: "a", text: "A" }, { id: "b", text: "B" }, { id: "c", text: "C" }])).toContain("et 2 autres");
  });
});
