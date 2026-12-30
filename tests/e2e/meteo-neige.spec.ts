import type { Page } from "@playwright/test";
import { expect, type Network, test } from "./support";

const snowBlock = (page: Page) => page.getByTestId("place-snow");
const measure = (page: Page) => page.getByTestId("snow-measure");
const model = (page: Page) => page.getByTestId("place-snow-model");
const measureButton = (page: Page) => page.getByRole("button", { name: "Voir les mesures de stations proches" });
const modelButton = (page: Page) => page.getByRole("button", { name: "Voir la neige du modèle" });
const items = (page: Page, name: string) => measure(page).getByRole("listitem").filter({ hasText: name });
const forecasts = (network: Network) => network.requests.filter(({ url }) => url.includes("api.open-meteo.com/v1/forecast"));
const snowForecasts = (network: Network) => forecasts(network).filter(({ url }) => new URL(url).searchParams.get("hourly")!.includes("snow_depth"));
const snowSources = (network: Network) => network.requests.filter(({ url }) => url.includes("/api/neige/") || url.includes("data.geo.admin.ch"));
const open = (page: Page) => snowBlock(page).getByText("Hauteur de neige au sol", { exact: true }).click();
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

const chooseMassif = (page: Page, name: string) => page.getByLabel("Ou un massif").selectOption({ label: name });

/** Un lieu inventé au milieu des stations fictives, trouvé par la recherche. */
async function choosePlace(page: Page) {
  await page.route(/data\.geopf\.fr\/geocodage|photon\.komoot\.io/, (route) => route.fulfill({
    headers: { "access-control-allow-origin": "*" },
    json: { features: [{ geometry: { type: "Point", coordinates: [9.62, 46] }, properties: { toponym: "Col Fictif", name: "Col Fictif", category: ["sommet"], osm_key: "natural", osm_value: "peak" } }] },
  }));
  await page.goto("/fr/meteo");
  await page.getByRole("searchbox").fill("Col Fictif");
  await page.getByRole("searchbox").press("Enter");
  await page.getByRole("button", { name: /^Col Fictif/ }).first().click();
}

async function readForecast(page: Page) {
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(snowBlock(page)).toBeVisible();
}

async function openAtPlace(page: Page) {
  await choosePlace(page);
  await readForecast(page);
  await open(page);
}

test("rien ne part avant l'ouverture, ni à l'ouverture : chaque bouton envoie sa demande", async ({ page, network }) => {
  await choosePlace(page);
  await readForecast(page);
  const before = forecasts(network).length;
  expect(snowSources(network)).toEqual([]);
  await open(page);
  await expect(measureButton(page)).toBeVisible();
  await expect(modelButton(page)).toBeVisible();
  await expect(snowBlock(page)).toContainText("AlpiSafe ne les moyenne pas et ne les compare pas");
  await expect(snowBlock(page)).toContainText("peu de neige n’écarte pas l’avalanche");
  await expect(snowBlock(page)).toContainText("repartent chez Open-Meteo (Suisse)");
  await page.waitForTimeout(500);
  expect(snowSources(network)).toEqual([]);
  expect(forecasts(network)).toHaveLength(before);
  // La neige n'est pas une donnée du jour choisi : le bloc est hors de sa section.
  await expect(page.locator(".prep-day").getByTestId("place-snow")).toHaveCount(0);

  await measureButton(page).click();
  await expect(items(page, "FIC1")).toBeVisible();
  expect(network.requests.filter(({ url }) => url.includes("/api/neige/ch")).length).toBe(3);
  expect(snowSources(network).filter(({ url }) => url.includes("data.geo.admin.ch")).length).toBeGreaterThan(0);
  expect(forecasts(network)).toHaveLength(before);
  const relayed = snowSources(network).length;

  await modelButton(page).click();
  await expect(model(page).getByRole("table")).toBeVisible();
  expect(forecasts(network)).toHaveLength(before + 1);
  expect(snowSources(network)).toHaveLength(relayed);
});

