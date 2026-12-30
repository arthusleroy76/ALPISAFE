import { describe, expect, it } from "vitest";
import { breadcrumbJsonLd, jsonLdScript, pageMetadata, robotsFor, sitemapFor } from "@/shared/seo/site";

const site = { url: "https://exemple.test", indexable: true };

describe("pageMetadata", () => {
  it("donne une URL canonique absolue et une carte sociale", () => {
    const meta = pageMetadata({ path: "/fr/carte", title: "Carte", description: "Une carte." }, site);
    expect(meta.alternates?.canonical).toBe("https://exemple.test/fr/carte");
    expect(meta.openGraph).toMatchObject({ url: "https://exemple.test/fr/carte", locale: "fr_FR", images: [{ url: "https://exemple.test/fr/opengraph-image", width: 1200, height: 630 }] });
    expect(meta.robots).toEqual({ index: true, follow: true });
  });
  it("interdit l'indexation tant qu'elle n'est pas autorisée", () => {
    expect(pageMetadata({ path: "/fr", title: "A", description: "B" }, { ...site, indexable: false }).robots).toEqual({ index: false, follow: false });
  });
});

describe("sitemap et robots", () => {
  it("ne liste que les pages publiques et utiles", () => {
    expect(sitemapFor(site).map((e) => e.url)).toEqual([
      "https://exemple.test/fr", "https://exemple.test/fr/carte", "https://exemple.test/fr/preparer", "https://exemple.test/fr/meteo", "https://exemple.test/fr/meteo/avalanche", "https://exemple.test/fr/meteo/retours", "https://exemple.test/fr/meteo/cartes", "https://exemple.test/fr/refuges", "https://exemple.test/fr/sources", "https://exemple.test/fr/securite", "https://exemple.test/fr/comment-c-est-fait", "https://exemple.test/fr/climat/glaciers-suisses",
      "https://exemple.test/fr/outils", "https://exemple.test/fr/outils/gpx", "https://exemple.test/fr/outils/meteo-montagne", "https://exemple.test/fr/outils/refuges",
      "https://exemple.test/fr/outils/sac-et-checklist", "https://exemple.test/fr/outils/debits-et-glace", "https://exemple.test/fr/outils/sites-de-montagne",
    ]);
  });
  it("exclut la page météo quand la météo est éteinte", () => {
    const paths = sitemapFor(site, false).map((e) => e.url);
    expect(paths).not.toContain("https://exemple.test/fr/outils/meteo-montagne");
    expect(paths.filter((url) => url.includes("/fr/meteo"))).toEqual([]);
  });
  it("liste la page des webcams seulement si la météo et les webcams sont allumées", () => {
    const paths = (weather: boolean, webcams: boolean) => sitemapFor(site, weather, true, true, true, [], webcams).map((e) => e.url);
    expect(paths(true, true)).toContain("https://exemple.test/fr/meteo/webcams");
    expect(paths(true, false)).not.toContain("https://exemple.test/fr/meteo/webcams");
    expect(paths(false, true)).not.toContain("https://exemple.test/fr/meteo/webcams");
  });
  it("liste la page des cartes météo seulement si la météo et une couche au moins sont allumées", () => {
    const paths = (weather: boolean, maps: boolean) => sitemapFor(site, weather, true, true, true, [], false, maps).map((e) => e.url);
    expect(paths(true, true)).toContain("https://exemple.test/fr/meteo/cartes");
    expect(paths(true, false)).not.toContain("https://exemple.test/fr/meteo/cartes");
    expect(paths(false, true)).not.toContain("https://exemple.test/fr/meteo/cartes");
  });
  it("exclut la page débits et gel quand ni Hub'Eau ni la météo ne sont branchés", () => {
    expect(sitemapFor(site, true, true, false).map((e) => e.url)).not.toContain("https://exemple.test/fr/outils/debits-et-glace");
  });
  it("exclut la page refuges quand les refuges sont éteints", () => {
    expect(sitemapFor(site, true, false).map((e) => e.url)).not.toContain("https://exemple.test/fr/outils/refuges");
  });
  it("exclut Refuges & Abris quand le catalogue est éteint", () => {
    expect(sitemapFor(site, true, true, true, false).map((e) => e.url)).not.toContain("https://exemple.test/fr/refuges");
  });
  it("reste vide et ferme l'exploration hors production", () => {
    const closed = { ...site, indexable: false };
    expect(sitemapFor(closed)).toEqual([]);
    expect(robotsFor(closed)).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    expect(robotsFor(site)).toEqual({ rules: { userAgent: "*", allow: "/", disallow: ["/fr/design", "/fr/compte", "/fr/suivi", "/fr/hors-ligne", "/fr/programme", "/fr/sorties"] }, sitemap: "https://exemple.test/sitemap.xml" });
  });
});

describe("données structurées", () => {
  it("numérote le fil d'Ariane", () => {
    const data = breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Carte", path: "/fr/carte" }], site);
    expect(data.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Accueil", item: "https://exemple.test/fr" },
      { "@type": "ListItem", position: 2, name: "Carte", item: "https://exemple.test/fr/carte" },
    ]);
  });
  it("neutralise une fermeture de balise dans le JSON-LD", () => {
    expect(jsonLdScript({ name: "</script><b>" })).not.toContain("<");
  });
});
