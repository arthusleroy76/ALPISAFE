import { describe, expect, it } from "vitest";
import { parseCaaml, parseContours } from "@/features/meteo-avalanches/avalanches/logique/caaml";
import eaws from "@/features/meteo-avalanches/avalanches/donnees/eaws-regions-italie-aran.json";
import italie from "./fixtures/aineva-fictif.json";

/**
 * Données fictives — ne pas utiliser pour une sortie. La fixture reprend la forme du CAAML v6 lu le 27/12/2026
 * chez AINEVA (mêmes champs), avec des textes et des dates inventés.
 */
const contours = parseContours(eaws);

describe("bulletins CAAML d'AINEVA et du Val d'Aran", () => {
  it("relit le degré par altitude, le problème, les textes et l'administration productrice", () => {
    const [bulletin] = parseCaaml(italie, contours)!;
    expect(bulletin).toMatchObject({
      publishedAt: Date.parse("2030-01-10T16:00:00Z"),
      validFrom: Date.parse("2030-01-10T23:00:00Z"),
      regions: ["Zone fictive du Piémont"],
      attribution: [{ name: "ARPA Piemonte", url: "https://bollettini.aineva.it" }],
      ratings: [
        { level: 2, elevation: "en dessous de 2000 m" },
        { level: 3, elevation: "au-dessus de 2000 m" },
      ],
      problems: [{ label: "Neige soufflée", elevation: "au-dessus de la limite de la forêt", aspects: ["N", "NE"] }],
      sections: [{ heading: "Activité avalancheuse" }, { heading: "Manteau neigeux" }, { heading: "Tendance" }],
    });
    expect(JSON.stringify(bulletin)).not.toContain("conseil fictif");
  });

  it.each([
    ["IT-23-AO-20", "Regione Autonoma Valle d’Aosta"], ["IT-25-SO-01", "ARPA Lombardia"], ["IT-34-BL-01", "ARPA Veneto"],
    ["IT-36-UD-01", "Protezione Civile FVG"], ["IT-57-MC-01", "Protezione Civile Marche"],
  ])("%s : %s, zone trouvée dans les contours", (regionID, producer) => {
    const [bulletin] = parseCaaml({ bulletins: [{ ...italie.bulletins[0], regions: [{ regionID, name: "Zone" }] }] }, contours)!;
    expect(bulletin.attribution?.[0].name).toBe(producer);
    expect(bulletin.rings.length).toBeGreaterThan(0);
  });

  it("Val d’Aran : service Lauegi", () => {
    const [bulletin] = parseCaaml({ bulletins: [{ ...italie.bulletins[0], regions: [{ regionID: "ES-CT-L-01", name: "Nord d’Aran" }] }] }, contours)!;
    expect(bulletin.attribution).toEqual([{ name: "Lauegi, Conselh Generau d’Aran", url: "https://lauegi.report" }]);
  });

  it("un message d'erreur du producteur n'est jamais affiché : la phrase le dit, le reste du bulletin reste", () => {
    const bulletin = parseCaaml(italie, contours)![1];
    const missing = "Texte non disponible en français : lis le bulletin officiel.";
    expect(JSON.stringify(bulletin)).not.toMatch(/Error|joker|⚠/);
    expect(bulletin.sections).toMatchObject([{ text: missing }, { text: missing }, { text: "Tendance fictive." }]);
    expect(bulletin.problems[0].text).toBe(missing);
    expect(bulletin.summary).toBe("Point fictif.");
    expect(bulletin.ratings).toHaveLength(2);
  });
});
