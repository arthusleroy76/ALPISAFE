import type { Page } from "@playwright/test";
import { expect, openMap, test, type Network } from "./support";

const aloftRequests = (network: Network) =>
  network.requests.filter((r) => r.url.includes("api.open-meteo.com/v1/forecast") && new URL(r.url).searchParams.get("hourly")!.includes("snowfall_height"));
const aloftButton = (page: Page) => page.getByRole("button", { name: "Voir les nuages, l’orage et le vent en altitude" });
const aloftTable = (page: Page) => page.getByRole("table", { name: /Nuages, pluie ou neige, soleil, orage et vent libre/ });

async function openBlock(page: Page) {
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await page.getByRole("button", { name: "Demander la prévision" }).click();
  await expect(page.getByRole("heading", { name: "À approfondir" })).toBeVisible();
  await page.locator("summary", { hasText: "Nuages, orage et vent en altitude" }).click();
}

test("rien ne part avant le clic, puis une seule demande de dix variables et un tableau daté", async ({ page, network }) => {
  await openMap(page);
  await openBlock(page);
  const section = page.getByTestId("aloft");
  await expect(section.getByText("repartent chez Open-Meteo", { exact: false })).toContainText("45.5500, 6.5500");
  await page.waitForTimeout(500);
  expect(aloftRequests(network)).toEqual([]);

  await aloftButton(page).click();
  await expect(aloftTable(page)).toBeVisible();
  expect(aloftRequests(network)).toHaveLength(1);
  const sent = new URL(aloftRequests(network)[0].url).searchParams;
  expect(sent.get("hourly")!.split(",")).toHaveLength(10);
  expect(sent.get("models")).toBe("dwd_icon_seamless");

  const cells = aloftTable(page).locator("tbody tr").first().locator("td");
  await expect(cells).toHaveCount(4);
  for (const words of ["bas 20 %", "moyens 45 %", "hauts 70 %"]) await expect(cells.nth(0)).toContainText(words);
  await expect(cells.nth(1)).toContainText("35 %");
  await expect(cells.nth(1)).toContainText("limite pluie-neige à 2 350 m");
  await expect(cells.nth(2)).toContainText("30 min");
  await expect(cells.nth(2)).toContainText("CAPE 120 J/kg");
  await expect(cells.nth(3)).toContainText("NO 38 km/h");
  await expect(cells.nth(3)).toContainText("vers 3 100 m");
  for (const words of ["pas celui d’une crête", "pas une probabilité d’orage", "ne veut pas dire « pas d’orage »", "5 jours et demi", "Demandée le"]) {
    await expect(section).toContainText(words);
  }
  await expect(section).not.toContainText(/\bsûre?s?\b|feu vert|conditions idéales/i);
});

test("au-delà de ce que le modèle fournit, la limite pluie-neige reste « n. f. »", async ({ page }) => {
  await openMap(page);
  await openBlock(page);
  await aloftButton(page).click();
  const day = page.locator(".wx-report select").first();
  await day.selectOption((await day.locator("option").last().getAttribute("value"))!);
  const rain = aloftTable(page).locator("tbody tr").last().locator("td").nth(1);
  await expect(rain).toContainText("limite pluie-neige : n. f.");
  await expect(rain).toContainText("35 %");
});

test("service saturé ou coupé : message, aucun tableau", async ({ page, network }) => {
  await openMap(page);
  await openBlock(page);
  network.down.add("weather-busy");
  await aloftButton(page).click();
  await expect(page.getByTestId("aloft").getByRole("alert")).toContainText("Trop de demandes");
  await expect(aloftTable(page)).toHaveCount(0);
  network.down.delete("weather-busy");
  network.down.add("weather");
  await aloftButton(page).click();
  await expect(page.getByTestId("aloft").getByRole("alert")).toContainText("ne répond pas");
  await expect(aloftTable(page)).toHaveCount(0);
});

test("le bloc tient sur un téléphone, sans débordement de page", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openMap(page);
  await openBlock(page);
  expect((await aloftButton(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await aloftButton(page).click();
  await expect(aloftTable(page)).toBeVisible();
  const table = (await aloftTable(page).boundingBox())!;
  expect(table.x + table.width).toBeLessThanOrEqual(376);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("page Météo : le même bloc, sans carte, vidé quand on change de lieu", async ({ page, network }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/fr/meteo");
  await page.getByLabel("Ou un massif").selectOption({ label: "Vanoise" });
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await page.locator("summary", { hasText: "Nuages, orage et vent en altitude" }).click();
  await expect(aloftButton(page)).toBeVisible();
  expect(aloftRequests(network)).toEqual([]);

  await aloftButton(page).click();
  await expect(aloftTable(page)).toContainText("limite pluie-neige à 2 350 m");
  expect(aloftRequests(network)).toHaveLength(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await page.getByLabel("Ou un massif").selectOption({ label: "Écrins" });
  await expect(aloftTable(page)).toHaveCount(0);
  expect(aloftRequests(network)).toHaveLength(1);
});
