import { describe, expect, it } from "vitest";
import { currentNavId, infoNav, mainNav } from "@/ui/layout/nav";
import { panelHref, parsePanelSection, parsePanelTab } from "@/features/carte/logique/panel-tab";

describe("onglet du panneau dans l'adresse", () => {
  it("garde des adresses stables, et l'onglet Trace sans paramètre", () => {
    expect(panelHref("trace")).toBe("/fr/carte/outils");
    expect(panelHref("sortie")).toBe("/fr/carte/outils?onglet=sortie");
    expect(panelHref("meteo")).toBe("/fr/carte/outils?onglet=meteo");
    expect(panelHref("explorer")).toBe("/fr/carte/outils?onglet=explorer");
  });
  it("relit chaque onglet et retombe sur Trace pour le reste", () => {
    for (const tab of ["sortie", "explorer", "meteo"] as const) expect(parsePanelTab(tab, true)).toBe(tab);
    for (const value of [null, "", "METEO", "inconnu"]) expect(parsePanelTab(value, true)).toBe("trace");
  });
  it("garde les anciennes adresses : « couches » et « lieux » ouvrent Explorer", () => {
    expect(parsePanelTab("couches", true)).toBe("explorer");
    expect(parsePanelTab("lieux", true)).toBe("explorer");
  });
  it("n'ouvre pas la météo quand elle n'est pas branchée", () => {
    expect(parsePanelTab("meteo", false)).toBe("trace");
  });
});

describe("onglets du haut", () => {
  it("met en avant les cinq entrées, Refuges entre Météo et Marketplace", () => {
    expect(mainNav(true, true).map((item) => [item.label, item.href])).toEqual([
      ["Carte", "/fr/carte"],
      ["Préparer une sortie", "/fr/preparer"],
      ["Météo", "/fr/meteo"],
      ["Refuges & Abris", "/fr/refuges"],
      ["Marketplace", "/fr/marketplace"],
    ]);
    expect(mainNav(true, true)[3].short).toBe("Refuges");
  });
  it("ne propose ni Météo ni Refuges quand ils sont coupés", () => {
    expect(mainNav(false, false).map((item) => item.id)).toEqual(["carte", "preparer", "marketplace"]);
  });
  it("signale l'entrée courante d'après la page et l'onglet", () => {
    expect(currentNavId("/fr/carte", null)).toBe("carte");
    expect(currentNavId("/fr/sorties", null)).toBe("preparer");
    expect(currentNavId("/fr/carte", "couches")).toBe("carte");
    expect(currentNavId("/fr/carte", "sortie")).toBe("carte");
    expect(currentNavId("/fr/carte/outils", "sortie")).toBe("preparer");
    expect(currentNavId("/fr/carte/outils", "couches")).toBe("carte");
    expect(currentNavId("/fr/carte/outils", null)).toBe("carte");
    expect(currentNavId("/fr/carte", "meteo")).toBe("carte");
    for (const path of ["/fr/meteo", "/fr/meteo/avalanche", "/fr/meteo/retours", "/fr/meteo/webcams", "/fr/meteo/cartes"]) expect(currentNavId(path, null)).toBe("meteo");
    expect(currentNavId("/fr/meteorites", null)).toBeNull();
    expect(currentNavId("/fr/preparer", null)).toBe("preparer");
    expect(currentNavId("/fr/preparer/meteo", null)).toBe("preparer");
    expect(currentNavId("/fr/marketplace", null)).toBe("marketplace");
    expect(currentNavId("/fr/refuges", null)).toBe("refuges");
    expect(currentNavId("/fr/sources", "meteo")).toBe("sources");
    expect(currentNavId("/fr", null)).toBeNull();
  });
});

describe("navigation « Informations »", () => {
  it("ne propose « Compte » que si les comptes sont allumés", () => {
    expect(infoNav(false).map((item) => item.label)).toEqual(["Sources", "Sécurité"]);
    expect(infoNav(true).map((item) => item.label)).toEqual(["Sources", "Sécurité", "Compte"]);
  });
});

describe("section demandée par l'adresse de l'explorateur", () => {
  it("ouvre la section nommée, dans la bonne vue", () => {
    expect(parsePanelSection("explorer", "refuges")).toEqual({ view: "chercher", section: "refuges" });
    expect(parsePanelSection("couches", "glaciers")).toEqual({ view: "couches", section: "glaciers" });
    expect(parsePanelSection("explorer", "glaciers")).toEqual({ view: "couches", section: "glaciers" });
  });
  it("sans section, les anciennes adresses choisissent la vue ; l'onglet seul ne change rien", () => {
    expect(parsePanelSection("couches", null)).toEqual({ view: "couches", section: null });
    expect(parsePanelSection("lieux", null)).toEqual({ view: "chercher", section: null });
    expect(parsePanelSection("explorer", null)).toBeNull();
    expect(parsePanelSection("trace", "refuges")).toBeNull();
    expect(parsePanelSection("explorer", "inconnue")).toBeNull();
  });
});
