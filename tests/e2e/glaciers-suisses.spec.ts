import { expect, test } from "./support";

const PATH = "/fr/climat/glaciers-suisses";

test("répond 200, h1 et titre distincts, canonique", async ({ page, request }) => {
  expect((await request.get(PATH)).status()).toBe(200);
  await page.goto(PATH);
  const h1 = await page.locator("h1").innerText();
  const title = await page.title();
  expect(title).not.toBe(h1);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/fr\/climat\/glaciers-suisses$/);
});

test("le tableau liste les 156 glaciers, le recul le plus fort en premier", async ({ page }) => {
  await page.goto(PATH);
  const rows = page.locator("table tbody tr");
  await expect(rows).toHaveCount(156);
  // Première colonne chiffrée : « −… m, AAAA-AAAA ». Le premier total doit être le plus négatif de la colonne.
  const toMeters = (text: string) => Number(text.replace(/[^\d−-]/g, "").replace("−", "-"));
  const totals = (await page.locator("table tbody tr td:first-of-type").allTextContents()).map(toMeters);
  expect(Math.min(...totals)).toBe(totals[0]);
});

test("Vadret da Morteratsch : 1878, redécoupé", async ({ page }) => {
  await page.goto(PATH);
  const row = page.locator("table tbody tr", { hasText: "Vadret da Morteratsch" });
  await expect(row).toContainText("1878");
  await expect(row).toContainText("redécoupé");
});

test("les sources citent la variation de longueur GLAMOS", async ({ page }) => {
  await page.goto(PATH);
  const sources = page.locator("section", { has: page.locator("#sources") });
  await expect(sources).toContainText("Swiss Glacier Length Change");
});

test("à 375 px de large, la page ne déborde pas, seul le tableau défile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto(PATH);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const scroll = page.locator(".table-scroll");
  await expect(scroll).toHaveAttribute("tabindex", "0");
  expect(await scroll.evaluate((el) => el.scrollWidth)).toBeGreaterThan(await scroll.evaluate((el) => el.clientWidth));
});

// Le sitemap reste vide tant que l'indexation n'est pas ouverte (voir pages.spec.ts) : la présence de cette page
// dans `PUBLIC_PATHS` est vérifiée côté unitaire (`src/shared/tests/seo.test.ts`), pas ici.

test.describe("sans JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("le texte et le tableau restent lisibles", async ({ page }) => {
    await page.goto(PATH);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("table tbody tr")).toHaveCount(156);
  });
});
