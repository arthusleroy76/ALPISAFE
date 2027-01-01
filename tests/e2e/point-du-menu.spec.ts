import type { Page } from "@playwright/test";
import { expect, test } from "./support";

/** Le point qui marque l'entrée courante du menu : à gauche d'elle, et il saute d'une entrée à l'autre. */
const dot = (page: Page) => page.locator(".nav-dot");
const current = (page: Page) => page.locator('.site-header nav a[aria-current="page"]');
const go = (page: Page, name: string) => page.locator(".site-header nav").getByRole("link", { name, exact: true }).click();
/** Écart entre le bord droit du point et le libellé courant, et entre leurs milieux en hauteur. */
const gap = (page: Page) => page.evaluate(() => {
  const point = document.querySelector(".nav-dot")!.getBoundingClientRect();
  const entry = document.querySelector('.site-header nav a[aria-current="page"]')!;
  const label = document.createRange();
  label.selectNodeContents(entry);
  const box = entry.getBoundingClientRect();
  return { x: label.getBoundingClientRect().left - point.right, y: Math.abs(point.y + point.height / 2 - box.y - box.height / 2), size: point.width };
});
const settled = async (page: Page) => {
  await expect(dot(page)).toBeVisible();
  // Bien placé, il s'écrase et rebondit encore un instant, et les libellés glissent : tout se lit après.
  await expect.poll(async () => Math.abs((await gap(page)).x - 5)).toBeLessThan(1);
  await expect.poll(() => page.locator(".site-header").evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length)).toBe(0);
  const { x, y, size } = await gap(page);
  expect(Math.abs(x - 5), "à 5 px du libellé").toBeLessThan(1);
  expect(y, "à mi-hauteur du libellé").toBeLessThan(1);
  expect(size).toBeCloseTo(8, 0);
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

test("le point se pose à gauche de l'entrée courante, sans trait sous le libellé", async ({ page }) => {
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
  expect(hop.duration).toBeGreaterThanOrEqual(650);
  expect(hop.duration).toBeLessThanOrEqual(800);
  const heights = hop.frames.map((f) => Number(/, (-?[\d.]+)px\)/.exec(f)![1]));
  expect(Math.min(...heights), "trajectoire en cloche").toBeLessThan(heights[0] - 15);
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

test("l'entrée courante se dit aussi par sa graisse", async ({ page }) => {
  await page.goto("/fr/meteo");
  await expect(current(page)).toHaveText("Météo");
  const stroke = (name: string) => page.locator(".site-header nav").getByRole("link", { name, exact: true }).evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue("-webkit-text-stroke-width")));
  expect(await stroke("Météo")).toBeGreaterThan(0);
  expect(await stroke("Marketplace")).toBe(0);
});

test("les libellés glissent pour faire place au point", async ({ page }) => {
  await page.addInitScript(() => {
    const slides: { label: string; from: string }[] = [];
    Object.assign(window, { slides });
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const [first] = frames as Keyframe[];
      if (this.matches(".site-header nav a")) slides.push({ label: this.textContent!, from: String(first.translate) });
      return animate.call(this, frames, options);
    };
  });
  await page.goto("/fr/meteo");
  await settled(page);
  const slides = () => page.evaluate(() => (window as unknown as { slides: { label: string; from: string }[] }).slides);
  expect(await slides(), "rien ne bouge au chargement").toEqual([]);
  await go(page, "Marketplace");
  await expect(page).toHaveURL(/marketplace$/);
  await settled(page);
  // « Météo » rend les 13 px du point : son libellé et le suivant reculent d'autant, le reste du menu ne bouge pas.
  expect(await slides()).toEqual(["Météo", "Refuges & Abris"].map((label) => ({ label, from: "13px" })));
});

test("à 320 px, aucun libellé n'est coupé, quelle que soit l'entrée courante", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ["carte", "meteo", "marketplace", "securite"]) {
    await page.goto(`/fr/${path}`);
    await settled(page);
    const ends = await page.locator(".site-header nav a").evaluateAll((links) => links.flatMap((a) => { const box = a.getBoundingClientRect(); return [box.left, box.right]; }));
    expect(Math.min(...ends)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ends)).toBeLessThanOrEqual(320);
  }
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
