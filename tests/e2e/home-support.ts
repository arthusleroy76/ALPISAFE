import type { Page } from "@playwright/test";
import { expect } from "./support";

export const scene = (page: Page) => page.locator(".accueil");
export const turn = async (page: Page) => Number(await scene(page).getAttribute("data-turn"));
export const threadDrawn = async (page: Page) => Number((await page.locator(".fil").getAttribute("data-drawn")) ?? Number.NaN);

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
