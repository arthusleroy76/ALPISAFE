import type { Page } from "@playwright/test";
import { expect, type Network, test } from "./support";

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

const YEAR_1973 = /1973 : vert, trait tireté/;
const YEAR_2023 = /2023 : cyan, trait plein/;
const show = (page: Page) => page.getByRole("button", { name: "Afficher la carte" });
const map = (page: Page) => page.locator(".glacier-carte");
const contours = (network: Network, year = "") => network.requests.filter(({ url }) => url.includes(`/data/climat/suisse-${year}`));
const background = (network: Network) => network.requests.filter(({ url }) => url.includes("openfreemap"));

async function showMap(page: Page) {
  await page.goto(PATH);
  await show(page).click();
  await expect(map(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
}

test("rien ne part avant le clic : ni carte, ni contours", async ({ page, network }) => {
  await page.goto(PATH);
  await expect(show(page)).toBeEnabled();
  await page.waitForTimeout(1000);
  expect(contours(network)).toHaveLength(0);
  expect(background(network)).toHaveLength(0);
  await expect(page.locator(".maplibregl-map")).toHaveCount(0);
});

test("au clic, les deux contours sur les Alpes suisses, avec légende, source, limites et crédits", async ({ page, network }) => {
  await showMap(page);
  await expect.poll(() => contours(network, "1973").length).toBe(1);
  await expect.poll(() => contours(network, "2023").length).toBe(1);
  await expect(page.getByRole("checkbox", { name: YEAR_1973 })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: YEAR_2023 })).toBeChecked();
  const section = page.locator("section#carte");
  await expect(section).toContainText("GLAMOS");
  await expect(section).toContainText("Contours simplifiés à 25 m");
  await expect(section).toContainText("ne dit rien du passage praticable");
  await expect(map(page).locator(".maplibregl-ctrl-attrib")).toBeVisible();
  await expect.poll(async () => Number(((await map(page).getAttribute("data-center")) ?? "").split(",")[1])).toBeGreaterThan(8);
  await expect(page.getByRole("button", { name: "Zoomer", exact: true })).toBeVisible();
});

test("masquer une année puis la remettre recharge son seul fichier", async ({ page, network }) => {
  await showMap(page);
  await expect.poll(() => contours(network).length).toBe(2);
  const box = page.getByRole("checkbox", { name: YEAR_1973 });
  await box.uncheck();
  await expect(page.getByRole("checkbox", { name: YEAR_2023 })).toBeChecked();
  await box.check();
  await expect.poll(() => contours(network, "1973").length).toBeGreaterThanOrEqual(1);
});

test("un fichier de contours en panne est dit, et recocher réessaie", async ({ page }) => {
  let down = true;
  await page.route("**/data/climat/suisse-1973.geojson", (route) =>
    down ? route.fulfill({ status: 500, body: "" }) : route.fulfill({ json: { type: "FeatureCollection", features: [] } }));
  await showMap(page);
  const alert = page.getByRole("status").filter({ hasText: "contours de 1973 ne se chargent pas" });
  await expect(alert).toBeVisible();
  down = false;
  const box = page.getByRole("checkbox", { name: YEAR_1973 });
  await box.uncheck();
  await expect(alert).toHaveCount(0);
  await box.check();
  await page.waitForTimeout(500);
  await expect(alert).toHaveCount(0);
});

test("choisir un glacier du tableau ouvre la carte et la cadre dessus", async ({ page }) => {
  await page.goto(PATH);
  await page.getByRole("button", { name: "Vadret da Morteratsch", exact: true }).press("Enter");
  await expect(map(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await expect.poll(async () => Number(await map(page).getAttribute("data-zoom"))).toBeGreaterThan(10);
  await expect(map(page)).toHaveAttribute("data-center", /^46\.\d+, 9\.9/);
  await expect(map(page)).toBeInViewport();
});

test("sans WebGL, un texte le dit et le tableau reste", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : original.call(this, type as "2d", ...(rest as []));
    } as typeof original;
  });
  await page.goto(PATH);
  await show(page).click();
  await expect(page.getByText("La carte ne s’affiche pas sur cet appareil")).toBeVisible();
  await expect(page.locator("table tbody tr")).toHaveCount(156);
});

test("plus aucun lien vers l'ancienne carte", async ({ page }) => {
  await page.goto(PATH);
  await expect(page.locator('main a[href^="/fr/carte/outils"], .page a[href^="/fr/carte/outils"]')).toHaveCount(0);
  await expect(page.getByRole("link", { name: "La carte", exact: true })).toHaveAttribute("href", "#carte");
});
