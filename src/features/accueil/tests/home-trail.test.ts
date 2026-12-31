import { describe, expect, it } from "vitest";
import data from "@/features/accueil/logique/relief-ecrins.json";
import { inSight, stopCamera } from "@/features/accueil/logique/camera";
import { homeJourney, STILL, stopAt } from "@/features/accueil/logique/journey";
import { decodeRelief, encodeHeights, heightAt, surfaceHeightAt, toWorld, type Relief, type ReliefData } from "@/features/accueil/logique/relief";
import { bakedTrail, cameraTrack, drapedRoute, EXAGGERATION, pointAlong, THREAD_LIFT } from "@/features/accueil/logique/route";
import { findTrail, TRAIL_WAYPOINTS, type Waypoint } from "@/features/accueil/logique/trail";

/** Terrain d'essai : une maille de 100 m. */
function grid(cols: number, rows: number, height: (c: number, r: number) => number): Relief {
  const north = 45 + ((rows - 1) * 0.1) / 111.195;
  const east = 6 + ((cols - 1) * 0.1) / (111.195 * Math.cos((((45 + north) / 2) * Math.PI) / 180));
  const heights = Array.from({ length: cols * rows }, (_, i) => height(i % cols, Math.floor(i / cols)));
  return decodeRelief({ bounds: [6, 45, east, north], cols, rows, place: "essai", source: "essai", generated: "2026-11-29", ...encodeHeights(heights, cols) });
}
const node = (relief: Relief, c: number, r: number): Waypoint => [c / (relief.cols - 1), r / (relief.rows - 1)];
const cellOf = (relief: Relief, [u, v]: Waypoint) => [Math.round(u * (relief.cols - 1)), Math.round(v * (relief.rows - 1))];
const ground = (relief: Relief, a: Waypoint, b: Waypoint) => Math.hypot((b[0] - a[0]) * relief.width, (b[1] - a[1]) * relief.depth);

describe("findTrail : le cheminement au moindre coût", () => {
  it("contourne une barrière par le col", () => {
    const wall = grid(21, 21, (c, r) => (c === 10 && (r < 14 || r > 18) ? 2000 : 1000));
    const path = findTrail(wall, [node(wall, 2, 3), node(wall, 18, 3)]);
    expect(path.map((point) => Math.round(heightAt(wall, ...point))).filter((height) => height > 1000)).toEqual([]);
    const cells = path.map((point) => cellOf(wall, point));
    const crossing = cells.findIndex(([c]) => c >= 10);
    expect(crossing).toBeGreaterThan(0);
    expect(cells[crossing][1]).toBeGreaterThanOrEqual(14);
    expect(cells[crossing][1]).toBeLessThanOrEqual(18);
  });

  it("monte en lacets, à longues traversées, quand la pente est trop forte", () => {
    const slope = grid(11, 41, (_, r) => (40 - r) * 60); // 60 % droit dans la pente
    const [from, to] = [node(slope, 5, 40), node(slope, 5, 0)];
    const path = findTrail(slope, [from, to]);
    expect(path[0]).toEqual(from);
    expect(path.at(-1)).toEqual(to);
    let length = 0;
    const sides: number[] = [];
    for (let i = 1; i < path.length; i += 1) {
      const step = ground(slope, path[i - 1], path[i]);
      length += step;
      expect(step).toBeLessThan(0.23); // pas contigus
      expect(Math.abs(heightAt(slope, ...path[i]) - heightAt(slope, ...path[i - 1])) / (step * 1000)).toBeLessThan(0.45);
      const side = Math.sign(cellOf(slope, path[i])[0] - cellOf(slope, path[i - 1])[0]);
      if (side !== 0 && side !== sides.at(-1)) sides.push(side);
    }
    expect(length).toBeGreaterThan(6); // 4 km à vol d'oiseau
    const hairpins = sides.length - 1;
    expect(hairpins).toBeGreaterThanOrEqual(3);
    expect(hairpins).toBeLessThanOrEqual(14); // pas un zigzag en dents de scie
  });
});

