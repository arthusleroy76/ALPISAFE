import { describe, expect, it } from "vitest";
import { parseSkiAnswer, skiQuery } from "@/features/domaines-skiables/logique/areas";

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
    expect(parseSkiAnswer({ elements: [] }, centre)).toEqual({ areas: [], pistes: [] });
  });
});
