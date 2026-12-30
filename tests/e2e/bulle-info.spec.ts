import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openMap, test } from "./support";

const tip = (page: Page) => page.getByRole("button", { name: "Ce qui part, et ce qui reste : plus d’infos" });
const bubble = (page: Page) => page.locator(".info-bubble").filter({ hasText: "ne l'envoie nulle part" }).first();

test("(i) : Entrée ouvre la bulle, Échap la ferme et rend le focus au bouton", async ({ page }) => {
  await openMap(page);
  await tip(page).focus();
  await expect(tip(page)).toHaveAttribute("aria-expanded", "false");
  await expect(bubble(page)).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(tip(page)).toHaveAttribute("aria-expanded", "true");
  await expect(bubble(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(bubble(page)).toBeHidden();
  await expect(tip(page)).toHaveAttribute("aria-expanded", "false");
  await expect(tip(page)).toBeFocused();
});

test("(i) : un second clic ou un clic ailleurs ferme la bulle", async ({ page }) => {
  await openMap(page);
  // Le bouton est sous la recherche et les massifs : on l'amène dans la fenêtre avant de cliquer.
  await tip(page).scrollIntoViewIfNeeded();
  await tip(page).click();
  await expect(bubble(page)).toBeVisible();
  await tip(page).click();
  await expect(bubble(page)).toBeHidden();
  await tip(page).click();
  await expect(bubble(page)).toBeVisible();
  await page.getByRole("heading", { level: 1 }).click({ force: true });
  await expect(bubble(page)).toBeHidden();
});

test("(i) : la fin d'un défilement antérieur au clic laisse la bulle ouverte, le suivant la ferme", async ({ page }) => {
  await openMap(page);
  // Le navigateur annonce un défilement à l'image suivante : ici après l'ouverture, alors que le bouton ne bouge plus.
  await tip(page).evaluate(async (button: HTMLElement) => {
    const announced = new Promise((resolve) => window.addEventListener("scroll", resolve, { capture: true, once: true }));
    button.scrollIntoView({ block: "center" });
    button.click();
    await announced;
  });
  await expect(tip(page)).toHaveAttribute("aria-expanded", "true");
  await page.waitForTimeout(300);
  await expect(bubble(page)).toBeVisible();
  await page.locator(".panel-content").evaluate((panel) => panel.scrollBy(0, -40));
  await expect(bubble(page)).toBeHidden();
});

test("(i) : cible de 44 px, bulle près du bouton, texte de 22 rem au plus", async ({ page }) => {
  await openMap(page);
  await tip(page).scrollIntoViewIfNeeded();
  const target = (await tip(page).boundingBox())!;
  expect(target.width).toBeGreaterThanOrEqual(44);
  expect(target.height).toBeGreaterThanOrEqual(44);
  await tip(page).click();
  const box = (await bubble(page).boundingBox())!;
  // Le clic a pu faire défiler le panneau jusqu'au bouton : sa place se relit après.
  const size = await tip(page).boundingBox();
  expect(box.width).toBeLessThanOrEqual(22 * 16 + 1);
  // Sous le bouton, ou au-dessus quand il est dans la moitié basse de la fenêtre.
  expect(Math.min(Math.abs(box.y - (size!.y + size!.height)), Math.abs(box.y + box.height - size!.y))).toBeLessThan(24);
  expect(await bubble(page).evaluate((node) => getComputedStyle(node).fontSize)).toBe(`${0.88 * 16}px`);
});

test("(i) : à 375 px, la bulle reste entière dans la fenêtre", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openMap(page);
  await tip(page).scrollIntoViewIfNeeded();
  await tip(page).click();
  const box = (await bubble(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(375);
  expect(box.y + box.height).toBeLessThanOrEqual(812);
});

test("(i) : le texte reste dans le DOM, relié au bouton", async ({ page }) => {
  await openMap(page);
  const id = await tip(page).getAttribute("aria-controls");
  expect(id).toBeTruthy();
  await expect(page.locator(`[id="${id}"]`)).toContainText("ne l'envoie nulle part");
});

test("(i) : aucune violation d'accessibilité bulle fermée puis ouverte", async ({ page }) => {
  await openMap(page);
  const closed = await new AxeBuilder({ page }).include(".panel").analyze();
  expect(closed.violations.map((v) => v.id)).toEqual([]);
  await tip(page).click();
  const opened = await new AxeBuilder({ page }).analyze();
  expect(opened.violations.map((v) => v.id)).toEqual([]);
});
