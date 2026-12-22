import type { Page } from "@playwright/test";
import { center, expect, openFold, openMap, openSearch, readCenter, seeWholeArc, test, visibleCenter, type Network } from "./support";

const points = (page: Page) => page.getByRole("list", { name: "Points du tracé" }).getByRole("listitem");
const reliefTiles = (network: Network) => network.requests.filter((r) => r.url.includes("tiles.mapterhorn.com") && /\/12\/\d+\/\d+\.webp/.test(r.url));

const tapMap = async (page: Page, dx: number, dy: number) => {
  const { x, y } = await visibleCenter(page);
  await page.mouse.click(x + dx, y + dy);
};

/** Un tracé de quelques kilomètres : la carte est d'abord rapprochée. */
async function drawNearby(page: Page) {
  await openMap(page);
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Écrins/ }).click();
  await expect.poll(async () => (await readCenter(page)).zoom).toBeGreaterThan(9);
  await expect(center(page)).toContainText("44.9200, 6.3300");
  await page.getByRole("tab", { name: "Sortie" }).click();
  await page.getByRole("button", { name: "Tracer à la main" }).click();
  await tapMap(page, -60, 20);
  await tapMap(page, 40, -30);
  await expect(points(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Terminer le tracé" }).click();
  await expect(page.getByRole("heading", { name: "Tracé à la main" })).toBeVisible();
}

test("les altitudes du relief s'ajoutent à la demande, sont dites du relief, et rien d'autre ne part", async ({ page, network }) => {
  await drawNearby(page);
  const add = page.getByRole("button", { name: "Ajouter les altitudes du relief" });
  await expect(add).toBeVisible();
  await expect(page.getByText("jamais ton tracé", { exact: false })).toBeVisible();
  await openFold(page, "Raideur et altitudes");
  await expect(page.getByText("Absentes")).toBeVisible();
  const before = reliefTiles(network).length;

  await add.click();
  await expect(page.getByText("Altitudes du modèle de relief ajoutées", { exact: false })).toBeVisible();
  expect(reliefTiles(network).length).toBeGreaterThan(before);
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
  // Le fournisseur reçoit des coordonnées de tuiles, jamais celles du tracé.
  expect(reliefTiles(network).every((r) => !/lat|lon|gpx/i.test(new URL(r.url).search))).toBe(true);

  await expect(page.getByText("1 500 m à 1 500 m", { exact: false })).toBeVisible();
  await expect(page.getByText("du relief", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("slider")).toBeVisible();
  await expect(page.getByText("ce ne sont pas des mesures", { exact: false })).toBeVisible();
  // Le tracé n'est plus repris point par point, et le bouton ne revient pas.
  await expect(page.getByRole("button", { name: "Reprendre ce tracé" })).toHaveCount(0);
  await expect(add).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/\bprêt|sûre?\b|complet|\bOK\b|tout est bon|feu vert/i);
});

test("relief injoignable : c'est dit, le tracé reste tel quel et on peut réessayer", async ({ page, network }) => {
  await drawNearby(page);
  network.down.add("terrain");
  await page.getByRole("button", { name: "Ajouter les altitudes du relief" }).click();
  await expect(page.getByRole("tabpanel").getByRole("alert")).toContainText("Altitude introuvable");
  await openFold(page, "Raideur et altitudes");
  await expect(page.getByText("Absentes")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reprendre ce tracé" })).toBeVisible();
  network.down.delete("terrain");
  await page.getByRole("button", { name: "Ajouter les altitudes du relief" }).click();
  await expect(page.getByText("Altitudes du modèle de relief ajoutées", { exact: false })).toBeVisible();
});

test("un tracé trop large pour être lu d'un coup le dit, sans rien demander", async ({ page, network }) => {
  await openMap(page);
  await seeWholeArc(page);
  await page.getByRole("tab", { name: "Sortie" }).click();
  await page.getByRole("button", { name: "Tracer à la main" }).click();
  // Carte en fenêtre : les points restent loin des commandes de zoom, à droite.
  await tapMap(page, -150, 20);
  await tapMap(page, 110, 60);
  await page.getByRole("button", { name: "Terminer le tracé" }).click();
  const before = reliefTiles(network).length;
  await page.getByRole("button", { name: "Ajouter les altitudes du relief" }).click();
  await expect(page.getByRole("tabpanel").getByRole("alert")).toContainText("trop de tuiles");
  expect(reliefTiles(network).length).toBe(before);
});

test("une trace importée ne propose pas d'altitudes du relief", async ({ page }) => {
  await openMap(page);
  await page.locator('input[type="file"]').first().setInputFiles("tests/fixtures/sans-altitude-fictif.gpx");
  await expect(page.getByTestId("stat-distance")).toBeAttached();
  await expect(page.getByRole("button", { name: "Ajouter les altitudes du relief" })).toHaveCount(0);
});
