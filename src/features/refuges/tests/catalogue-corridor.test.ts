import { describe, expect, it } from "vitest";
import { CORRIDOR_RADII_M, corridorArea, nearby, ON_ROUTE_M } from "@/features/refuges/logique/catalogue/corridor";
import { areaAlongTrack, areaAroundCenter, TRACK_MARGIN_M } from "@/features/refuges/logique/refuges";
import { structure } from "./fixtures-catalogue";

// Un trait ouest-est à 45,5° ; 0,001° de latitude vaut environ 111 m.
const line = [{ lat: 45.5, lon: 6.5 }, { lat: 45.5, lon: 6.6 }];
const at = (id: string, lat: number) => structure({ id, lat, lng: 6.55 });
const list = [at("loin", 45.527), at("detour", 45.504), at("dessus", 45.501)];

describe("corridor autour du tracé", () => {
  it("rayons proposés et seuil du parcours", () => {
    expect(CORRIDOR_RADII_M).toEqual([500, 1000, 3000, 5000]);
    expect(ON_ROUTE_M).toBe(150);
  });

  it("du plus proche au plus loin, dans le rayon choisi, « sur le parcours » à 150 m au plus", () => {
    const found = nearby(list, corridorArea([line], 1000)!);
    expect(found.map(({ id, onRoute }) => [id, onRoute])).toEqual([["dessus", true], ["detour", false]]);
    expect(Math.round(found[0].distanceM)).toBe(111);
    expect(nearby(list, corridorArea([line], 5000)!)).toHaveLength(3);
  });

  it("le rectangle suit le rayon ; la marge par défaut ne change pas", () => {
    expect(corridorArea([line], 500)!.bbox[3]).toBeLessThan(corridorArea([line], 5000)!.bbox[3]);
    expect(areaAlongTrack([line])).toMatchObject({ radiusM: TRACK_MARGIN_M, bbox: corridorArea([line], TRACK_MARGIN_M)!.bbox });
  });

  it("autour d'un lieu, rien n'est « sur le parcours »", () => {
    const found = nearby(list, areaAroundCenter({ lat: 45.501, lng: 6.55 }));
    expect(found.map(({ onRoute }) => onRoute)).toEqual([false, false, false]);
  });

  it("sans point, pas de corridor", () => {
    expect(corridorArea([], 1000)).toBeNull();
    expect(corridorArea([[]], 1000)).toBeNull();
  });
});
