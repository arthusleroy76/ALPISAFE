import { expect, test } from "./support";

const PATH = "/fr/outils";

test("répond 200, h1 et titre distincts, canonique", async ({ page, request }) => {
  expect((await request.get(PATH)).status()).toBe(200);
  await page.goto(PATH);
  const h1 = await page.locator("h1").innerText();
  const title = await page.title();
  expect(title).not.toBe(h1);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/fr\/outils$/);
});

test("un lien par outil publié", async ({ page }) => {
  await page.goto(PATH);
  await expect(page.getByRole("article").locator("ul > li")).toHaveCount(4);
});

test("le lien vers la trace GPX mène à l'outil GPX", async ({ page }) => {
  await page.goto(PATH);
  await page.getByRole("link", { name: "Lire une trace GPX en montagne" }).click();
  await expect(page).toHaveURL(/\/fr\/outils\/gpx$/);
});

test("le fil d'Ariane d'une page outil passe par Outils", async ({ page }) => {
  await page.goto("/fr/outils/gpx");
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const breadcrumb = blocks.map((block) => JSON.parse(block)).find((data) => data["@type"] === "BreadcrumbList");
  expect(breadcrumb.itemListElement.map((item: { name: string }) => item.name)).toContain("Outils");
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
    await expect(page.getByRole("article").locator("ul > li")).toHaveCount(4);
  });
});
