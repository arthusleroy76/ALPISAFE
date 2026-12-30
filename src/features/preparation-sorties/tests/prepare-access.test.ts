import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { concernsSwitzerland } from "@/features/preparation-sorties/logique/parcours/swiss-access";
import RoutesSection from "@/features/routes-et-cols/composants/RoutesSection";
import type { RoadsNearby } from "@/features/routes-et-cols/composants/useRoads";
import type { RoadEvent } from "@/features/routes-et-cols/logique/events";
import { organisationTexts } from "@/shared/i18n/fr-organisation";
import { frRoutes } from "@/shared/i18n/fr-routes";
import { frTraces } from "@/shared/i18n/fr-traces";
import { frZones } from "@/shared/i18n/fr-zones";

const NOW = Date.parse("2026-12-28T03:00:00+01:00");
const point = { lat: 45.05, lng: 6.4 };
const event: RoadEvent = {
  id: "a", source: "bison", natures: ["closed"], road: "D000", place: null, text: ["Annonce fictive."], lang: "fr",
  start: NOW - 86_400_000, end: null, endAt: null, periods: null, published: NOW, emitter: "Direction fictive", points: [point],
};
const roads = {
  bison: { status: "ok" as const, publishedAt: NOW, events: [event] }, bolzano: null,
  ign: { status: "ok" as const, truncated: false, list: [{ road: "D1", periods: [{ cycle: "Hiver" }], distanceM: 1000, modified: null }] },
  navarre: null, osm: { status: "ok" as const, dataDate: "2026-12-01T00:00:00Z", list: [] },
};
const render = (origin: "start" | "place" | undefined, search: RoadsNearby["search"] = { step: "found", from: point, askedAt: NOW, roads }) =>
  renderToStaticMarkup(createElement(RoutesSection, { point, origin, roads: { find: async () => {}, search } }));

describe("RoutesSection selon l'origine", () => {
  it("garde ses textes du départ par défaut", () => {
    const html = render(undefined);
    expect(html).toContain("à moins de 30 km du départ");
    expect(html).toContain("du départ à vol d’oiseau");
    expect(html).not.toContain("du lieu");
  });

  it("parle du lieu quand la recherche part du lieu", () => {
    const html = render("place");
    expect(html).toContain("Événements publiés à moins de 30 km du lieu, à vol d’oiseau (rayon choisi par AlpiSafe), pas le long de ta route : ton accès peut fermer plus loin.");
    expect(html).toMatch(/à 0\sm du lieu à vol d’oiseau/);
    expect(html).toMatch(/à 1,0\skm du lieu à vol d’oiseau/);
    expect(html).toContain("autour du lieu, arrondi à environ 1 km");
    expect(html).toContain("trouvée dans OpenStreetMap à moins de 30 km du lieu.");
    expect(html).not.toMatch(/du départ(?!ement)|de ton départ/);
  });
});

describe("concernsSwitzerland", () => {
  const swiss = { lat: 46.02, lng: 7.75 };
  const french = { lat: 45.38, lng: 6.83 };
  const track = (at: { lat: number; lng: number }) => [{ points: [{ lat: at.lat, lon: at.lng }, { lat: at.lat + 0.01, lon: at.lng }] }];

  it("suit la trace quand elle est lisible, même si le lieu est ailleurs", () => {
    expect(concernsSwitzerland(french, track(swiss))).toBe(true);
    expect(concernsSwitzerland(swiss, track(french))).toBe(false);
  });

  it("suit le lieu sans trace lisible", () => {
    expect(concernsSwitzerland(swiss, null)).toBe(true);
    expect(concernsSwitzerland(french, null)).toBe(false);
  });
});

it("les titres des replis reprennent ceux des blocs", () => {
  expect(organisationTexts.routes).toBe(frRoutes.title);
  expect(organisationTexts.closures).toBe(frTraces.closuresTitle);
  expect(organisationTexts.zones).toBe("Zones protégées");
  expect(frZones.prep.none).toBe("Les zones protégées se cherchent le long d’une trace. Sans trace, rien n’est cherché : ça ne veut pas dire qu’il n’y a ni zone ni règle.");
});
