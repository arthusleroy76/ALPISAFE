import type { Page } from "@playwright/test";
import { expect, test } from "./support";

/** L’arrivée sur les pages Météo : les mêmes parcours sur ordinateur et sur téléphone. */
const PAGES = [
  ["/fr/meteo", "Météo en montagne"],
  ["/fr/meteo/avalanche", "Bulletins d’avalanche"],
  ["/fr/meteo/retours", "Retours de sorties"],
  ["/fr/meteo/webcams", "Webcams de montagne"],
  ["/fr/meteo/cartes", "Cartes météo"],
] as const;

const footer = (page: Page) => page.getByRole("navigation", { name: "Pages du site" });
const categories = (page: Page) => page.getByRole("navigation", { name: "Catégories météo" });
const scrolled = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

/** Sans React, un lien recharge le document et la page s’ouvre en haut de toute façon : le parcours ne prouverait rien. */
async function visit(page: Page, path: string) {
  await page.goto(path);
  await expect.poll(() => footer(page).getByRole("link").first().evaluate((link) => Object.keys(link).some((key) => key.startsWith("__reactProps")))).toBe(true);
}

async function scrollDown(page: Page, to: number) {
  await page.evaluate((top) => window.scrollTo(0, top), to);
  await expect.poll(() => scrolled(page)).toBe(to);
}

async function expectTop(page: Page, title: string) {
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeInViewport({ ratio: 1 });
  expect(await scrolled(page)).toBe(0);
}

export function meteoArrivalScenarios() {
  for (const [path, title] of PAGES) {
    test(`${path} s’ouvre en haut depuis une page défilée`, async ({ page }) => {
      await visit(page, "/fr/securite");
      await scrollDown(page, 400);
      // Aucun lien extérieur ne mène à toutes les catégories : le routeur de Next fait ce que ferait ce lien.
      await page.evaluate((to) => (window as unknown as { next: { router: { push(href: string): void } } }).next.router.push(to), path);
      await expect(page).toHaveURL(path);
      await expectTop(page, title);
    });
  }

  test("le lien du pied de page ouvre la météo en haut, Précédent rend la position", async ({ page }) => {
    await visit(page, "/fr/securite");
    const link = footer(page).getByRole("link", { name: "Météo" });
    await link.scrollIntoViewIfNeeded();
    const before = await scrolled(page);
    expect(before).toBeGreaterThan(400);
    await link.click();
    await expect(page).toHaveURL("/fr/meteo");
    await expectTop(page, "Météo en montagne");
    await page.goBack();
    await expect(page).toHaveURL("/fr/securite");
    await expect.poll(() => scrolled(page)).toBe(before);
  });

  test("Précédent rend la position sur la météo", async ({ page }) => {
    await visit(page, "/fr/meteo");
    await scrollDown(page, 300);
    // Un clic de Playwright amènerait d’abord le lien à l’écran, et changerait la position à retrouver.
    await footer(page).getByRole("link", { name: "Marketplace" }).evaluate((link: HTMLElement) => link.click());
    await expect(page).toHaveURL("/fr/marketplace");
    await page.goBack();
    await expect(page).toHaveURL("/fr/meteo");
    await expect.poll(() => scrolled(page)).toBe(300);
  });

  test("changer de catégorie ne fait pas sauter la page", async ({ page }) => {
    await visit(page, "/fr/meteo");
    await scrollDown(page, 200);
    const place = () => categories(page).evaluate((nav) => Math.round(nav.getBoundingClientRect().top));
    const before = await place();
    await categories(page).getByRole("link", { name: "Retours" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Retours de sorties" })).toBeAttached();
    // La position dans le document, elle, peut bouger : au téléphone, la phrase sous le titre passe sur deux lignes.
    expect(await place()).toBe(before);
  });
}
