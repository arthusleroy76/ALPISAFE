import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./support";

const PATH = "/fr/outils/sites-de-montagne";
const NEEDS = ["Météo", "Avalanche et neige", "Avalanches passées", "Glace et eau vive", "Récits et itinéraires", "Routes et cols", "Transports en commun", "Réglementation : faune, chasse, escalade", "Cartes", "Refuges"];

test("tous les besoins, un sommaire en ancres, un titre distinct du h1", async ({ page }) => {
  await page.goto(PATH);
  await expect(page.locator("h1")).toHaveText("Sites de montagne pour préparer une sortie");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/fr\/outils\/sites-de-montagne$/);
  await expect(page.getByRole("article").locator("h2")).toHaveText(NEEDS);
  const summary = page.getByRole("navigation", { name: "Sommaire" });
  await expect(summary.getByRole("link")).toHaveText(NEEDS);
  await summary.getByRole("link", { name: "Routes et cols" }).click();
  await expect(page).toHaveURL(/#routes$/);
  await expect(page.getByRole("heading", { name: "Routes et cols" })).toBeInViewport();
});

test("chaque site dit sa zone et ce qu'AlpiSafe en fait, et s'ouvre dans un nouvel onglet", async ({ page, network }) => {
  await page.goto(PATH);
  const site = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: "Bison Futé" }) });
  await expect(site).toContainText("Zone : France. AlpiSafe : relié.");
  const link = site.getByRole("link");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  for (const a of await page.locator(".sites li a").all()) await expect(a).toHaveAttribute("href", /^https:\/\//);
  expect(network.requests.filter((r) => /bison-fute|meteoblue|hut-reservation/.test(r.url))).toEqual([]);
});

test("le filtre par zone garde les sites de la zone et ceux qui servent partout", async ({ page }) => {
  await page.goto(PATH);
  const link = (name: string) => page.getByRole("link", { name, exact: true });
  await page.getByLabel("Zone").selectOption("suisse");
  await expect(link("CarPostal")).toBeVisible();
  await expect(link("meteoblue")).toBeVisible();
  await expect(link("Bison Futé")).toBeHidden();
  await expect(link("ÖBB")).toBeHidden();
  await expect(page.getByRole("region", { name: "Avalanches passées" })).toContainText("Aucun site de cette liste pour cette zone.");
  await page.getByLabel("Zone").selectOption("tous");
  await expect(link("Bison Futé")).toBeVisible();
  await expect(page.getByText("Aucun site de cette liste").filter({ visible: true })).toHaveCount(0);
});

test("accessible, et sans débordement à 412 et 768 px", async ({ page }) => {
  for (const width of [412, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PATH);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${width}px`).toBeLessThanOrEqual(0);
  }
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test.describe("sans JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("la liste se lit et le filtre fonctionne", async ({ page }) => {
    await page.goto(PATH);
    await expect(page.getByRole("link", { name: "Bison Futé" })).toBeVisible();
    await page.getByLabel("Zone").selectOption("italie");
    await expect(page.getByRole("link", { name: "Bison Futé" })).toBeHidden();
  });
});

test("depuis /fr/outils, un lien mène à la page", async ({ page }) => {
  await page.goto("/fr/outils");
  await page.getByRole("link", { name: "Sites de montagne pour préparer une sortie" }).click();
  await expect(page).toHaveURL(/\/fr\/outils\/sites-de-montagne$/);
});
