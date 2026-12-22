import type { Page } from "@playwright/test";
import { expect, importTrack, openMap, test, type Network } from "./support";

const forecasts = (network: Network) => network.requests.filter((r) => r.url.includes("api.open-meteo.com/v1/forecast"));
const grouped = (network: Network) => forecasts(network).filter((r) => new URL(r.url).searchParams.get("latitude")!.includes(","));
const compares = (network: Network) => forecasts(network).filter((r) => new URL(r.url).searchParams.get("models")!.includes(","));
const levelsButton = (page: Page) => page.getByRole("button", { name: "Voir par étage d’altitude" });
const levelsTable = (page: Page) => page.getByRole("table", { name: /à trois altitudes/ });

async function askAtCenter(page: Page) {
  await page.getByRole("tab", { name: "Météo" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await page.getByRole("button", { name: "Demander la prévision" }).click();
  await expect(page.getByRole("heading", { name: "À approfondir" })).toBeVisible();
  // La vue par étages est dans « À approfondir », repliée : la personne l'ouvre avant de la demander.
  await page.locator("summary", { hasText: "Par étages d’altitude" }).click();
}

test("sans trace : trois altitudes au-dessus du point, rien ne part avant le clic", async ({ page, network }) => {
  await openMap(page);
  await askAtCenter(page);
  const section = page.getByTestId("altitude-levels");
  await expect(section.getByText("repartent chez Open-Meteo", { exact: false })).toContainText("46.0000, 9.6000");
  await page.waitForTimeout(500);
  expect(grouped(network)).toEqual([]);

  await levelsButton(page).click();
  await expect(levelsTable(page)).toBeVisible();
  expect(grouped(network)).toHaveLength(1);
  const sent = new URL(grouped(network)[0].url).searchParams;
  expect(sent.get("elevation")).toBe("3135,3635,4135");
  expect(sent.get("latitude")).toBe("46.0000,46.0000,46.0000");
  expect(sent.get("models")).toBe("dwd_icon_seamless");

  const head = levelsTable(page).locator("thead tr");
  for (const words of ["Point choisi", "3 135 m", "Au-dessus du point", "3 635 m", "4 135 m"]) await expect(head).toContainText(words);
  const cells = levelsTable(page).locator("tbody tr").first().locator("td");
  await expect(cells.nth(0)).toContainText("−31 °C");
  await expect(cells.nth(1)).toContainText("−36 °C");
  await expect(cells.nth(2)).toContainText("0 °C à 2 200 m");
  for (const words of ["correction statistique", "pas une mesure sur une crête", "ne donne pas de limite pluie-neige", "Demandée le"]) await expect(section).toContainText(words);
  await expect(section).not.toContainText(/\bsûre?s?\b|feu vert|conditions idéales/i);
});

test("écarts entre modèles au point haut : au clic seulement, à l'altitude du point haut", async ({ page, network }) => {
  await openMap(page);
  await askAtCenter(page);
  await levelsButton(page).click();
  await expect(levelsTable(page)).toBeVisible();
  expect(compares(network)).toEqual([]);

  await page.getByRole("button", { name: "Comparer les modèles au point haut" }).click();
  await expect(page.getByTestId("levels-divergence").getByText("écart jusqu’à", { exact: false }).first()).toBeVisible();
  expect(compares(network)).toHaveLength(1);
  expect(new URL(compares(network)[0].url).searchParams.get("elevation")).toBe("4135");
  await expect(page.getByTestId("levels-divergence")).toContainText("aucun modèle n’est désigné comme le bon");
});

test("avec une trace : bas, milieu et haut de la trace, et ses points partent à la place du point choisi", async ({ page, network }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await askAtCenter(page);
  const section = page.getByTestId("altitude-levels");
  await expect(section.getByText("des points de ta trace partent", { exact: false })).toContainText("45.0000, 6.0000");
  expect(grouped(network)).toEqual([]);

  await levelsButton(page).click();
  await expect(levelsTable(page)).toBeVisible();
  const sent = new URL(grouped(network)[0].url).searchParams;
  expect(sent.get("elevation")).toBe("1000,1300,1600");
  expect(sent.get("latitude")).toBe("45.0000,45.0090,45.0180");
  const head = levelsTable(page).locator("thead tr");
  for (const words of ["Point bas de la trace", "1 000 m", "Milieu de la trace", "Point haut de la trace", "1 600 m"]) await expect(head).toContainText(words);
  await expect(levelsTable(page).locator("tbody tr").first().locator("td").nth(2)).toContainText("−16 °C");
});

test("service saturé ou coupé : message, aucune valeur à la place", async ({ page, network }) => {
  await openMap(page);
  await askAtCenter(page);
  network.down.add("weather-busy");
  await levelsButton(page).click();
  await expect(page.getByTestId("altitude-levels").getByRole("alert")).toContainText("Trop de demandes");
  await expect(levelsTable(page)).toHaveCount(0);
  network.down.delete("weather-busy");
  network.down.add("weather");
  await levelsButton(page).click();
  await expect(page.getByTestId("altitude-levels").getByRole("alert")).toContainText("ne répond pas");
  await expect(levelsTable(page)).toHaveCount(0);
});

test("la vue par étages tient sur un téléphone, cibles de 44 px au moins", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openMap(page);
  await askAtCenter(page);
  const box = await levelsButton(page).boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await levelsButton(page).click();
  await expect(levelsTable(page)).toBeVisible();
  const table = await levelsTable(page).boundingBox();
  expect(table!.x + table!.width).toBeLessThanOrEqual(361);
  const compare = await page.getByRole("button", { name: "Comparer les modèles au point haut" }).boundingBox();
  expect(compare!.height).toBeGreaterThanOrEqual(44);
});