test("mesure et modèle : deux blocs, chacun avec sa source et sa date, une seule altitude demandée", async ({ page, network }) => {
  await openAtPlace(page);
  await measureButton(page).click();
  const near = items(page, "Station fictive (FIC1)");
  await expect(near).toContainText("85 cm, mesurés le");
  await expect(near).toContainText("il y a 20 min");
  await expect(near).toContainText("station à 2 300 m");
  await expect(near).toContainText(/à [\d,]+ km du point/);
  await expect(measure(page)).toContainText("WSL-Institut");
  await expect(measure(page)).toContainText("Dernières mesures des stations et postes les plus proches du lieu, pas celles du jour choisi plus haut.");
  await expect(measure(page)).toContainText("Stations cherchées autour du lieu choisi.");
  await expect(measure(page)).not.toContainText("étage du milieu");

  await modelButton(page).click();
  const table = model(page).getByRole("table", { name: /^Neige au sol du modèle, / });
  await expect(table.locator("tbody tr")).toHaveCount(2);
  await expect(table.locator("tbody th").first()).toHaveText(/^\d{2}\s?h/);
  await expect(table.locator("thead th")).toHaveCount(2);
  await expect(table.locator("tbody td")).toHaveText(["50 cm", "50 cm"]);
  for (const words of ["maille du modèle (2 à 13 km)", "ni celle d’une pente", "0 cm dans le modèle ne veut pas dire", "n’est pas forcément de la neige tombée ou fondue", "Calcul du modèle, demandé le", "DWD"]) {
    await expect(model(page)).toContainText(words);
  }
  // La valeur garde l'altitude demandée et la distance de sa maille une fois la phrase d'envoi partie.
  await expect(model(page)).toContainText(/Altitude demandée : 3\s135 m, celle du lieu\. Centre de la maille à [\d\s,]+ km du lieu/);
  await expect(model(page).getByRole("link", { name: "CC BY 4.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
  expect(snowForecasts(network)).toHaveLength(1);
  const sent = new URL(snowForecasts(network)[0].url).searchParams;
  expect(sent.get("elevation")).toBe("3135");
  expect(sent.get("latitude")).toBe("46.0000");
  expect(sent.get("longitude")).toBe("9.6200");

  await expect(model(page)).not.toContainText(/85 cm|FIC1/);
  await expect(measure(page)).not.toContainText(/50 cm du modèle|modèle ICON|maille/);
  await expect(snowBlock(page)).not.toContainText(/skiable|\bsûre?s?\b|feu vert|conditions idéales/i);
});

test("massif sans station : la recherche part de son centre, et l'absence est dite, jamais zéro", async ({ page }) => {
  await page.goto("/fr/meteo");
  // Aucune station inventée à moins de 40 km de ce massif.
  await chooseMassif(page, "Vercors");
  await readForecast(page);
  await open(page);
  await measureButton(page).click();
  await expect(measure(page)).toContainText("Aucune station de mesure");
  await expect(measure(page).getByRole("heading", { name: "Mesure", exact: true })).toBeFocused();
  await expect(measure(page).getByRole("listitem")).toHaveCount(0);
  await expect(measure(page)).not.toContainText(/\b0 cm/);
});

test("massif avec stations : la phrase du centre accompagne les mesures", async ({ page }) => {
  // Une station inventée près du centre du Mont-Blanc.
  await page.route(/\/api\/neige\/ch(\?|$)/, (route) => {
    const code = new URL(route.request().url()).searchParams.get("stations");
    return route.fulfill({
      json: code === null
        ? { status: "ok", stations: [{ code: "FIC9", label: "Station fictive du massif", lat: 45.88, lng: 6.91, elevation: 2400, type: "SNOW_FLAT" }], receivedAt: Date.now() }
        : { status: "ok", readings: [{ code: "FIC9", measuredAt: Math.floor(Date.now() / 1000) - 1200, depth: 33 }], receivedAt: Date.now() },
    });
  });
  await page.goto("/fr/meteo");
  await chooseMassif(page, "Mont-Blanc");
  await readForecast(page);
  await open(page);
  await measureButton(page).click();
  await expect(items(page, "FIC9")).toContainText("33 cm");
  await expect(measure(page)).toContainText("Les stations sont cherchées autour du centre du massif : une autre vallée peut avoir bien plus ou bien moins de neige.");
  await expect(measure(page)).not.toContainText("autour du lieu choisi");
});

test("sources en panne ou saturées : message, aucune valeur à la place", async ({ page, network }) => {
  await openAtPlace(page);
  network.down.add("snow");
  network.down.add("meteoswiss");
  await measureButton(page).click();
  await expect(measure(page).getByRole("alert")).toContainText("ne répondent pas");
  await expect(measure(page).getByRole("listitem")).toHaveCount(0);

  network.down.add("weather-busy");
  await modelButton(page).click();
  await expect(model(page).getByRole("alert")).toContainText("Trop de demandes");
  network.down.delete("weather-busy");
  network.down.add("weather");
  await modelButton(page).click();
  await expect(model(page).getByRole("alert")).toContainText("ne répond pas");
  await expect(model(page).getByRole("table")).toHaveCount(0);
  await expect(model(page)).not.toContainText(/\b\d+ cm de neige|\b0 cm\s*$/);
});

test("modèle sans hauteur de neige : dit, sans tableau", async ({ page, network }) => {
  await openAtPlace(page);
  network.down.add("snow-model-empty");
  await modelButton(page).click();
  await expect(model(page)).toContainText("Le modèle ne donne pas de hauteur de neige");
  await expect(model(page).getByRole("table")).toHaveCount(0);
});

test("une vraie valeur 0 du modèle s'écrit 0 cm", async ({ page, network }) => {
  await openAtPlace(page);
  network.down.add("snow-model-zero");
  await modelButton(page).click();
  await expect(model(page).locator("tbody td")).toHaveText(["0 cm", "0 cm"]);
});

test("altitude inconnue : dit, pas de bouton", async ({ page, network }) => {
  network.down.add("weather-no-elevation");
  await openAtPlace(page);
  await expect(model(page)).toContainText("Le service n’a pas donné l’altitude du lieu");
  await expect(modelButton(page)).toHaveCount(0);
});

test("changer de lieu vide la mesure et le modèle", async ({ page }) => {
  await openAtPlace(page);
  await measureButton(page).click();
  await modelButton(page).click();
  await expect(model(page).getByRole("table")).toBeVisible();
  await expect(items(page, "FIC1")).toBeVisible();

  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await chooseMassif(page, "Mont-Blanc");
  if (await page.getByRole("button", { name: "Lire la prévision" }).isVisible()) await readForecast(page);
  await expect(snowBlock(page)).not.toHaveAttribute("open", "");
  await open(page);
  await expect(model(page).getByRole("table")).toHaveCount(0);
  await expect(measure(page).getByRole("listitem")).toHaveCount(0);
  await expect(measureButton(page)).toBeVisible();
});

test("changer de jour change le tableau sans nouvelle demande, et une réponse de plus de trois heures le dit", async ({ page, network }) => {
  await page.clock.install();
  await openAtPlace(page);
  await modelButton(page).click();
  const table = model(page).getByRole("table");
  const first = await table.locator("caption").textContent();
  const asked = forecasts(network).length;
  await page.getByRole("group", { name: "Jour" }).locator("label").nth(2).click();
  await expect(table.locator("caption")).not.toHaveText(first!);
  await expect(table.locator("tbody td").first()).toHaveText("50 cm");
  expect(forecasts(network)).toHaveLength(asked);

  await page.clock.fastForward("03:05:00");
  await expect(model(page)).toContainText("plus de trois heures");
  await modelButton(page).click();
  await expect.poll(() => forecasts(network).length).toBe(asked + 1);
  await expect(model(page)).not.toContainText("plus de trois heures");
});

test("lien vers la page Avalanche : le lieu reste choisi", async ({ page }) => {
  await openAtPlace(page);
  await snowBlock(page).getByRole("link", { name: "bulletin d’avalanche officiel" }).click();
  await expect(page).toHaveURL(/\/fr\/meteo\/avalanche$/);
  await expect(page.getByRole("heading", { name: "Lieu : Col Fictif" })).toBeVisible();
});

test("téléphone : rien ne déborde, boutons d'au moins 44 px, titres sans saut", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await openAtPlace(page);
  for (const button of [measureButton(page), modelButton(page)]) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await measureButton(page).click();
  await modelButton(page).click();
  await expect(model(page).getByRole("table")).toBeVisible();
  await expect(items(page, "FIC1")).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await expect(snowBlock(page).getByRole("heading", { level: 3 })).toHaveText(["Mesure", "Modèle"]);
  await expect(snowBlock(page).getByRole("heading", { level: 4 }).first()).toBeVisible();
  await expect(snowBlock(page).getByRole("heading", { level: 5 })).toHaveCount(0);
  const size = (name: ReturnType<Page["locator"]>) => name.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
  expect(await size(snowBlock(page).getByRole("heading", { level: 4 }).first())).toBeLessThan(await size(snowBlock(page).getByRole("heading", { name: "Mesure", exact: true })));
});
