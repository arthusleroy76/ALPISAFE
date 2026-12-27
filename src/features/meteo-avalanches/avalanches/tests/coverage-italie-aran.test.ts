import { describe, expect, it } from "vitest";
import eaws from "@/features/meteo-avalanches/avalanches/donnees/eaws-regions-italie-aran.json";
import { findMassif } from "@/features/meteo-avalanches/avalanches/donnees/bra-massifs";
import { findCoverage } from "@/features/meteo-avalanches/avalanches/donnees/italy-aran-at";
import { inside, type Ring } from "@/features/meteo-avalanches/avalanches/logique/common";
import { coverageOf } from "@/features/meteo-avalanches/avalanches/logique/coverage";

/** La source finalement proposée : la région AINEVA, « aran », une autre source, ou `null`. */
async function proposed(lat: number, lng: number) {
  const coverage = (await findCoverage({ lat, lng })) ?? coverageOf({ lat, lng });
  return coverage.source === "aineva" ? coverage.region : coverage.source;
}

/** Part des points d'une grille (0,02°) prise dans une micro-région qui reçoivent sa région. */
async function share({ id, rings }: { id: string; rings: Ring[][] }) {
  const expected = id.startsWith("ES-CT-L") ? "aran" : id.slice(0, 5);
  let right = 0, total = 0;
  for (const [outline, ...holes] of rings) {
    const [xs, ys] = [outline.map((p) => p[0]), outline.map((p) => p[1])];
    for (let lng = Math.min(...xs) + 0.003; lng < Math.max(...xs); lng += 0.02) {
      for (let lat = Math.min(...ys) + 0.003; lat < Math.max(...ys); lat += 0.02) {
        if (!inside(outline, { lng, lat }) || holes.some((hole) => inside(hole, { lng, lat }))) continue;
        // La frontière d'EAWS et celle de Météo-France ne se superposent pas exactement : là, le point reste français.
        if (typeof (await findMassif({ lng, lat })) === "number") continue;
        total += 1;
        if ((await proposed(lat, lng)) === expected) right += 1;
      }
    }
  }
  return total ? right / total : 1;
}

describe("source proposée en Italie et au Val d'Aran", () => {
  it("chaque micro-région reçoit sa région (hors des massifs français voisins)", async () => {
    const low: string[] = [];
    for (const region of eaws.regions as unknown as Array<{ id: string; rings: Ring[][] }>) {
      const found = await share(region);
      if (found < 0.97) low.push(`${region.id} : ${Math.round(found * 100)} %`);
    }
    expect(low).toEqual([]);
  }, 30_000);

  it.each([
    ["Rifugio Remondino", 44.174, 7.292, "IT-21"], ["Rifugio Genova", 44.171, 7.343, "IT-21"], ["San Giacomo di Entracque", 44.178, 7.385, "IT-21"],
    ["Carnino", 44.151, 7.702, "IT-21"], ["Upega", 44.129, 7.724, "IT-21"], ["haut Tanaro", 44.18, 7.634, "IT-21"],
    ["Valgrisenche", 45.48, 7.065, "IT-23"], ["Varèse", 45.87, 8.82, "IT-25"], ["préalpes de Brescia", 45.58, 10.32, "IT-25"],
    ["Valteline", 46.2, 10.18, "IT-25"], ["lac de Côme", 45.89, 9.28, "IT-25"], ["vue de tout l'arc", 46.0, 9.6, "IT-25"],
    ["Cortina", 46.54, 12.14, "IT-34"], ["Val d'Aran", 42.7, 0.8, "aran"], ["nord du Val d'Aran", 42.82, 0.72, "aran"],
  ])("%s : %s", async (_, lat, lng, expected) => {
    expect(await proposed(lat, lng)).toBe(expected);
  });

  it.each([
    ["Zermatt", 46.02, 7.75, "slf"], ["Bourg-Saint-Pierre", 45.95, 7.21, "slf"], ["Lugano", 46.0, 8.95, "slf"], ["Poschiavo", 46.33, 10.06, "slf"],
    ["Chamonix", 45.92, 6.87, "france"], ["Val d'Isère", 45.45, 6.98, "france"], ["Modane", 45.2, 6.67, "france"], ["Saint-Véran", 44.7, 6.87, "france"],
    ["Isola 2000", 44.19, 7.16, "france"], ["Tende", 44.09, 7.59, "france"], ["Luchon", 42.79, 0.59, "france"],
    ["Bozen", 46.5, 11.35, "euregio"], ["Trente", 46.07, 11.12, "euregio"],
  ])("garde sa source : %s", async (_, lat, lng, expected) => {
    expect(await proposed(lat, lng)).toBe(expected);
  });

  it.each([["Valfurva côté Trentin", 46.279, 10.578], ["Val di Fumo", 45.827, 10.586]])(
    "%s, hors des esquisses mais dans une micro-région de l'Euregio : Euregio", async (_, lat, lng) => {
      expect(await proposed(lat, lng)).toBe("euregio");
    },
  );

  it.each([["Marches", 42.92, 13.32], ["Ancône", 43.62, 13.51], ["Imperia", 43.89, 8.03], ["Aoste", 45.737, 7.32]])(
    "%s, dans aucune micro-région du dépôt : la recherche dit « hors des zones de bulletin »", async (_, lat, lng) => {
      expect(await findCoverage({ lat, lng })).toEqual({ source: null, area: "hors des zones de bulletin" });
    },
  );

  // Ces deux points sont à la fois dans un massif de Météo-France et dans une micro-région italienne.
  it.each([["IT-21-TO-05", 45.215, 7.08], ["IT-21-CN-03", 44.315, 6.955]])("un massif français reste français (%s)", async (id, lat, lng) => {
    const region = eaws.regions.find((r) => r.id === id)!;
    expect((region.rings as unknown as Ring[][]).some(([outline]) => inside(outline, { lng, lat }))).toBe(true);
    expect(await proposed(lat, lng)).toBe("france");
  });
});
