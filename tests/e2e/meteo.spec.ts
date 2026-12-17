import type { Page } from "@playwright/test";
import { center, expect, openMap, test, visibleCenter, type Network } from "./support";

const asked = (network: Network) => network.requests.filter((r) => r.url.includes("api.open-meteo.com"));
const forecasts = (network: Network) => asked(network).filter((r) => r.url.includes("/v1/forecast"));
const compares = (network: Network) => forecasts(network).filter((r) => new URL(r.url).searchParams.get("models")?.includes(","));
const marker = (page: Page) => page.getByRole("img", { name: "Repère : Point météo" });
const request = (page: Page) => page.getByRole("button", { name: "Demander la prévision" });
const compare = (page: Page) => page.getByRole("button", { name: "Comparer les modèles" });
const comparisonTable = (page: Page) => page.getByRole("table", { name: /Comparaison heure par heure/ });

async function openWeather(page: Page) {
  await openMap(page);
  await page.getByRole("tab", { name: "Météo" }).click();
}

async function askAtCenter(page: Page) {
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await request(page).click();
}

test("rien ne part sans un geste, et l'écran dit ce qui partira", async ({ page, network }) => {
  await openWeather(page);
  await expect(request(page)).toHaveCount(0);
  await expect(marker(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await expect(page.getByTestId("weather-point")).toHaveText("46.0000, 9.6000");
  await expect(page.getByText("ces coordonnées partent chez Open-Meteo", { exact: false })).toBeVisible();
  await expect(marker(page)).toBeVisible();
  await page.waitForTimeout(800);
  expect(asked(network)).toEqual([]);

  await request(page).click();
  await expect(page.getByRole("table", { name: /Prévision heure par heure/ })).toBeVisible();
  expect(forecasts(network)).toHaveLength(1);
  const sent = new URL(forecasts(network)[0].url);
  expect([sent.searchParams.get("latitude"), sent.searchParams.get("longitude")]).toEqual(["46.0000", "9.6000"]);
  expect(asked(network).filter((r) => r.url.includes("meta.json"))).toHaveLength(4);
  expect(asked(network).every((r) => r.method === "GET")).toBe(true);
  expect(compares(network)).toEqual([]);
  await expect(comparisonTable(page)).toHaveCount(0);
});

test("comparer les modèles : rien avant le clic, une colonne par modèle, « n. f. » pour un modèle sans valeur", async ({ page, network }) => {
  await openWeather(page);
  await askAtCenter(page);
  await expect(page.getByRole("heading", { name: "Comparer les modèles" })).toBeVisible();
  await expect(page.getByText("Aucun n’est désigné comme le bon", { exact: false })).toBeVisible();
  await page.waitForTimeout(500);
  expect(compares(network)).toEqual([]);

  await compare(page).click();
  await expect(comparisonTable(page)).toBeVisible();
  expect(compares(network)).toHaveLength(1);
  expect(new URL(compares(network)[0].url).searchParams.get("models")).toBe("dwd_icon_seamless,meteofrance_seamless,meteoswiss_icon_seamless,ecmwf_ifs");
  await expect(page.getByRole("button", { name: "Comparer les modèles" })).toHaveCount(0);

  const headerRow = comparisonTable(page).locator("thead tr");
  for (const words of ["Deutscher Wetterdienst", "Météo-France", "MétéoSuisse", "ECMWF"]) await expect(headerRow).toContainText(words);

  // Dernier jour couvert : toujours assez loin pour que Météo-France (104 h) et MétéoSuisse (128 h) soient taris.
  const days = page.getByRole("combobox", { name: "Jour" });
  const last = (await days.locator("option").count()) - 1;
  await days.selectOption({ index: last });
  const row = comparisonTable(page).locator("tbody tr").first();
  const cells = row.locator("td");
  await expect(cells.nth(0)).toContainText("−5 °C");
  await expect(cells.nth(1)).toHaveText("n. f.");
  await expect(cells.nth(2)).toHaveText("n. f.");
  await expect(cells.nth(3)).toContainText("−5 °C");

  await page.getByRole("combobox", { name: "Valeur" }).selectOption({ label: "Rafales" });
  await expect(cells.nth(0)).toContainText("42 km/h");

  await expect(page.getByText("Valeurs jusqu’au", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("maximum des trois heures précédentes", { exact: false })).toBeVisible();
});

test("toucher la carte choisit le point, seulement dans l'onglet Météo", async ({ page, network }) => {
  await openMap(page);
  await expect(center(page)).toContainText("46.0000, 9.6000");
  const { x, y } = await visibleCenter(page);
  await page.mouse.click(x + 120, y + 60);
  await expect(marker(page)).toHaveCount(0);
  await page.getByRole("tab", { name: "Météo" }).click();
  await page.mouse.click(x + 120, y + 60);
  await expect(marker(page)).toBeVisible();
  const point = (await page.getByTestId("weather-point").textContent())!;
  expect(point).toMatch(/^\d{2}\.\d{4}, \d{1,2}\.\d{4}$/);
  expect(point).not.toBe("46.0000, 9.6000");
  expect(asked(network)).toEqual([]);
  await page.getByRole("tab", { name: "Trace" }).click();
  await expect(marker(page)).toHaveCount(0);
});

test("heure par heure, avec sa source, sa mise à jour, sa validité et sa résolution", async ({ page }) => {
  await openWeather(page);
  await askAtCenter(page);
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByRole("heading", { name: "Prévision, pas une mesure" })).toBeVisible();
  for (const words of [
    "Point 46.0000, 9.6000", "3 135 m", "Deutscher Wetterdienst", "ICON-D2 RUC", "ICON-D2", "2,1 km", "ICON-EU", "6,5 km", "13 km",
    "Dernier calcul", "Valable du", "heure précédente", "Demandée le", "n’est pas une mesure sur une crête", "pas un feu vert", "interpolées",
  ]) await expect(panel).toContainText(words);

  const row = page.getByRole("table", { name: /Prévision heure par heure/ }).locator("tbody tr").first();
  for (const words of ["Neige modérée", "nuages 80 %", "−5", "0 °C à 2 730 m", "NO 15", "raf. 42", "0,4 mm", "0,3 cm"]) await expect(row).toContainText(words);

  await expect(panel.getByRole("link", { name: "Weather data by Open-Meteo.com" })).toHaveAttribute("href", "https://open-meteo.com/");
  await expect(panel.getByRole("region", { name: "Prévision, pas une mesure" }).getByRole("link", { name: "CC BY 4.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
  await expect(panel).not.toContainText(/\bsûre?s?\b|conditions idéales|beau temps/i);

  const days = page.getByRole("combobox", { name: "Jour" });
  expect(await days.locator("option").count()).toBeGreaterThanOrEqual(7);
  await days.selectOption({ index: 3 });
  const rows = page.getByRole("table", { name: /Prévision heure par heure/ }).locator("tbody tr");
  await expect(rows).toHaveCount(24);
  await expect(rows.first()).toContainText("00 h");
  await expect(rows.first()).toContainText("0 °C : n. f.");
});

test("un nouveau point ne se fait pas passer pour le précédent", async ({ page, network }) => {
  await openWeather(page);
  await askAtCenter(page);
  await expect(page.getByRole("table", { name: /Prévision heure par heure/ })).toBeVisible();
  await expect(request(page)).toHaveCount(0);
  const { x, y } = await visibleCenter(page);
  await page.mouse.click(x + 120, y + 60);
  await expect(page.getByText("La prévision affichée est celle du point précédent", { exact: false })).toBeVisible();
  await expect(page.getByRole("tabpanel")).toContainText("Point 46.0000, 9.6000");
  expect(forecasts(network)).toHaveLength(1);
  await request(page).click();
  await expect(page.getByText("La prévision affichée est celle du point précédent", { exact: false })).toHaveCount(0);
  expect(forecasts(network)).toHaveLength(2);
});

test("panne ou quota atteint : c'est dit, rien n'est affiché à la place", async ({ page, network }) => {
  network.down.add("weather");
  await openWeather(page);
  await askAtCenter(page);
  await expect(page.getByRole("alert").filter({ hasText: "ne répond pas" })).toBeVisible();
  await expect(page.getByRole("table", { name: /Prévision heure par heure/ })).toHaveCount(0);
  network.down.delete("weather");
  network.down.add("weather-busy");
  await request(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Trop de demandes" })).toBeVisible();
  network.down.delete("weather-busy");
  await request(page).click();
  await expect(page.getByRole("table", { name: /Prévision heure par heure/ })).toBeVisible();
  // Dans le panneau : Next.js garde ailleurs une alerte vide pour annoncer les pages.
  await expect(page.getByRole("tabpanel").getByRole("alert")).toHaveCount(0);
});

test("une prévision ancienne est signalée", async ({ page }) => {
  await page.clock.install();
  await openWeather(page);
  await askAtCenter(page);
  await expect(page.getByRole("table", { name: /Prévision heure par heure/ })).toBeVisible();
  await expect(page.getByText("plus de trois heures", { exact: false })).toHaveCount(0);
  await page.clock.fastForward("03:05:00");
  await expect(page.getByText("plus de trois heures", { exact: false })).toBeVisible();
  await expect(request(page)).toBeVisible();
});

test("les pages disent d'où vient la météo et ce qu'elle ne remplace pas", async ({ page }) => {
  await page.goto("/fr/sources");
  const row = page.getByRole("row", { name: /Open-Meteo/ });
  for (const words of ["à la demande", "Deutscher Wetterdienst", "CC BY 4.0", "non commercial"]) await expect(row).toContainText(words);
  for (const words of ["comparaison de quatre modèles", "Météo-France", "MétéoSuisse", "ECMWF", "Licence Ouverte 2.0"]) await expect(row).toContainText(words);
  await expect(page.getByRole("row", { name: /Cartes animées/ })).toContainText("Deutscher Wetterdienst");
  await expect(page.getByRole("row", { name: /Radar/ })).toContainText("RainViewer");
  await expect(page.getByRole("heading", { name: "Ce qui part quand tu demandes la météo" })).toBeVisible();
  await expect(page.getByRole("article")).toContainText("90 jours");
  await page.goto("/fr/securite");
  await expect(page.getByRole("main")).not.toContainText("Aucune information de météo");
  await expect(page.getByRole("main")).toContainText("bulletin d’avalanche");
});
