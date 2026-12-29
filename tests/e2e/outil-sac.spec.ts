import { expect, test } from "./support";

const PATH = "/fr/outils/sac-et-checklist";

test("répond 200, h1 et titre distincts, canonique", async ({ page, request }) => {
  expect((await request.get(PATH)).status()).toBe(200);
  await page.goto(PATH);
  const h1 = await page.locator("h1").innerText();
  const title = await page.title();
  expect(title).not.toBe(h1);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/fr\/outils\/sac-et-checklist$/);
});

test("les sections principales sont là", async ({ page }) => {
  await page.goto(PATH);
  await expect(page.locator("#sac")).toHaveText("Le sac");
  await expect(page.locator("#checklist")).toHaveText("La checklist");
  await expect(page.locator("#avalanche")).toHaveText("Le matériel d’avalanche");
  await expect(page.locator("#limites")).toHaveText("Ce qu’AlpiSafe ne fait pas");
  await expect(page.locator("#confidentialite")).toHaveText("Ce qui part de ton appareil");
  await expect(page.locator("#sources")).toHaveText("Sources et licences");
});

test("un seul bouton ouvre « Préparer une sortie »", async ({ page }) => {
  await page.goto(PATH);
  const link = page.getByRole("article").getByRole("link", { name: "Préparer une sortie" });
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute("href", "/fr/preparer");
  await link.click();
  await expect(page).toHaveURL(/\/fr\/preparer$/);
  await expect(page.getByRole("heading", { name: "Où veux-tu aller ?" })).toBeVisible();
});

test("la page dit où se trouve chaque chose et ne renvoie plus à l'ancienne carte", async ({ page }) => {
  await page.goto(PATH);
  const article = page.getByRole("article");
  await expect(article).toContainText("ouvre « Matériel » à l’étape Organisation");
  await expect(article).toContainText("raquettes, cascade de glace");
  await expect(article.locator('a[href^="/fr/carte/outils"]')).toHaveCount(0);
  await expect(article.getByRole("link", { name: "Sorties hors ligne" })).toHaveAttribute("href", "/fr/hors-ligne");
});

test("les liens vers Sources, Sécurité et GPX sont présents", async ({ page }) => {
  await page.goto(PATH);
  const article = page.getByRole("article");
  await expect(article.getByRole("link", { name: "Sources et données" })).toHaveAttribute("href", "/fr/sources");
  await expect(article.getByRole("link", { name: "Sécurité et limites" })).toHaveAttribute("href", "/fr/securite");
  await expect(article.getByRole("link", { name: "Lire une trace GPX" })).toHaveAttribute("href", "/fr/outils/gpx");
});

test("la section checklist renvoie vers les listes publiées du CAS et de la FFRandonnée", async ({ page }) => {
  await page.goto(PATH);
  const section = page.locator("section", { has: page.locator("#checklist") });
  await expect(section.locator('a[href*="sac-cas.ch"]')).toHaveCount(1);
  await expect(section.locator('a[href*="ffrandonnee.fr"]')).toHaveCount(1);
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
    await expect(page.locator("#sac")).toBeVisible();
    await expect(page.locator("#checklist")).toBeVisible();
    await expect(page.locator("#avalanche")).toBeVisible();
    await expect(page.locator("#limites")).toBeVisible();
    await expect(page.locator("#confidentialite")).toBeVisible();
    await expect(page.locator("#sources")).toBeVisible();
  });
});
