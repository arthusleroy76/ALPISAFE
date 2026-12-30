import { describe, expect, it } from "vitest";
import { MAX_AREAS, MAX_PISTES, parseSkiAnswer, pistesBounds, skiPoint, skiQuery } from "@/features/domaines-skiables/logique/areas";
import { frSki } from "@/shared/i18n/fr-ski";

const centre = { lat: 45.05, lng: 6.4 };
const answer = {
  elements: [
    { type: "way", id: 11, tags: { landuse: "winter_sports", name: "Domaine fictif du Col" }, center: { lat: 45.06, lon: 6.41 }, timestamp: "2025-08-03T10:00:00Z" },
    { type: "relation", id: 12, tags: { landuse: "winter_sports" }, center: { lat: 45.2, lon: 6.6 } },
    { type: "way", id: 21, tags: { "piste:type": "downhill", "piste:difficulty": "red", name: "Piste fictive" }, geometry: [{ lat: 45.06, lon: 6.41 }, { lat: 45.061, lon: 6.412 }] },
    { type: "way", id: 22, tags: { "piste:type": "downhill" }, geometry: [{ lat: 45.07, lon: 6.42 }] },
  ],
};

describe("domaines skiables d'OpenStreetMap, à la demande", () => {
  it("demande les domaines (avec leur centre et leur emprise) et les pistes de ski alpin du rectangle", () => {
    const query = skiQuery([6.3, 45.0, 6.5, 45.1]);
    expect(query).toContain('nwr["landuse"="winter_sports"](45,6.3,45.1,6.5)');
    // Overpass ne rend qu'un mode de géométrie : avec « center bb », le centre manque (relevé le 11/12/2026).
    expect(query).toContain("out tags center meta 40;");
    expect(query).not.toMatch(/center bb|bb center/);
    expect(query).toContain('way["piste:type"="downhill"](45,6.3,45.1,6.5)');
    expect(query).toContain("out geom");
  });

  it("lit les domaines du plus proche au plus loin, sans inventer de nom, et les pistes en lignes", () => {
    const read = parseSkiAnswer(answer, centre)!;
    expect(read.areas.map((a) => [a.id, a.name])).toEqual([[11, "Domaine fictif du Col"], [12, null]]);
    expect(read.areas[0].distanceKm).toBeLessThan(2);
    // Date de modification de l'élément OSM, sans auteur ni identifiant de contributeur.
    expect(read.areas[0].modified).toBe("2025-08-03");
    expect(read.areas[1].modified).toBeNull();
    expect(JSON.stringify(read)).not.toContain("uid");
    // Une piste d'un seul point ne se dessine pas ; la difficulté n'est pas reprise (pas de couleurs de piste).
    expect(read.pistes).toEqual([[[6.41, 45.06], [6.412, 45.061]]]);
    expect(JSON.stringify(read)).not.toContain("red");
  });

  it("une réponse illisible n'est pas une zone sans domaine", () => {
    expect(parseSkiAnswer({ nope: true }, centre)).toBeNull();
    expect(parseSkiAnswer({ elements: [] }, centre)).toEqual({ areas: [], pistes: [], areasCapped: false, pistesCapped: false });
  });

  it("demande au plus 40 domaines et 800 pistes, et sait quand la réponse est coupée", () => {
    expect([MAX_AREAS, MAX_PISTES]).toEqual([40, 800]);
    const query = skiQuery([6.3, 45.0, 6.5, 45.1]);
    expect(query).toContain(`out tags center meta ${MAX_AREAS};`);
    expect(query).toContain(`out geom ${MAX_PISTES};`);
    const area = (id: number) => ({ type: "way", id, tags: { landuse: "winter_sports" }, center: { lat: 45.05, lon: 6.4 } });
    // Une piste d'un seul point n'est pas dessinée, mais elle compte : la réponse s'arrêtait à ce plafond.
    const piste = (id: number) => ({ type: "way", id, tags: { "piste:type": "downhill" }, geometry: [{ lat: 45.07, lon: 6.42 }] });
    const read = (areas: number, pistes: number) =>
      parseSkiAnswer({ elements: [...Array.from({ length: areas }, (_, i) => area(i)), ...Array.from({ length: pistes }, (_, i) => piste(1000 + i))] }, centre)!;
    expect(read(MAX_AREAS - 1, MAX_PISTES - 1)).toMatchObject({ areasCapped: false, pistesCapped: false });
    expect(read(MAX_AREAS, MAX_PISTES)).toMatchObject({ areasCapped: true, pistesCapped: true });
    expect(read(MAX_AREAS, 0).pistes).toEqual([]);
  });

  it("dit « au moins » quand un plafond est atteint", () => {
    expect(frSki.capped.areas(MAX_AREAS, "start")).toMatch(/^Au moins 40 domaines.*près du départ\.$/);
    expect(frSki.capped.pistes(MAX_PISTES)).toMatch(/^Au moins 800 tronçons de piste/);
  });

  it("dit d'où part la recherche : départ, lieu ou centre de la carte", () => {
    expect(frSki.intro.center).toContain("centre de la carte");
    expect(frSki.intro.start).toContain("du départ");
    expect(frSki.intro.place).toContain("du lieu");
    expect(frSki.intro.place).not.toMatch(/du départ|centre de la carte/);
    expect(frSki.sent.center).toContain("jamais ta trace");
    for (const origin of ["start", "place"] as const) expect(frSki.sent[origin]).toMatch(/Overpass.*15 minutes/);
    expect(frSki.distance.center("3 km")).toContain("du centre de la carte");
    expect(frSki.distance.start("3 km")).toMatch(/du départ, à vol d’oiseau/);
    expect(frSki.distance.place("3 km")).toMatch(/du lieu, à vol d’oiseau/);
  });

  it("compte des tronçons, pas des pistes", () => {
    expect([frSki.pistes(0), frSki.pistes(1), frSki.pistes(2)].map((t) => t.split(" de ski")[0])).toEqual(["aucun tronçon de piste", "1 tronçon de piste", "2 tronçons de piste"]);
  });

  it("arrondit le point envoyé à une dizaine de mètres, comme les parkings", () => {
    expect(skiPoint({ lat: 45.123456, lng: 6.987654 })).toEqual({ lat: 45.1235, lng: 6.9877 });
  });

  it("cadre toutes les pistes, et rien sans piste", () => {
    expect(pistesBounds([[[6.55, 45.52], [6.57, 45.51]], [[6.5, 45.6], [6.52, 45.58]]])).toEqual([[6.5, 45.51], [6.57, 45.6]]);
    expect(pistesBounds([])).toBeNull();
  });
});
