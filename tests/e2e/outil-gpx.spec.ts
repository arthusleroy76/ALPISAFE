import { expect, test } from "./support";

const PATH = "/fr/outils/gpx";

test("répond 200, h1 et titre distincts, canonique", async ({ page, request }) => {
  expect((await request.get(PATH)).status()).toBe(200);
  await page.goto(PATH);
  const h1 = await page.locator("h1").innerText();
  const title = await page.title();
  expect(title).not.toBe(h1);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/fr\/outils\/gpx$/);
});

test("les sections principales sont là", async ({ page }) => {
  await page.goto(PATH);
  await expect(page.locator("#lecture")).toHaveText("Ce qu’AlpiSafe lit sur ta trace");
  await expect(page.locator("#confidentialite")).toHaveText("Ce qui part, et ce qui reste");
  await expect(page.locator("#limites")).toHaveText("Formats et limites");
  await expect(page.locator("section", { has: page.locator("#limites") })).toContainText("10 Mo");
});

test("un seul bouton d'import, qui mène à Préparer ; plus de chemin vers l'ancienne carte", async ({ page }) => {
  await page.goto(PATH);
  await expect(page.locator('.page-text a[href="/fr/preparer"]')).toHaveCount(1);
  await expect(page.locator('a[href^="/fr/carte/outils"]')).toHaveCount(0);
  await page.getByRole("link", { name: "Importer ma trace" }).click();
  await expect(page).toHaveURL(/\/fr\/preparer$/);
  await expect(page.getByText("Importer un GPX")).toBeVisible();
});

test("à 375 px de large, la page ne déborde pas", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto(PATH);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test.describe("sans JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("le texte reste lisible", async ({ page }) => {
    await page.goto(PATH);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("#lecture")).toBeVisible();
    await expect(page.locator("#confidentialite")).toBeVisible();
    await expect(page.locator("#limites")).toBeVisible();
  });
});
