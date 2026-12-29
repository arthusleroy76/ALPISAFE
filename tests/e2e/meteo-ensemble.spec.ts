import type { Locator, Page } from "@playwright/test";
import { expect, openMap, test, type Network } from "./support";

const ensembleCalls = (network: Network) => network.requests.filter((r) => r.url.includes("ensemble-api.open-meteo.com"));
const fineCalls = (network: Network) => network.requests.filter((r) => r.url.includes("meteofrance_arome_france_hd%2C"));
const fineToggle = (page: Page) => page.getByRole("checkbox", { name: "Modèles à maille fine (33 h à 5 jours selon le modèle)" });
const compare = (page: Page) => page.getByRole("button", { name: "Comparer les modèles" });
const table = (page: Page) => page.getByRole("table", { name: /Comparaison heure par heure/ });
const scenarios = (page: Page) => page.getByRole("button", { name: "Voir l’écart entre les scénarios" });

/** Le fond de la colonne figée est celui sur lequel le tableau est posé : les autres colonnes passent dessous. */
async function expectSameBackground(cell: Locator) {
  const [fixed, behind] = await cell.evaluate((element) => {
    let parent = element.closest(".table-scroll")!;
    while (getComputedStyle(parent).backgroundColor === "rgba(0, 0, 0, 0)" && parent.parentElement) parent = parent.parentElement;
    return [getComputedStyle(element).backgroundColor, getComputedStyle(parent).backgroundColor];
  });
  expect(fixed).toBe(behind);
}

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
  await expectSameBackground(table(page).locator("tbody th").first());
  for (const words of ["AROME HD", "ICON-CH1", "ICON-CH2", "ICON-D2", "ICON-2I"]) await expect(table(page).locator("thead")).toContainText(words);
  await expect(table(page).locator("thead")).not.toContainText("IFS");

  const days = page.getByRole("combobox", { name: "Jour" });
  await days.selectOption({ index: (await days.locator("option").count()) - 1 });
  await expect(page.getByTestId("model-comparison")).toContainText(/Comparaison possible sur 0 h sur \d+ seulement\./);
  await expect(table(page).locator("tbody tr").first().locator("td").first()).toHaveText("hors portée du modèle");
  await days.selectOption({ index: 1 });
  await page.getByRole("combobox", { name: "Valeur" }).selectOption({ label: "Neige" });
  await expect(table(page).locator("tbody tr").first().locator("td").first()).toHaveText("non fourni par ce modèle");

  const comparison = page.getByTestId("model-comparison");
  await expect(comparison).toContainText("Neige fraîche, cumul du jour : de 7,2 cm à 7,2 cm selon les 4 modèles qui couvrent les 24 h.");
  await expect(comparison).not.toContainText(/écart faible|divergent|Seuils d’affichage/);
  await page.getByRole("combobox", { name: "Valeur" }).selectOption({ label: "Rafales" });
  await expect(comparison).toContainText("les 5 modèles divergent (de 30 km/h à 78 km/h)");
  await expect(comparison).toContainText("Seuils d’affichage fixés par AlpiSafe : 3 °C et 20 km/h.");
  await page.getByRole("combobox", { name: "Valeur" }).selectOption({ label: "Température" });
  await expect(comparison).toContainText("les 5 modèles donnent la même valeur sur les heures comparées (−4 °C) ; ils peuvent se tromper ensemble");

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

  await scenarios(page).focus();
  await page.keyboard.press("Enter");
  const title = section.getByRole("heading", { name: "Écart entre les scénarios" });
  await expect(title).toBeFocused();
  // Le titre replié le dit déjà à l'écran : celui-ci n'est là que pour le clavier et le lecteur d'écran.
  expect((await title.boundingBox())!.width).toBeLessThanOrEqual(1);
  await expect(section).toContainText("Prévu : de 20 à 59 km/h selon les 40 scénarios du modèle.");
  const asked = ensembleCalls(network).filter((r) => r.url.includes("/v1/ensemble")).map((r) => new URL(r.url).searchParams);
  // Rafales et précipitations, puis la neige : CH1 sur deux jours, CH2 pour les jours suivants.
  expect(asked.map((params) => params.get("models"))).toEqual(["icon_eu", "meteoswiss_icon_ch1", "meteoswiss_icon_ch2"]);
  const sent = new URL(ensembleCalls(network)[0].url).searchParams;
  expect([sent.get("models"), sent.get("hourly")]).toEqual(["icon_eu", "wind_gusts_10m,precipitation"]);
  for (const words of [
    "Rafales, la plus forte du jour", "Sans les 4 plus bas et les 4 plus hauts : de 24 à 55 km/h.",
    "Précipitations, cumul du jour", "Prévu : de 0 mm à 2,4 mm selon les 40 scénarios du modèle.",
    "elle ne dit pas l’écart avec les autres", "ni une crête ni un couloir",
    "Neige fraîche, cumul du", "cm selon les 11 scénarios du modèle ICON-CH1 (MétéoSuisse, maille de 1 km).", "Calculé pour une maille à 1 050 m.",
    "de 0 à 24,0 cm selon les 21 scénarios du modèle ICON-CH2 (MétéoSuisse, maille de 2 km).",
    "Un écart entre scénarios n’est pas une probabilité vérifiée", "Dernier calcul", "Demandée le", "Weather data by Open-Meteo.com", "CC BY 4.0",
  ]) await expect(section).toContainText(words);
  await expect(section).not.toContainText(/%|sur 10|\bsûre?s?\b|feu vert|confiance/i);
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

test("sur la page Météo, le bloc des scénarios s'ouvre et donne les rafales après le clic", async ({ page, network }) => {
  await page.goto("/fr/meteo");
  await page.getByLabel("Ou un massif").selectOption({ label: "Haute-Bigorre" });
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await page.locator("summary", { hasText: "Écart entre les scénarios" }).click();
  await expect(scenarios(page)).toBeVisible();
  expect(ensembleCalls(network)).toEqual([]);
  await scenarios(page).click();
  await expect(page.getByTestId("ensemble-range")).toContainText("Prévu : de 20 à 59 km/h selon les 40 scénarios du modèle.");
});

for (const scheme of ["light", "dark"] as const) {
  test(`à 360 px, la colonne « Heure » reste à l'écran quand le tableau fin défile (${scheme})`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/fr/meteo");
    await page.getByLabel("Ou un massif").selectOption({ label: "Haute-Bigorre" });
    await page.getByRole("button", { name: "Lire la prévision" }).click();
    await fineToggle(page).check();
    await compare(page).click();
    const scroller = page.getByRole("region", { name: "Tableau, défilement horizontal" });
    const hour = table(page).locator("tbody th").first();
    await expect(hour).toBeVisible();
    expect(await scroller.evaluate((element) => (element.scrollLeft = 200))).toBeGreaterThan(100);
    // Sans colonne figée, l'heure partirait 200 px à gauche du tableau.
    const edge = (await scroller.boundingBox())!.x;
    expect((await hour.boundingBox())!.x).toBeGreaterThanOrEqual(edge - 0.5);
    await expectSameBackground(hour);
    await testInfo.attach(`fin-360-${scheme}`, { body: await scroller.screenshot(), contentType: "image/png" });
  });
}
