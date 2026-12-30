/** Données fictives — ne pas utiliser pour une sortie. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IncidentList } from "@/features/meteo-avalanches/avalanches/composants/IncidentList";
import { boxIncidentRegions, incidentRegionAt, fitsOnMap, incidentsNear, incidentsSince, mergeFailed, samePosition, parseIncidents, regionsInView, seasonYear } from "@/features/meteo-avalanches/avalanches/logique/incidents";
import eaws from "@/features/meteo-avalanches/avalanches/donnees/eaws-regions.json";
import { parseContours } from "@/features/meteo-avalanches/avalanches/logique/caaml";
import { observedTexts as t } from "@/shared/i18n/fr-avalanches-observees";
import file from "./fixtures/incidents-fictif.json";

const NOW = Date.parse("2026-12-27T10:00:00Z");
const SINCE = Date.parse("2026-10-01T00:00:00Z");
const read = () => parseIncidents(file.events, "AT-07", incidentsSince(NOW))!.incidents;
const point = { lat: 47.1, lng: 11.1 };
const plain = (text: string) => text.replace(/\s/g, " ");

describe("lecture des avalanches signalées", () => {
  it("saison : année de son début, et rien d'avant le 1er octobre 2026 (imports LAWIS exclus de la licence)", () => {
    expect(seasonYear(NOW)).toBe(2026);
    expect(seasonYear(Date.parse("2027-09-30T12:00:00Z"))).toBe(2026);
    expect(seasonYear(Date.parse("2027-10-01T12:00:00Z"))).toBe(2027);
    expect(incidentsSince(Date.parse("2026-05-01T00:00:00Z"))).toBe(Date.parse("2026-10-01T00:00:00Z"));
    expect(read().map((i) => i.id)).toEqual(["fictif-1", "fictif-2", "fictif-3", "fictif-4", "fictif-6", "fictif-7", "fictif-5"]);
  });

  it("garde les champs de la liste, avec leur précision ; l'inconnu reste inconnu", () => {
    const [first, second] = read();
    expect(first).toEqual({
      id: "fictif-1", region: "AT-07", at: Date.parse("2026-12-22T14:24:00Z"), timeAccuracy: "PT1H", place: "Pointe Fictive",
      lat: 47.11, lng: 11.12, locationAccuracyM: 100, elevation: 2450, elevationAccuracyM: 50, aspect: "NO", aspectUncertain: false,
      type: "slab", size: "medium", trigger: "humain", remote: false, status: null, publishedAt: Date.parse("2026-12-23T12:00:00Z"),
      url: "https://avalanche.report/incidents?incident=fictif-1",
    });
    expect(second).toMatchObject({ type: null, size: null, trigger: null, elevation: null, locationAccuracyM: null, aspectUncertain: true });
  });

  it("forme inattendue : null, jamais une liste vide", () => {
    expect(parseIncidents({ message: "Bad Request" }, "AT-07", 0)).toBeNull();
    // Champs renommés : plus aucun événement lisible, c'est un échec et non « rien de publié ».
    expect(parseIncidents([{ id: "x", publicData: { date: "2026-12-01", lat: 47 } }], "AT-07", SINCE)).toBeNull();
    expect(parseIncidents([], "AT-07", SINCE)).toEqual({ incidents: [], dropped: 0 });
    // Hors période lue (avant le début de saison) : écarté sans être compté comme illisible.
    expect(parseIncidents([{ id: "x", publicData: { dateTime: "2026-09-01T00:00:00Z", latitude: 47, longitude: 11 } }], "AT-07", SINCE)).toEqual({ incidents: [], dropped: 0 });
  });

  it("signalement sans identifiant, date ou position lisible : écarté et compté à part, jamais confondu avec « hors période »", () => {
    const events = [
      { id: "x", publicData: { dateTime: "2026-12-01T00:00:00Z", latitude: 47, longitude: 11 } },
      { id: "", publicData: { dateTime: "2026-12-01T00:00:00Z", latitude: 47, longitude: 11 } },
      { id: "y", publicData: { latitude: 47, longitude: 11 } },
      { id: "z", publicData: { dateTime: "2026-12-01T00:00:00Z", longitude: 11 } },
      { id: "w", publicData: { dateTime: "2026-09-01T00:00:00Z", latitude: 47, longitude: 11 } },
    ];
    const batch = parseIncidents(events, "AT-07", SINCE)!;
    expect(batch.incidents.map((i) => i.id)).toEqual(["x"]);
    expect(batch.dropped).toBe(3);
  });

  it("lit déclenchement, distance, statut de la fiche et précisions, sans inventer d'inconnu", () => {
    const third = read()[2];
    expect(third).toMatchObject({ type: "cornice", size: "large_very_large", trigger: "spontane", remote: true, status: "InReview", timeAccuracy: "P3D", locationAccuracyM: 2000, elevationAccuracyM: 200 });
    expect(plain(t.line(third))).toBe("20 novembre 2026 (à 3 jours près), Cime Lointaine (position à 2 km près), 2 100 m (à 200 m près), orientation non dite, rupture de corniche, taille 3 à 4 (grande à très grande), déclenchement noté spontané et à distance (voir la fiche), fiche en cours de vérification");
    const words = (over: Partial<typeof third>) => plain(t.line({ ...third, ...over }));
    expect(words({ size: "extreme" })).toContain("taille 5 (d’ampleur exceptionnelle)");
    expect(words({ size: "very_large_extreme" })).toContain("taille 4 à 5 (très grande à d’ampleur exceptionnelle)");
    expect(words({ trigger: "explosif", remote: false })).toContain("déclenchée à l’explosif, fiche");
    expect(words({ trigger: "engin", remote: false })).toContain("déclenchée par un engin");
    expect(words({ trigger: "autre", remote: false })).toContain("autre déclenchement (voir la fiche)");
    expect(words({ trigger: null, remote: false })).toContain("déclenchement inconnu");
    expect(words({ type: "glide", trigger: "spontane" })).toContain("avalanche de glissement, taille 3 à 4 (grande à très grande), fiche en cours");
    expect(words({ type: "loose" })).toContain("avalanche de neige sans cohésion");
    expect(words({ timeAccuracy: "PT12H" })).toContain("(à 12 h près)");
    expect(words({ status: "Incomplete" })).toContain("fiche incomplète");
    expect(words({ status: null })).not.toMatch(/fiche (en cours|incomplète)/);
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
    expect(boxIncidentRegions(point)).toEqual(["AT-07", "IT-32-BZ"]);
    expect(boxIncidentRegions({ lat: 45.9, lng: 6.9 })).toEqual([]);
    expect(regionsInView([10.9, 47.0, 11.3, 47.2])).toContain("AT-07");
    expect(regionsInView([2, 43, 3, 44])).toEqual([]);
  });

  it("une ligne décrit l'événement sans degré ni verdict", () => {
    const [first, second] = incidentsNear(read(), point);
    expect(plain(t.line(first))).toBe("22 décembre 2026 à 15:24 (à 1 h près), Pointe Fictive (à 1,9 km, position à 100 m près), 2 450 m (à 50 m près), versant NO, avalanche de plaque, taille 2 (moyenne), déclenchée par une personne");
    expect(plain(t.line(second))).toContain("1 décembre 2026 (heure non précisée, à un jour près)");
    expect(plain(t.line(second))).toContain("altitude non dite, versant O (orientation incertaine), type inconnu, taille non dite, déclenchement inconnu");
  });

  it("à distance : les deux champs rendus tels quels", () => {
    const [, , third, fourth] = read();
    expect(t.line(fourth)).toContain("déclenchement à distance, origine inconnue");
    const words = (trigger: typeof third.trigger) => t.line({ ...third, type: "slab", trigger, remote: true });
    expect(words("humain")).toContain("déclenchée par une personne, à distance");
    expect(words("explosif")).toContain("déclenchée à l’explosif, à distance");
    expect(words("engin")).toContain("déclenchée par un engin, à distance");
    expect(words("autre")).toContain("autre déclenchement, à distance (voir la fiche)");
    expect(t.line({ ...third, type: "glide", trigger: null })).not.toContain("à distance");
  });

  it("couche : chaque lecture ne change que les échecs de ses propres régions", () => {
    const afterFirst = mergeFailed([], ["IT-32-BZ", "IT-32-TN"], ["IT-32-BZ", "IT-32-TN"]);
    expect(mergeFailed(afterFirst, ["AT-07"], [])).toEqual(["IT-32-BZ", "IT-32-TN"]);
    expect(mergeFailed(afterFirst, ["IT-32-BZ"], [])).toEqual(["IT-32-TN"]);
  });

  it("à la même position : toutes, la plus récente en premier", () => {
    const all = read();
    const one = all.find((i) => i.id === "fictif-7")!;
    expect(samePosition(all, one).map((i) => i.id)).toEqual(["fictif-6", "fictif-7", "fictif-5"]);
    // Deux régions lues se suivent sans ordre commun : le tri ne doit rien à l'ordre d'arrivée.
    expect(samePosition([...all].reverse(), one).map((i) => i.id)).toEqual(["fictif-6", "fictif-7", "fictif-5"]);
    expect(samePosition(all, all[0]).map((i) => i.id)).toEqual(["fictif-1"]);
    expect(samePosition(all, { ...one, lng: one.lng + 0.00001 })).toEqual([]);
  });

  it("carte : posée jusqu’à 500 m de précision, plus à 501 m ; précision non dite, posée", () => {
    expect([0, 500, 501, null].map((locationAccuracyM) => fitsOnMap({ locationAccuracyM }))).toEqual([true, true, false, true]);
  });

  it("déclenchement lu dans la valeur brute : texte libre, inconnu, absent", () => {
    const trigger = (value: unknown) => parseIncidents([{ id: "x", publicData: { dateTime: "2026-12-01T00:00:00Z", latitude: 47, longitude: 11, trigger: value } }], "AT-07", SINCE)!.incidents[0].trigger;
    expect(["natural", "person", "explosives", "vehicle", "texte libre fictif", "unknown", undefined].map(trigger)).toEqual(["spontane", "humain", "explosif", "engin", "autre", null, null]);
  });

  it("la liste met en avant 7 jours et replie les plus anciennes, datées, jamais « expirées »", () => {
    const html = renderToStaticMarkup(createElement(IncidentList, { incidents: incidentsNear(read(), point), now: NOW, partial: false, withRegion: true }));
    expect(html).toContain("Tyrol");
    const [recent, older] = html.split("<details");
    expect(recent).toContain("Pointe Fictive");
    expect(recent).not.toContain("Col Inventé");
    expect(older).toContain("Plus anciennes, depuis le 1er octobre (1)");
    expect(older).toContain("Col Inventé");
    expect(html).not.toMatch(/expir|confirm|considerable|marqué/i);
  });

  it("aucune phrase « rien » quand une région manque", () => {
    const older = incidentsNear(read(), point).slice(1);
    const list = (partial: boolean) => renderToStaticMarkup(createElement(IncidentList, { incidents: older, now: NOW, partial, withRegion: false }));
    expect(list(false)).toContain("Rien de publié ces 7 derniers jours");
    expect(list(true)).not.toMatch(/Rien|Aucun/);
    expect(list(true)).toContain("Col Inventé");
  });
});
