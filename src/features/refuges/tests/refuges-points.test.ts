import { describe, expect, it } from "vitest";
import { parseTerrainPoints, POINTS_LIMIT, terrainPointsUrl } from "@/features/refuges/logique/points";
import { areaAroundCenter, hutsNear } from "@/features/refuges/logique/refuges";
import { createRefuges } from "@/features/refuges/donnees/refuges";

const area = areaAroundCenter({ lat: 45.9, lng: 6.9 });
/** Points inventés, à la forme de `detail=complet`. */
const feature = (id: number, type: number, extra: Record<string, unknown> = {}) => ({
  geometry: { coordinates: [6.9, 45.9] },
  properties: {
    id, nom: `Point ${id}`, type: { id: type, valeur: type === 23 ? "point d'eau" : "passage délicat" }, coord: { alt: 1900 },
    lien: `https://www.refuges.info/point/${id}/fictif/`, date: { derniere_modif: "2025-06-05 12:27:08+02" },
    remarque: { nom: "Remarque", valeur: "Bassin [b]inventé[/b]" }, acces: { nom: "Accès", valeur: "" }, ...extra,
  },
});

describe("points d'eau et passages délicats de refuges.info", () => {
  it("demande les types 23 et 3 avec la fiche complète, sur le même rectangle", () => {
    const url = new URL(terrainPointsUrl("https://www.refuges.info", area.bbox));
    expect(url.pathname).toBe("/api/bbox");
    expect(Object.fromEntries(url.searchParams)).toEqual({ bbox: area.bbox.join(","), type_points: "23,3", nb_points: String(POINTS_LIMIT), detail: "complet", format_texte: "texte" });
  });

  it("lit genre, date, lien et texte, sans balises ; écarte tout autre type", () => {
    const read = parseTerrainPoints({ features: [feature(1, 23), feature(2, 3, { date: {}, coord: {}, lien: "https://ailleurs.test/" }), feature(3, 7)] });
    expect(read?.truncated).toBe(false);
    expect(read?.points).toEqual([
      { id: 1, type: "water", name: "Point 1", lng: 6.9, lat: 45.9, altitude: 1900, modified: "2025-06-05", link: "https://www.refuges.info/point/1/fictif/", texts: [{ title: "Remarque", text: "Bassin inventé" }] },
      { id: 2, type: "passage", name: "Point 2", lng: 6.9, lat: 45.9, altitude: null, modified: null, link: null, texts: [{ title: "Remarque", text: "Bassin inventé" }] },
    ]);
    expect(parseTerrainPoints({})).toBeNull();
    expect(hutsNear(read!.points, area)).toHaveLength(2);
  });

  it("une demande à part : sa panne n'est pas une liste vide, et rien ne part si la source est coupée", async () => {
    const calls: string[] = [];
    const refuges = createRefuges({ provider: { enabled: true, url: "https://www.refuges.info" }, fetcher: async (url) => { calls.push(url); return Response.json({ features: [feature(1, 23)] }); } });
    expect(await refuges.points(area)).toMatchObject({ status: "ok", points: [{ id: 1, distanceM: 0 }] });
    expect(calls).toHaveLength(1);
    expect(await createRefuges({ provider: { enabled: true, url: "https://www.refuges.info" }, fetcher: async () => new Response("", { status: 500 }) }).points(area)).toEqual({ status: "failed" });
    expect(await createRefuges({ provider: { enabled: false, url: "off" }, fetcher: async () => { throw new Error("ne doit pas partir"); } }).points(area)).toEqual({ status: "failed" });
  });
});
