import { expect, test } from "./support";

const PATH = "/fr/outils/meteo-montagne";

test("répond 200, h1 et titre distincts, canonique", async ({ page, request }) => {
  expect((await request.get(PATH)).status()).toBe(200);
  await page.goto(PATH);
  const h1 = await page.locator("h1").innerText();
  const title = await page.title();
  expect(title).not.toBe(h1);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/fr\/outils\/meteo-montagne$/);
});

test("les sections principales sont là", async ({ page }) => {
  await page.goto(PATH);
  await expect(page.locator("#fait")).toHaveText("Ce que fait la météo d’AlpiSafe");
  await expect(page.locator("#comparer")).toHaveText("Comparer les modèles");
  await expect(page.locator("#limites")).toHaveText("Ce qu’une prévision ne dit pas");
  await expect(page.locator("#confidentialite")).toHaveText("Ce qui part de ton appareil");
  await expect(page.locator("#sources")).toHaveText("Sources et licences");
  await expect(page.locator("section", { has: page.locator("#comparer") })).toContainText("n. f.");
});

test("le bouton mène à la page Météo", async ({ page }) => {
  await page.goto(PATH);
  await page.getByRole("link", { name: "Ouvrir la météo" }).click();
  await expect(page).toHaveURL(/\/fr\/meteo$/);
});

test("les cartes animées et le radar mènent à leur page Météo", async ({ page }) => {
  await page.goto(PATH);
  await page.getByRole("article").getByRole("link", { name: "cartes météo" }).click();
  await expect(page).toHaveURL(/\/fr\/meteo\/cartes$/);
  await expect(page.getByRole("heading", { level: 1, name: "Cartes météo" })).toBeVisible();
});

test("les liens vers Sources, Sécurité et GPX sont présents", async ({ page }) => {
  await page.goto(PATH);
  const article = page.getByRole("article");
  await expect(article.getByRole("link", { name: "Sources et données" })).toHaveAttribute("href", "/fr/sources");
  await expect(article.getByRole("link", { name: "Sécurité et limites" })).toHaveAttribute("href", "/fr/securite");
  await expect(article.getByRole("link", { name: "Lire une trace GPX" })).toHaveAttribute("href", "/fr/outils/gpx");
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
    await expect(page.locator("#fait")).toBeVisible();
    await expect(page.locator("#comparer")).toBeVisible();
    await expect(page.locator("#limites")).toBeVisible();
    await expect(page.locator("#confidentialite")).toBeVisible();
    await expect(page.locator("#sources")).toBeVisible();
  });
});
