import { describe, expect, it } from "vitest";
import { routesDisclosure } from "@/features/itineraires/logique/disclosure";

const FORBIDDEN = /\bsûre?s?\b|praticable|recommandé|\bouverte?s?\b|feu vert/i;

describe("page Sources : ce qui part quand on cherche un itinéraire", () => {
  it("les deux sources coupées : rien n'en parle", () => {
    expect(routesDisclosure({ c2c: false, osm: false })).toBeNull();
  });

  it("les deux sources : le rectangle de la liste, le numéro de fiche, et le rectangle élargi de la fiche OSM", () => {
    const text = routesDisclosure({ c2c: true, osm: true })!;
    expect(text.sent).toContain("rectangle d’environ 10 km de côté");
    expect(text.sent).toContain("camptocamp");
    expect(text.sent).toContain("30 demandes par minute");
    expect(text.sent).toContain("élargi de 2 km de chaque côté, soit environ 14 km de côté");
    expect(text.sent).toContain("Overpass");
    // Overpass passe par le relais : l'adresse de la personne ne lui est pas donnée.
    expect(text.sent).not.toContain("directement depuis ton appareil");
    expect(text.kept).toContain("cotations");
    expect(text.kept).toContain("camptocamp");
    expect(text.description).toBe("les itinéraires en ligne");
    for (const part of Object.values(text)) expect(part).not.toMatch(FORBIDDEN);
  });

  it("camptocamp seul : ni Overpass ni rectangle élargi", () => {
    const text = routesDisclosure({ c2c: true, osm: false })!;
    expect(text.sent).toContain("rectangle d’environ 10 km de côté");
    expect(text.sent).not.toMatch(/Overpass|OpenStreetMap|14 km|élargi/);
    expect(text.kept).toContain("camptocamp");
  });

  it("OpenStreetMap seul : ni relais ni camptocamp, ni cotations", () => {
    const text = routesDisclosure({ c2c: false, osm: true })!;
    expect(text.sent).toContain("rectangle d’environ 10 km de côté");
    expect(text.sent).toContain("environ 14 km de côté");
    expect(text.sent).not.toMatch(/camptocamp|30 demandes/);
    expect(text.kept).not.toMatch(/camptocamp|cotations/);
    expect(text.guarantee).toContain("tracé de contributeurs");
  });

  it("La Suisse à pied : le rectangle part de l'appareil, et les fermetures sont dites", () => {
    const text = routesDisclosure({ c2c: true, osm: true, ch: true })!;
    expect(text.sent).toContain("geo.admin.ch");
    expect(text.sent).toContain("via ferrata");
    expect(text.sent).toContain("fermetures");
    for (const part of Object.values(text)) expect(part).not.toMatch(FORBIDDEN);
    expect(routesDisclosure({ c2c: true, osm: true })!.sent).not.toContain("geo.admin.ch");
  });
});

describe("page Sources : sentiers officiels", () => {
  it("dit ce qui part chez DataSud et le Département, par le serveur, et que le GR 11 ne demande rien", () => {
    const said = routesDisclosure({ c2c: false, osm: false, official: { paca: true, hg: true, nav: true } })!;
    expect(said.sent).toContain("DataSud");
    expect(said.sent).toContain("par le serveur d’AlpiSafe");
    expect(said.sent).toContain("GR 11");
    expect(said.guarantee).toContain("balisage");
  });
});
