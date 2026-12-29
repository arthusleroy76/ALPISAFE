import { expect, test } from "./support";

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
  await expect(page.locator("#limites")).toHaveText("Ce que le catalogue ne dit pas");
  await expect(page.locator("#confidentialite")).toHaveText("Ce qui part de ton appareil");
  await expect(page.locator("#sources")).toHaveText("Sources et licences");
});

test("le bouton ouvre Refuges & Abris, seul lien de la page vers le catalogue, et rien ne mène à l’ancienne carte", async ({ page }) => {
  await page.goto(PATH);
  const article = page.getByRole("article");
  await expect(article.locator('a[href="/fr/refuges"]')).toHaveCount(1);
  await expect(article.locator('a[href^="/fr/carte"]')).toHaveCount(0);
  await article.getByRole("link", { name: "Chercher un refuge" }).click();
  await expect(page).toHaveURL(/\/fr\/refuges$/);
  await expect(page.getByRole("searchbox", { name: "Chercher un refuge ou un abri" })).toBeVisible({ timeout: 30_000 });
});

test("les liens vers Sources, Sécurité et GPX sont présents", async ({ page }) => {
  await page.goto(PATH);
  const article = page.getByRole("article");
  await expect(article.getByRole("link", { name: "Sources et données" })).toHaveAttribute("href", "/fr/sources");
  await expect(article.getByRole("link", { name: "Sécurité et limites" })).toHaveAttribute("href", "/fr/securite");
  await expect(article.getByRole("link", { name: "Lire une trace GPX" })).toHaveAttribute("href", "/fr/outils/gpx");
});

test("la page dit d’où viennent les fiches, sans rien garantir", async ({ page }) => {
  await page.goto(PATH);
  const article = page.getByRole("article");
  await expect(article).toContainText("OpenStreetMap");
  await expect(article).toContainText("Une liste vide ne prouve pas");
  await expect(article).not.toContainText("Lieux et couches");
  const sources = page.locator("section", { has: page.locator("#sources") });
  await expect(sources).toContainText("ODbL");
  await expect(sources).toContainText("IGN, BD TOPO");
  await expect(sources).not.toContainText("CC BY-SA");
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
