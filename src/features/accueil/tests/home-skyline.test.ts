import { PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { frameCamera, ridgeOf } from "@/features/accueil/composants/mountain-scene";
import { homeJourney, stopAt, type Stop } from "@/features/accueil/logique/journey";
import { decodeRelief, type Relief, type ReliefData } from "@/features/accueil/logique/relief";
import data from "@/features/accueil/logique/relief-ecrins.json";
import { bakedTrail, cameraTrack, drapedRoute, EXAGGERATION, THREAD_LIFT } from "@/features/accueil/logique/route";
import { HIDDEN, hiddenDepths, openingShare, openingShift, ridgeAt, skyline, sunDip, TITLE_DROP, type Ridge } from "@/features/accueil/logique/skyline";

/** Plaine de 20 km de côté avec un seul sommet de 2 000 m au centre. */
const peak: Relief = { cols: 21, rows: 21, width: 20, depth: 20, min: 0, max: 2000, heights: Float32Array.from({ length: 441 }, (_, i) => (i === 220 ? 2000 : 0)) };
const FAR: [number, number] = [100, 200];

describe("ligne de crête", () => {
  it("monte sur un sommet isolé, et reste à la plaine à côté", () => {
    const [toPeak, beside] = skyline(peak, [0, 1, 8], [Math.PI, Math.PI - 0.6], 1, FAR);
    expect(toPeak).toBeCloseTo((2 - 1) / 8, 1);
    expect(beside).toBeLessThan(0);
  });
  it("ignore le relief déjà fondu dans le ciel", () => {
    const [toPeak] = skyline(peak, [0, 1, 8], [Math.PI], 1, [2, 4]);
    expect(toPeak).toBeLessThan(0);
  });
});

describe("coucher", () => {
  it("part de rien, finit avant le premier arrêt, sans retour", () => {
    expect(sunDip(0.02)).toBe(0);
    expect(sunDip(0.165)).toBeCloseTo(0.5, 2);
    expect(sunDip(0.3)).toBe(1);
    expect(sunDip(1)).toBe(1);
    expect(openingShare(0.02)).toBe(1);
    expect(openingShare(0.2)).toBe(0);
  });
});

describe("décalage d'ouverture", () => {
  const word = { left: 0, right: 100, baseline: 100, em: 100 };
  const flat = (y: number): Ridge => [[0, y], [100, y]];
  it("amène une crête plate au quart du corps, qu'elle soit trop haute ou trop basse", () => {
    expect(openingShift(flat(20), word, 500)).toBeCloseTo(80 - HIDDEN.mean * 100, 1);
    expect(openingShift(flat(180), word, 500)).toBeCloseTo(-80 - HIDDEN.mean * 100, 1);
  });
  it("ne monte pas les montagnes au-delà de la borne", () => {
    expect(openingShift(flat(400), word, 50)).toBe(-50);
  });
});

/** Titre et dernier mot relevés dans la page à chaque taille d'écran (pixels). */
const SCREENS = [
  // largeur, hauteur, corps, titre : gauche, haut, largeur ; dernier mot : gauche, droite, ligne de base
  [1280, 800, 123, 36, 86, 885, 197, 814, 285],
  [1920, 1080, 144, 40, 86, 1037, 229, 952, 320],
  [1280, 585, 123, 36, 74, 885, 197, 814, 273],
  [768, 1024, 88, 22, 86, 634, 137, 579, 237],
  [412, 915, 54, 8, 112, 321, 8, 277, 252],
  [360, 640, 47, 8, 112, 281, 8, 243, 234],
  [812, 375, 71, 23, 86, 513, 116, 474, 208],
] as const;

describe("sur le vrai relief, le titre", () => {
  const relief = decodeRelief(data as ReliefData);
  const track = cameraTrack(drapedRoute(relief, bakedTrail(relief), THREAD_LIFT, EXAGGERATION));
  const journey = homeJourney(8);
  const camera = new PerspectiveCamera(34, 1, 0.1, 220);

  it.each(SCREENS)("à %i × %i, dépasse à peine derrière la crête puis s'y couche avant le premier arrêt", (width, height, em, left, top, wide, from, to, baseline) => {
    const word = { left: from, right: to, baseline, em };
    const ridge = (stop: Stop, shift: number, x0: number, x1: number) => {
      const { distance } = frameCamera(camera, track, { stop, turn: 0, tilt: 0, width, height, shift });
      return ridgeOf(camera, relief, distance, width, height, x0, x1);
    };
    const shift = openingShift(ridge(journey[0], 0, left - em, left + wide + em), word, height * 0.25);

    const depths = hiddenDepths(ridge(journey[0], shift, left - em, left + wide + em), word);
    const touched = depths.filter((depth) => depth > 0);
    // Là où le relief s'arrête, la crête reste une ligne de gauche à droite : rien ne se rabat sur le titre.
    const line = ridge(journey[0], shift, left - em, left + wide + em);
    // La crête couvre toute la largeur du titre : des directions sans relief, mal projetées, le coupaient à la verticale.
    expect(line[0][0]).toBeLessThanOrEqual(left);
    expect(line.at(-1)![0]).toBeGreaterThanOrEqual(left + wide);
    expect(Math.max(...depths) / em).toBeLessThanOrEqual(0.38);
    expect(touched.length / depths.length).toBeGreaterThan(0.2);
    expect(touched.reduce((sum, depth) => sum + depth, 0) / touched.length / em).toBeLessThanOrEqual(HIDDEN.mean + 0.02);

    /** Plus grande hauteur du titre qui dépasse encore de la crête. */
    const showing = (stop: Stop) => {
      const line = ridge(stop, shift, left - em, left + wide + em);
      const crest = Math.max(...Array.from({ length: 80 }, (_, i) => ridgeAt(line, left + (wide * (i + 0.5)) / 80)));
      return crest - top - sunDip(stop.along) * TITLE_DROP * height;
    };
    // Juste avant la fin du coucher, il ne reste rien : la disparition vient des montagnes, sans saut.
    const last = stopAt(journey, 1, (0.297 - journey[1].along) / (journey[2].along - journey[1].along));
    expect(showing(last)).toBeLessThanOrEqual(0.1 * em);
    expect(showing(journey[0])).toBeGreaterThan(em);
  });

  it("calcule la crête d'une image en quelques millisecondes", () => {
    const { distance } = frameCamera(camera, track, { stop: journey[0], turn: 0, tilt: 0, width: 1280, height: 800, shift: 0 });
    for (let i = 0; i < 5; i += 1) ridgeOf(camera, relief, distance, 1280, 800, 0, 1000);
    const start = performance.now();
    for (let i = 0; i < 20; i += 1) ridgeOf(camera, relief, distance, 1280, 800, 0, 1000);
    const each = (performance.now() - start) / 20;
    expect(each).toBeLessThan(20);
  });
});
