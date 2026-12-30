import type { Page } from "@playwright/test";
import { expect, test } from "./support";

/** Le point qui marque l'entrée courante du menu : au-dessus d'elle, et il saute d'une entrée à l'autre. */
const dot = (page: Page) => page.locator(".nav-dot");
const current = (page: Page) => page.locator('.site-header nav a[aria-current="page"]');
const go = (page: Page, name: string) => page.locator(".site-header nav").getByRole("link", { name, exact: true }).click();
/** Écart entre le centre du point et celui de l'entrée courante, et hauteur du point dans elle. */
const gap = (page: Page) => page.evaluate(() => {
  const point = document.querySelector(".nav-dot")!.getBoundingClientRect();
  const entry = document.querySelector('.site-header nav a[aria-current="page"]')!.getBoundingClientRect();
  return { x: Math.abs(point.x + point.width / 2 - entry.x - entry.width / 2), rise: point.y + point.height / 2 - entry.y, size: point.width };
});
const settled = async (page: Page) => {
  await expect(dot(page)).toBeVisible();
  await expect.poll(async () => (await gap(page)).x).toBeLessThan(1);
  // Bien placé, il s'écrase encore un instant à l'atterrissage : sa taille se lit après.
  await expect.poll(() => dot(page).evaluate((el) => el.getAnimations().length)).toBe(0);
  const { rise, size } = await gap(page);
  expect(size).toBeGreaterThanOrEqual(6);
  expect(size).toBeLessThanOrEqual(8);
  expect(rise, "au-dessus du libellé").toBeGreaterThanOrEqual(0);
  expect(rise).toBeLessThanOrEqual(8);
};
/** Note les animations lancées sur le point, sans dépendre de la vitesse de la machine. */
const watch = (page: Page) => page.addInitScript(() => {
  const seen: { duration: number; frames: string[] }[] = [];
  Object.assign(window, { hops: seen });
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (frames, options) {
    if (this.classList.contains("nav-dot")) seen.push({ duration: (options as KeyframeAnimationOptions).duration as number, frames: (frames as Keyframe[]).map((f) => String(f.transform)) });
    return animate.call(this, frames, options);
  };
});
const hops = (page: Page) => page.evaluate(() => (window as unknown as { hops: { duration: number; frames: string[] }[] }).hops);

test("le point se pose au-dessus de l'entrée courante, sans trait sous le libellé", async ({ page }) => {
  await watch(page);
  await page.goto("/fr/meteo");
  await settled(page);
  expect(await current(page).evaluate((el) => getComputedStyle(el, "::after").content)).toBe("none");
  expect(await hops(page), "au premier rendu, aucune animation").toEqual([]);
});

test("au changement de page, le même point saute, y compris vers le menu « Informations »", async ({ page }) => {
  await watch(page);
  await page.goto("/fr/meteo");
  await settled(page);
  await dot(page).evaluate((el) => { el.dataset.same = "oui"; });
  await go(page, "Marketplace");
  await expect(page).toHaveURL(/marketplace$/);
  await expect.poll(async () => (await hops(page)).length).toBe(1);
  const [hop] = await hops(page);
  expect(hop.duration).toBeGreaterThanOrEqual(450);
  expect(hop.duration).toBeLessThanOrEqual(600);
  const heights = hop.frames.map((f) => Number(/, (-?[\d.]+)px\)/.exec(f)![1]));
  expect(Math.min(...heights), "trajectoire en cloche").toBeLessThan(heights[0] - 8);
  await settled(page);
  await go(page, "Sources");
  await expect(page).toHaveURL(/sources$/);
  await expect.poll(async () => (await hops(page)).length).toBe(2);
  await settled(page);
  await expect(dot(page)).toHaveAttribute("data-same", "oui");
});

test("l'accueil n'a pas d'entrée courante : pas de point", async ({ page }) => {
  await page.goto("/fr/meteo");
  await settled(page);
  await page.locator(".wordmark").click();
  await expect(page).toHaveURL(/\/fr$/);
  await expect(dot(page)).toBeHidden();
});

test("il suit la fenêtre qui change de largeur, téléphone compris, sans sauter", async ({ page }) => {
  await watch(page);
  await page.goto("/fr/marketplace");
  await settled(page);
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await settled(page);
  }
  expect(await hops(page)).toEqual([]);
});

test("« réduire les animations » : il se pose directement", async ({ page }) => {
  await watch(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/fr/meteo");
  await settled(page);
  await go(page, "Marketplace");
  await expect(page).toHaveURL(/marketplace$/);
  await settled(page);
  expect(await hops(page)).toEqual([]);
});

test("en contraste forcé, le point reste visible", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/fr/meteo");
  await settled(page);
  const [point, page_] = await page.evaluate(() => [getComputedStyle(document.querySelector(".nav-dot")!).backgroundColor, getComputedStyle(document.body).backgroundColor]);
  expect(point).not.toBe(page_);
});

test("l'entrée courante se dit aussi par sa graisse, sans décaler ses voisines", async ({ page }) => {
  await page.goto("/fr/meteo");
  await expect(current(page)).toHaveText("Météo");
  const stroke = (name: string) => page.locator(".site-header nav").getByRole("link", { name, exact: true }).evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue("-webkit-text-stroke-width")));
  expect(await stroke("Météo")).toBeGreaterThan(0);
  expect(await stroke("Marketplace")).toBe(0);
  const before = (await page.locator(".nav-main").getByRole("link", { name: "Marketplace" }).boundingBox())!.x;
  await current(page).evaluate((el) => el.removeAttribute("aria-current"));
  expect((await page.locator(".nav-main").getByRole("link", { name: "Marketplace" }).boundingBox())!.x).toBe(before);
});

test.describe("sans JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("aucun point, les entrées restent là", async ({ page }) => {
    await page.goto("/fr/meteo");
    await expect(dot(page)).toBeHidden();
    await expect(page.locator(".nav-main a")).toHaveCount(5);
  });
});

test("fenêtre rétrécie : le point resté à son ancienne place n'élargit pas la page", async ({ page }) => {
  // Une machine lente : la page est lue avant que le point soit reposé.
  await page.addInitScript(() => {
    window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/fr/refuges");
  await expect(page.locator(".nav-dot")).toBeVisible();
  await page.setViewportSize({ width: 375, height: 800 });
  expect(await page.locator(".nav-dot").evaluate((dot) => dot.getBoundingClientRect().left)).toBeGreaterThan(375);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
