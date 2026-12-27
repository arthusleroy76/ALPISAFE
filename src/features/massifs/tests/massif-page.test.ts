import { describe, expect, it } from "vitest";
import { OFFICIAL_BRA } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { OFFICIAL_BULLETIN } from "@/features/meteo-avalanches/avalanches/logique/slf";
import { EAWS_MEMBERS, massifBySlug, massifCoverage, massifMapHref } from "@/features/massifs/page";

const all = { ign: true, slopes: true, braAvailable: true, slfAvailable: true, italyAvailable: true };
const massif = (slug: string) => massifBySlug(slug)!;

describe("page d'un massif : ce qu'AlpiSafe montre là, sans rien inventer", () => {
  it("retrouve un massif par son adresse, et rien pour une adresse inconnue", () => {
    expect(massifBySlug("ecrins")?.name).toBe("Écrins");
    expect(massifBySlug("inconnu")).toBeNull();
    expect(massifMapHref(massif("ecrins"))).toBe("/fr/carte?massif=ecrins");
  });

  it("en France : Plan IGN, pentes et bulletin de Météo-France lu dans AlpiSafe", () => {
    const coverage = massifCoverage(massif("ecrins"), all);
    expect(coverage.ign).toBe(true);
    expect(coverage.slopes).toBe(true);
    expect(coverage.bulletins).toEqual([{ countries: ["France"], service: "Météo-France", href: OFFICIAL_BRA, inApp: true }]);
  });

  it("à cheval sur trois pays : un bulletin par service, la liste officielle de l'EAWS pour les autres", () => {
    const coverage = massifCoverage(massif("mont-blanc"), all);
    expect(coverage.bulletins).toEqual([
      { countries: ["France"], service: "Météo-France", href: OFFICIAL_BRA, inApp: true },
      { countries: ["Italie"], service: null, href: EAWS_MEMBERS, inApp: true },
      { countries: ["Suisse"], service: "SLF", href: OFFICIAL_BULLETIN, inApp: true },
    ]);
  });

  it("hors de France : ni IGN ni pentes ; hors France et Suisse, aucun bulletin dans AlpiSafe", () => {
    const coverage = massifCoverage(massif("hohe-tauern"), all);
    expect(coverage.ign).toBe(false);
    expect(coverage.slopes).toBe(false);
    expect(coverage.bulletins).toEqual([{ countries: ["Autriche"], service: null, href: EAWS_MEMBERS, inApp: false }]);
    expect(massifCoverage(massif("alpes-juliennes"), all).bulletins).toEqual([
      { countries: ["Slovénie"], service: null, href: EAWS_MEMBERS, inApp: false },
      { countries: ["Italie"], service: null, href: EAWS_MEMBERS, inApp: true },
    ]);
  });

  it("un service coupé n'est pas annoncé dans AlpiSafe, le lien officiel reste", () => {
    const coverage = massifCoverage(massif("mont-blanc"), { ign: false, slopes: false, braAvailable: false, slfAvailable: false, italyAvailable: false });
    expect(coverage.ign).toBe(false);
    expect(coverage.slopes).toBe(false);
    expect(coverage.bulletins.filter((b) => b.inApp)).toEqual([]);
    expect(coverage.bulletins.map((b) => b.href)).toEqual([OFFICIAL_BRA, EAWS_MEMBERS, OFFICIAL_BULLETIN]);
    expect(massifCoverage(massif("ortles"), { ...all, italyAvailable: false }).bulletins[0].inApp).toBe(false);
  });
});
