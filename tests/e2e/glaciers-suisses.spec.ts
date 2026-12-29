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
  // Chaque fichier est demandé par la page (pour dire l'attente et la panne), puis par la carte.
  await expect.poll(() => contours(network, "1973").length).toBe(2);
  await expect.poll(() => contours(network, "2023").length).toBe(2);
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
  await expect.poll(() => contours(network).length).toBe(4);
  const box = page.getByRole("checkbox", { name: YEAR_1973 });
  await box.uncheck();
  await expect(page.getByRole("checkbox", { name: YEAR_2023 })).toBeChecked();
  await box.check();
  await expect.poll(() => contours(network, "1973").length).toBe(4);
});

const EMPTY = { type: "FeatureCollection", features: [] };

/** Le fichier de 1973 répond 500 tant que `up()` n'est pas appelé ; `calls()` compte les demandes. */
async function breakContours(page: Page) {
  let down = true;
  let calls = 0;
  await page.route("**/data/climat/suisse-1973.geojson", (route) => {
    calls += 1;
    return down ? route.fulfill({ status: 500, body: "" }) : route.fulfill({ json: EMPTY });
  });
  return { up: () => void (down = false), calls: () => calls };
}
const contourAlert = (page: Page) => page.getByRole("status").filter({ hasText: "contours de 1973 ne se chargent pas" });

test("un fichier de contours en panne est dit, et recocher le redemande", async ({ page }) => {
  const file = await breakContours(page);
  await showMap(page);
  await expect(contourAlert(page)).toBeVisible();
  expect(file.calls()).toBe(1);
  file.up();
  const box = page.getByRole("checkbox", { name: YEAR_1973 });
  await box.uncheck();
  await expect(contourAlert(page)).toHaveCount(0);
  await box.check();
  await expect.poll(file.calls).toBe(3);
  await expect(contourAlert(page)).toHaveCount(0);
});

test("revenir sur la page après une panne redemande le fichier et oublie le message", async ({ page }) => {
  const file = await breakContours(page);
  await showMap(page);
  await expect(contourAlert(page)).toBeVisible();
  file.up();
  await page.locator("section", { has: page.locator("#sources") }).getByRole("link", { name: "Sources et données" }).click();
  await expect(page).toHaveURL(/\/fr\/sources$/);
  await page.goBack();
  await expect(map(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await expect.poll(file.calls).toBe(3);
  await expect(contourAlert(page)).toHaveCount(0);
});

test("tant que les contours arrivent, un texte le dit", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/data/climat/suisse-*.geojson", async (route) => {
    await held;
    await route.fulfill({ json: EMPTY });
  });
  await showMap(page);
  const waiting = page.getByRole("status").filter({ hasText: "Chargement des contours" });
  await expect(waiting).toBeVisible();
  release();
  await expect(waiting).toHaveCount(0);
});

test("fond en panne : un texte, et Réessayer redemande les tuiles", async ({ page }) => {
  let down = true;
  let calls = 0;
  await page.route("https://tiles.openfreemap.org/planet/test/**", (route) => {
    calls += 1;
    return route.fulfill({ status: down ? 500 : 200, headers: { "access-control-allow-origin": "*" }, contentType: "application/x-protobuf", body: "" });
  });
  await showMap(page);
  const notice = page.getByRole("status").filter({ hasText: "fond de carte ne répond pas" });
  await expect(notice).toBeVisible();
  // La vue de départ finit de se cadrer : les demandes s'arrêtent avant le nouvel essai.
  await page.waitForTimeout(2000);
  down = false;
  const before = calls;
  await notice.getByRole("button", { name: "Réessayer" }).click();
  await expect.poll(() => calls).toBeGreaterThan(before);
  await expect(notice).toHaveCount(0);
});

test.describe("code de la carte", () => {
  test.use({ serviceWorkers: "block" });

  /** Retient le code demandé après le chargement de la page, puis le refuse ou le laisse passer. */
  async function holdCode(page: Page) {
    await page.goto(PATH);
    await expect(show(page)).toBeEnabled();
    await page.waitForLoadState("networkidle");
    let decide: (pass: boolean) => void = () => {};
    const decided = new Promise<boolean>((resolve) => (decide = resolve));
    await page.route("**/_next/static/**", async (route) => ((await decided) ? route.fallback() : route.abort()));
    return decide;
  }

  test("en panne : un texte, et le bouton garde le clavier", async ({ page }) => {
    const decide = await holdCode(page);
    await show(page).press("Enter");
    const button = page.locator("#carte button");
    await expect(button).toBeFocused();
    decide(false);
    await expect(page.getByRole("alert").filter({ hasText: "La carte ne se charge pas" })).toBeVisible();
    await expect(button).toBeFocused();
    await page.unroute("**/_next/static/**");
    await button.press("Enter");
    await expect(map(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  });

  test("arrivé tard, il ne reprend pas le clavier parti ailleurs", async ({ page }) => {
    const decide = await holdCode(page);
    await show(page).press("Enter");
    const elsewhere = page.getByRole("link", { name: "Le tableau", exact: true });
    await elsewhere.focus();
    decide(true);
    await expect(map(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
    await expect(elsewhere).toBeFocused();
  });
});

test("choisir un glacier du tableau ouvre la carte et la cadre dessus", async ({ page }) => {
  await page.goto(PATH);
  await page.getByRole("button", { name: "Vadret da Morteratsch", exact: true }).press("Enter");
  await expect(map(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await expect.poll(async () => Number(await map(page).getAttribute("data-zoom"))).toBeGreaterThan(10);
  await expect(map(page)).toHaveAttribute("data-center", /^46\.\d+, 9\.9/);
  await expect(map(page)).toBeInViewport();
  await expect(page.getByRole("group", { name: "Carte des contours" })).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Glacier choisi : Vadret da Morteratsch" })).toBeVisible();
  await page.getByRole("button", { name: "Retour à sa ligne du tableau" }).press("Enter");
  const row = page.getByRole("button", { name: "Vadret da Morteratsch", exact: true });
  await expect(row).toBeFocused();
  await expect(row).toBeInViewport();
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
  await expect(page.getByText("La carte ne s’affiche pas sur cet appareil")).toContainText("156 glaciers dont le front est mesuré");
  await expect(page.locator("table tbody tr")).toHaveCount(156);
});

test("plus aucun lien vers l'ancienne carte", async ({ page }) => {
  await page.goto(PATH);
  await expect(page.locator('main a[href^="/fr/carte/outils"], .page a[href^="/fr/carte/outils"]')).toHaveCount(0);
  await expect(page.getByRole("link", { name: "La carte", exact: true })).toHaveAttribute("href", "#carte");
});
