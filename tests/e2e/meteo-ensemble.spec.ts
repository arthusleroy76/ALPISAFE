import type { Page } from "@playwright/test";
import { expect, openMap, test, type Network } from "./support";

const ensembleCalls = (network: Network) => network.requests.filter((r) => r.url.includes("ensemble-api.open-meteo.com"));
const fineCalls = (network: Network) => network.requests.filter((r) => r.url.includes("meteofrance_arome_france_hd%2C"));
const fineToggle = (page: Page) => page.getByRole("checkbox", { name: "Modèles à maille fine (33 h à 5 jours selon le modèle)" });
const compare = (page: Page) => page.getByRole("button", { name: "Comparer les modèles" });
const table = (page: Page) => page.getByRole("table", { name: /Comparaison heure par heure/ });
const scenarios = (page: Page) => page.getByRole("button", { name: "Voir l’écart entre les scénarios d’ICON-EU (DWD)" });

async function openDeeper(page: Page, title: string) {
  await openMap(page);
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await page.getByRole("button", { name: "Demander la prévision" }).click();
  await page.locator("summary", { hasText: title }).click();
}

test("modèles à maille fine : une demande au clic, cinq colonnes, hors portée et non fourni écrits en toutes lettres", async ({ page, network }) => {
  await openDeeper(page, "Comparer les modèles");
  await fineToggle(page).check();
  await page.waitForTimeout(500);
  expect(fineCalls(network)).toEqual([]);

  await compare(page).click();
  await expect(table(page)).toBeVisible();
  expect(fineCalls(network)).toHaveLength(1);
  const headers = table(page).locator("thead th");
  await expect(headers).toHaveCount(6);
  for (const words of ["AROME HD", "ICON-CH1", "ICON-CH2", "ICON-D2", "ICON-2I"]) await expect(table(page).locator("thead")).toContainText(words);
  await expect(table(page).locator("thead")).not.toContainText("IFS");

  const days = page.getByRole("combobox", { name: "Jour" });
  await days.selectOption({ index: (await days.locator("option").count()) - 1 });
  await expect(table(page).locator("tbody tr").first().locator("td").first()).toHaveText("hors portée du modèle");
  await days.selectOption({ index: 1 });
  await page.getByRole("combobox", { name: "Valeur" }).selectOption({ label: "Neige" });
  await expect(table(page).locator("tbody tr").first().locator("td").first()).toHaveText("non fourni par ce modèle");

  await page.getByRole("combobox", { name: "Valeur" }).selectOption({ label: "Rafales" });
  await expect(page.getByTestId("model-comparison")).toContainText("les modèles divergent (de 30 km/h à 78 km/h)");
  await page.getByRole("combobox", { name: "Valeur" }).selectOption({ label: "Température" });
  await expect(page.getByTestId("model-comparison")).toContainText("écart faible entre les modèles (de −4 °C à −4 °C) ; ils peuvent se tromper ensemble");

  // Revenir aux quatre modèles, puis aux modèles fins : la réponse déjà lue ne repart pas.
  await fineToggle(page).uncheck();
  await compare(page).click();
  await expect(table(page).locator("thead")).toContainText("ECMWF");
  await fineToggle(page).check();
  await expect(table(page).locator("thead")).toContainText("AROME HD");
  expect(fineCalls(network)).toHaveLength(1);
});

test("aux Pyrénées, les modèles hors zone le disent et AROME HD reste lisible, sur téléphone", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto("/fr/meteo");
  await page.getByLabel("Ou un massif").selectOption({ label: "Haute-Bigorre" });
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await fineToggle(page).check();
  await compare(page).click();
  await expect(table(page).locator("thead th", { hasText: "ICON-CH1" })).toContainText("ne couvre pas ce point");
  await expect(table(page).locator("thead th", { hasText: "AROME HD" })).not.toContainText("ne couvre pas ce point");
  await expect(table(page).locator("tbody tr").first().locator("td").first()).toHaveText("−4 °C");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("écart entre scénarios : rien avant le clic, puis des intervalles datés, sans probabilité", async ({ page, network }) => {
  await openDeeper(page, "Écart entre les scénarios");
  const section = page.getByTestId("ensemble-range");
  await expect(section).toContainText("45.5500, 6.5500");
  await page.waitForTimeout(500);
  expect(ensembleCalls(network)).toEqual([]);

  await scenarios(page).click();
  await expect(section).toContainText("Rafales : de 24 à 55 km/h selon les scénarios du modèle (40 membres)");
  expect(ensembleCalls(network).filter((r) => r.url.includes("/v1/ensemble"))).toHaveLength(1);
  const sent = new URL(ensembleCalls(network)[0].url).searchParams;
  expect([sent.get("models"), sent.get("hourly")]).toEqual(["icon_eu", "wind_gusts_10m,precipitation"]);
  for (const words of [
    "Précipitations : de 0 mm à 2,4 mm", "8 scénarios sur 10 entre 24 et 55 km/h ; tous : de 20 à 59 km/h",
    "Un écart entre scénarios n’est pas une probabilité vérifiée", "Dernier calcul", "Demandée le", "Weather data by Open-Meteo.com", "CC BY 4.0",
  ]) await expect(section).toContainText(words);
  await expect(section).not.toContainText(/%|\bsûre?s?\b|feu vert|confiance/i);
});

test("écart entre scénarios : service occupé et point hors du modèle", async ({ page, network }) => {
  await openDeeper(page, "Écart entre les scénarios");
  network.down.add("weather-busy");
  await scenarios(page).click();
  await expect(page.getByTestId("ensemble-range").getByRole("alert")).toHaveText("Service occupé, réessaie plus tard.");
  network.down.delete("weather-busy");
  network.down.add("weather-outside");
  await scenarios(page).click();
  await expect(page.getByTestId("ensemble-range").getByRole("alert")).toHaveText("ICON-EU ne couvre pas ce point.");
});
