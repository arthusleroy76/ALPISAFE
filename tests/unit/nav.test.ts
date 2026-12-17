import { describe, expect, it } from "vitest";
import { currentNavId, infoNav, mainNav } from "@/domain/nav";
import { panelHref, parsePanelTab } from "@/domain/map/panel-tab";

describe("onglet du panneau dans l'adresse", () => {
  it("garde des adresses stables, et l'onglet Trace sans paramètre", () => {
    expect(panelHref("trace")).toBe("/fr/carte");
    expect(panelHref("sortie")).toBe("/fr/carte?onglet=sortie");
    expect(panelHref("meteo")).toBe("/fr/carte?onglet=meteo");
    expect(panelHref("explorer")).toBe("/fr/carte?onglet=explorer");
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
  it("met en avant les quatre entrées demandées", () => {
    expect(mainNav(true).map((item) => [item.label, item.href])).toEqual([
      ["Carte", "/fr/carte"],
      ["Préparer une sortie", "/fr/carte?onglet=sortie"],
      ["Météo", "/fr/carte?onglet=meteo"],
      ["Marketplace", "/fr/marketplace"],
    ]);
  });
  it("ne propose pas un onglet Météo sans météo", () => {
    expect(mainNav(false).map((item) => item.id)).toEqual(["carte", "preparer", "marketplace"]);
  });
  it("signale l'entrée courante d'après la page et l'onglet", () => {
    expect(currentNavId("/fr/carte", null)).toBe("carte");
    expect(currentNavId("/fr/carte", "couches")).toBe("carte");
    expect(currentNavId("/fr/carte", "sortie")).toBe("preparer");
    expect(currentNavId("/fr/carte", "meteo")).toBe("meteo");
    expect(currentNavId("/fr/marketplace", null)).toBe("marketplace");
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