describe("la trace des Écrins", () => {
  const relief = decodeRelief(data as ReliefData);
  const route = drapedRoute(relief, bakedTrail(relief), THREAD_LIFT, 1);
  /** Part de la longueur qui vérifie un critère, mesurée tous les `span` points. */
  const share = (span: number, test: (a: (typeof route)[number], b: (typeof route)[number]) => boolean) => {
    let all = 0;
    let hit = 0;
    for (let i = span; i < route.length; i += span) {
      const length = ground(relief, [route[i - span].u, route[i - span].v], [route[i].u, route[i].v]);
      all += length;
      if (test(route[i - span], route[i])) hit += length;
    }
    return hit / all;
  };

  it("est bien celle que le calcul redonne (relancer scripts/make-trace.mjs sinon)", () => {
    expect(bakedTrail(relief)).toEqual(findTrail(relief, TRAIL_WAYPOINTS));
  }, 30_000);

  it("va de la Barre des Écrins à la Meije", () => {
    expect(route[0].elevation).toBeGreaterThan(3900);
    expect(route.at(-1)!.elevation).toBeGreaterThan(3600);
    for (const { u, v } of route) for (const value of [u, v]) expect(Math.abs(value - 0.5)).toBeLessThan(0.48);
  });

  it("évite les parois et garde une pente de marche", () => {
    const wall = (a: (typeof route)[number], b: (typeof route)[number]) => {
      const [u, v] = [(a.u + b.u) / 2, (a.v + b.v) / 2];
      const [du, dv] = [1 / (relief.cols - 1), 1 / (relief.rows - 1)];
      const east = (heightAt(relief, u + du, v) - heightAt(relief, u - du, v)) / ((2000 * relief.width) / (relief.cols - 1));
      const south = (heightAt(relief, u, v + dv) - heightAt(relief, u, v - dv)) / ((2000 * relief.depth) / (relief.rows - 1));
      return Math.hypot(east, south) > 1; // plus de 45°
    };
    expect(share(1, wall)).toBeLessThan(0.08);
    const abrupt = share(5, (a, b) => Math.abs(b.elevation - a.elevation) / (1000 * ground(relief, [a.u, a.v], [b.u, b.v])) > 0.6);
    expect(abrupt).toBeLessThan(0.06);
  });

  it("colle au relief affiché, à quelques dizaines de mètres, même entre deux points", () => {
    const above = (u: number, v: number, y: number) => y - (surfaceHeightAt(relief, u, v) - relief.min) / 1000;
    for (let i = 0; i < route.length; i += 1) {
      expect(above(route[i].u, route[i].v, route[i].position[1])).toBeCloseTo(THREAD_LIFT, 6);
      if (i === 0) continue;
      const [a, b] = [route[i - 1], route[i]];
      expect(ground(relief, [a.u, a.v], [b.u, b.v])).toBeLessThan(0.031);
      const middle = above((a.u + b.u) / 2, (a.v + b.v) / 2, (a.position[1] + b.position[1]) / 2);
      expect(middle).toBeGreaterThan(0.004);
      expect(middle).toBeLessThan(0.05);
    }
  });

  it.each([5, 6, 7, 8])("garde le point rouge en vue à chaque catégorie, sur grand écran comme sur téléphone (%i vues)", (count) => {
    const scene = drapedRoute(relief, bakedTrail(relief), THREAD_LIFT, EXAGGERATION);
    const track = cameraTrack(scene);
    const journey = homeJourney(count);
    const visible = (index: number, t: number, aspect: number) => {
      const stop = stopAt(journey, index, t);
      const head = pointAlong(scene, stop.along);
      return inSight(relief, stopCamera(stop, track(stop.along), aspect).position, head, EXAGGERATION);
    };
    const hidden: string[] = [];
    let between = 0;
    let seen = 0;
    for (const aspect of [1.6, 0.46]) {
      journey.forEach((_, i) => {
        if (!visible(i, 0, aspect)) hidden.push(`étape ${i + 1}, format ${aspect}`);
        if (i === journey.length - 1) return;
        for (const t of [0.2, 0.4, 0.6, 0.8]) {
          between += 1;
          if (visible(i, t, aspect)) seen += 1;
        }
      });
    }
    expect(hidden).toEqual([]);
    expect(seen / between).toBeGreaterThan(0.85); // et presque tout le long du trajet
  });

  it("garde le point d'arrivée en vue sur l'image fixe de « réduire les animations »", () => {
    const scene = drapedRoute(relief, bakedTrail(relief), THREAD_LIFT, EXAGGERATION);
    const head = pointAlong(scene, STILL.along);
    for (const aspect of [1.6, 0.46]) {
      expect(inSight(relief, stopCamera(STILL, cameraTrack(scene)(STILL.along), aspect).position, head, EXAGGERATION), `format ${aspect}`).toBe(true);
    }
  });
});

describe("trajet de la caméra", () => {
  const relief = decodeRelief(data as ReliefData);
  const route = drapedRoute(relief, bakedTrail(relief), THREAD_LIFT, EXAGGERATION);
  const gap = (a: number[], b: number[]) => Math.hypot(...a.map((value, i) => value - b[i]));
  /** Secousses : variations de vitesse additionnées sur tout le trajet. */
  const shake = (at: (along: number) => number[]) =>
    Array.from({ length: 499 }, (_, i) => {
      const [a, b, c] = [at(i / 500), at((i + 1) / 500), at((i + 2) / 500)];
      return Math.hypot(...b.map((value, k) => a[k] - 2 * value + c[k]));
    }).reduce((sum, value) => sum + value, 0);

  it("ne tremble pas dans les lacets, tout en restant près du point rouge", () => {
    const track = cameraTrack(route);
    expect(shake(track)).toBeLessThan(0.1 * shake((along) => pointAlong(route, along)));
    for (let i = 0; i <= 100; i += 1) expect(gap(track(i / 100), pointAlong(route, i / 100))).toBeLessThan(1.5);
  });
});

describe("surface et ligne de vue", () => {
  const saddle = grid(2, 2, (c, r) => (c === 1 && r === 1 ? 2000 : 1000));
  it("l'altitude de surface suit les deux triangles affichés", () => {
    expect(surfaceHeightAt(saddle, 0.25, 0.25)).toBeCloseTo(1000, 6);
    expect(surfaceHeightAt(saddle, 0.75, 0.75)).toBeCloseTo(1500, 6);
    expect(heightAt(saddle, 0.75, 0.75)).toBeCloseTo(1562.5, 6);
  });
  it("une crête entre la caméra et le point le masque", () => {
    const ridge = grid(41, 41, (c) => (c === 20 ? 2000 : 1000));
    const point = toWorld(ridge, 0.25, 0.5, 1);
    expect(inSight(ridge, [1.9, 0.2, 0], point, 1)).toBe(false);
    expect(inSight(ridge, [1.9, 5, 0], point, 1)).toBe(true);
  });
});
