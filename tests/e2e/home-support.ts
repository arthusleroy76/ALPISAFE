import type { Page } from "@playwright/test";
import sharp from "sharp";
import { expect } from "./support";

export const scene = (page: Page) => page.locator(".accueil");
export const turn = async (page: Page) => Number(await scene(page).getAttribute("data-turn"));
/** Avancée du point rouge le long du fil, de 0 (sommet) à 1 (bout du fil). */
export const progress = async (page: Page) => Number(await scene(page).getAttribute("data-progress"));
/** Les fonctions de l'accueil, dans l'ordre : libellé et page. La première est mise en avant. */
export const ACTIONS = [
  ["Préparer une sortie", "/fr/preparer"],
  ["Explorer la carte", "/fr/carte"],
  ["Voir la météo", "/fr/meteo"],
  ["Lire le bulletin d’avalanche", "/fr/meteo/avalanche"],
  ["Trouver un refuge", "/fr/refuges"],
  ["Mes préparations", "/fr/sorties"],
] as const;
export const background = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor);
export const scrollTo = (page: Page, where: "top" | "bottom") =>
  page.evaluate((to) => window.scrollTo(0, to === "top" ? 0 : document.documentElement.scrollHeight), where);

/** Couleurs réellement affichées dans un rectangle de la fenêtre. */
export async function pixels(page: Page, clip: { x: number; y: number; width: number; height: number }) {
  const image = await page.screenshot({ clip });
  const { data, info } = await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return Array.from({ length: info.width * info.height }, (_, i) => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]]);
}

export async function openHome(page: Page) {
  await page.goto("/fr");
  await expect(scene(page)).toHaveAttribute("data-scene", "ready", { timeout: 30_000 });
}

type Counted = { alpisafeDraws?: number };

/** Compte les images réellement dessinées par la carte graphique. */
export async function watchDraws(page: Page) {
  await page.addInitScript(() => {
    const counted = window as unknown as Counted;
    counted.alpisafeDraws = 0;
    const draw = WebGL2RenderingContext.prototype.drawElements;
    WebGL2RenderingContext.prototype.drawElements = function (...args) {
      counted.alpisafeDraws = (counted.alpisafeDraws ?? 0) + 1;
      draw.apply(this, args);
    };
  });
}

export const drawCalls = (page: Page) => page.evaluate(() => (window as unknown as Counted).alpisafeDraws ?? 0);

/** Simule un navigateur qui ne sait pas dessiner en WebGL. */
export async function withoutWebgl(page: Page) {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, options?: unknown) {
      return type.startsWith("webgl") ? null : original.call(this, type, options);
    } as typeof original;
  });
}
