/** Données fictives — ne pas utiliser pour une sortie. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IncidentList } from "@/features/meteo-avalanches/avalanches/composants/IncidentList";
import { boxIncidentRegions, incidentRegionAt, incidentsNear, incidentsSince, parseIncidents, regionsInView, seasonYear } from "@/features/meteo-avalanches/avalanches/logique/incidents";
import eaws from "@/features/meteo-avalanches/avalanches/donnees/eaws-regions.json";
import { parseContours } from "@/features/meteo-avalanches/avalanches/logique/caaml";
import { observedTexts as t } from "@/shared/i18n/fr-avalanches-observees";
import file from "./fixtures/incidents-fictif.json";

const NOW = Date.parse("2026-12-27T10:00:00Z");
const read = () => parseIncidents(file.events, "AT-07", incidentsSince(NOW))!;
const point = { lat: 47.1, lng: 11.1 };
const plain = (text: string) => text.replace(/\s/g, " ");

describe("lecture des avalanches signalées", () => {
  it("saison : année de son début, et rien d'avant le 1er octobre 2026 (imports LAWIS exclus de la licence)", () => {
    expect(seasonYear(NOW)).toBe(2026);
    expect(seasonYear(Date.parse("2027-09-30T12:00:00Z"))).toBe(2026);
    expect(seasonYear(Date.parse("2027-10-01T12:00:00Z"))).toBe(2027);
    expect(incidentsSince(Date.parse("2026-05-01T00:00:00Z"))).toBe(Date.parse("2026-10-01T00:00:00Z"));
    expect(read().map((i) => i.id)).toEqual(["fictif-1", "fictif-2"]);
  });

  it("garde les champs de la liste, avec leur précision ; l'inconnu reste inconnu", () => {
    const [first, second] = read();
    expect(first).toEqual({
      id: "fictif-1", region: "AT-07", at: Date.parse("2026-12-22T14:24:00Z"), timeAccuracy: "PT1H", place: "Pointe Fictive",
      lat: 47.11, lng: 11.12, locationAccuracy: "within100m", elevation: 2450, elevationAccuracy: "within50m", aspect: "NO", aspectUncertain: false,
      type: "slab", size: "medium", trigger: "declenche", publishedAt: Date.parse("2026-12-23T12:00:00Z"),
      url: "https://avalanche.report/incidents?incident=fictif-1",
    });
    expect(second).toMatchObject({ type: null, size: null, trigger: null, elevation: null, locationAccuracy: null, aspectUncertain: true });
  });

  it("forme inattendue : null, jamais une liste vide", () => {
    expect(parseIncidents({ message: "Bad Request" }, "AT-07", 0)).toBeNull();
  });

  it("à moins de 25 km, avec la distance, les plus récentes d'abord", () => {
    const near = incidentsNear(read(), point);
    expect(near.map((i) => i.id)).toEqual(["fictif-1", "fictif-2"]);
    expect(near[0].distanceM).toBeLessThan(3000);
    expect(incidentsNear(read(), { lat: 46.2, lng: 11.1 })).toEqual([]);
  });

  it("région du point d'après les contours EAWS ; voisines à 25 km et vue de la carte d'après des rectangles", () => {
    const contours = parseContours(eaws);
    expect(incidentRegionAt(point, contours)).toBe("AT-07");
    expect(incidentRegionAt({ lat: 46.07, lng: 11.12 }, contours)).toBe("IT-32-TN");
    expect(incidentRegionAt({ lat: 45.83, lng: 6.86 }, contours)).toBeNull();
    expect(boxIncidentRegions(point)).toContain("AT-07");
    expect(boxIncidentRegions({ lat: 45.9, lng: 6.9 })).toEqual([]);
    expect(regionsInView([10.9, 47.0, 11.3, 47.2])).toContain("AT-07");
    expect(regionsInView([2, 43, 3, 44])).toEqual([]);
  });

  it("une ligne décrit l'événement sans degré ni verdict", () => {
    const [first, second] = incidentsNear(read(), point);
    expect(plain(t.line(first))).toBe("22 décembre 2026 à 15:24 (à 1 h près), Pointe Fictive (à 1,9 km, position à 100 m près), 2 450 m (à 50 m près), versant NO, plaque, taille 2 (moyenne), déclenchée");
    expect(plain(t.line(second))).toContain("1 décembre 2026 (heure non précisée, à un jour près)");
    expect(plain(t.line(second))).toContain("altitude non dite, versant O (orientation incertaine), type inconnu, taille non dite, déclenchement inconnu");
  });

  it("la liste met en avant 7 jours et replie les plus anciennes, datées, jamais « expirées »", () => {
    const html = renderToStaticMarkup(createElement(IncidentList, { incidents: incidentsNear(read(), point), now: NOW }));
    const [recent, older] = html.split("<details");
    expect(recent).toContain("Pointe Fictive");
    expect(recent).not.toContain("Col Inventé");
    expect(older).toContain("Plus anciennes (1)");
    expect(older).toContain("Col Inventé");
    expect(html).not.toMatch(/expir|confirm|considerable|marqué/i);
  });
});
