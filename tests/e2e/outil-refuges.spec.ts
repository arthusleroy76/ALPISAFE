import { expect, explorerShown, test } from "./support";

const PATH = "/fr/outils/refuges";

test("répond 200, h1 et titre distincts, canonique", async ({ page, request }) => {
  expect((await request.get(PATH)).status()).toBe(200);
  await page.goto(PATH);
  const h1 = await page.locator("h1").innerText();
  const title = await page.title();
  expect(title).not.toBe(h1);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/fr\/outils\/refuges$/);
});

test("les sections principales sont là", async ({ page }) => {
  await page.goto(PATH);
  await expect(page.locator("#fait")).toHaveText("Ce que fait la recherche de refuges");
  await expect(page.locator("#limites")).toHaveText("Ce que refuges.info ne dit pas");
  await expect(page.locator("#confidentialite")).toHaveText("Ce qui part de ton appareil");
  await expect(page.locator("#sources")).toHaveText("Sources et licences");
});

test("le bouton ouvre la recherche de refuges, prête à l'emploi", async ({ page }) => {
  await page.goto(PATH);
  await page.getByRole("link", { name: "Chercher un refuge" }).click();
  await expect(page).toHaveURL(/\/fr\/carte\/outils\?onglet=explorer&section=refuges$/);
  await explorerShown(page);
  await expect(page.getByRole("region", { name: "Refuges et cabanes" }).getByRole("button", { name: "Autour du centre de la carte" })).toBeVisible({ timeout: 30_000 });
});

test("la page mène aussi à Refuges & Abris, l'autre liste de refuges du site", async ({ page }) => {
  await page.goto(PATH);
  await expect(page.getByRole("article").getByRole("link", { name: /Refuges & Abris/ })).toHaveAttribute("href", "/fr/refuges");
});

test("les liens vers Sources, Sécurité et GPX sont présents", async ({ page }) => {
  await page.goto(PATH);
  const article = page.getByRole("article");
  await expect(article.getByRole("link", { name: "Sources et données" })).toHaveAttribute("href", "/fr/sources");
  await expect(article.getByRole("link", { name: "Sécurité et limites" })).toHaveAttribute("href", "/fr/securite");
  await expect(article.getByRole("link", { name: "Lire une trace GPX" })).toHaveAttribute("href", "/fr/outils/gpx");
});

test("la section sources cite la licence CC BY-SA 2.0", async ({ page }) => {
  await page.goto(PATH);
  await expect(page.locator("section", { has: page.locator("#sources") })).toContainText("CC BY-SA 2.0");
});

test("la page dit d'où vient la période d'ouverture, sans la garantir", async ({ page }) => {
  await page.goto(PATH);
  const article = page.getByRole("article");
  await expect(article).toContainText("La période d’ouverture et la réservation déclarées dans OpenStreetMap");
  await expect(page.locator("section", { has: page.locator("#sources") })).toContainText("ODbL");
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
    await expect(page.locator("#limites")).toBeVisible();
    await expect(page.locator("#confidentialite")).toBeVisible();
    await expect(page.locator("#sources")).toBeVisible();
  });
});
