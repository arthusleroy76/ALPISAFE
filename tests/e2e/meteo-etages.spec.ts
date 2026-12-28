import type { Locator, Page } from "@playwright/test";
import { expect, importTrack, openMap, seeWholeArc, test, type Network } from "./support";

const forecasts = (network: Network) => network.requests.filter((r) => r.url.includes("api.open-meteo.com/v1/forecast"));
const grouped = (network: Network) => forecasts(network).filter((r) => new URL(r.url).searchParams.get("latitude")!.includes(","));
const compares = (network: Network) => forecasts(network).filter((r) => new URL(r.url).searchParams.get("models")!.includes(","));
const levelsButton = (page: Page) => page.getByRole("button", { name: "Voir par étage d’altitude" });
const levelsTable = (page: Page) => page.getByRole("table", { name: /Prévision heure par heure à trois altitudes/ });

async function askAtCenter(page: Page) {
  await page.getByRole("tab", { name: "Conditions" }).click();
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
  await expect(section.getByText("repartent chez Open-Meteo", { exact: false })).toContainText("45.5500, 6.5500");
  await page.waitForTimeout(500);
  expect(grouped(network)).toEqual([]);

  await levelsButton(page).click();
  await expect(levelsTable(page)).toBeVisible();
  expect(grouped(network)).toHaveLength(1);
  const sent = new URL(grouped(network)[0].url).searchParams;
  expect(sent.get("elevation")).toBe("3135,3635,4135");
  expect(sent.get("latitude")).toBe("45.5500,45.5500,45.5500");
  expect(sent.get("models")).toBe("dwd_icon_seamless");

  const head = levelsTable(page).locator("thead tr");
  for (const words of ["Point choisi", "3 135 m", "Au-dessus du point", "3 635 m", "4 135 m"]) await expect(head).toContainText(words);
  const cells = levelsTable(page).locator("tbody tr").first().locator("td");
  await expect(cells.nth(0)).toContainText("−31 °C");
  await expect(cells.nth(1)).toContainText("−36 °C");
  await expect(cells.nth(2)).toContainText("0 °C à 2 200 m");
  for (const words of ["correction statistique", "pas une mesure sur une crête", "ne montre pas de limite pluie-neige", "Demandée le"]) await expect(section).toContainText(words);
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

const swissRequests = (network: Network) => network.requests.filter((r) => r.url.includes("data.geo.admin.ch"));
const openSnow = (page: Page) => page.getByText("Neige au sol et mesures de stations", { exact: true }).click();
const items = (page: Page, name: string) => page.getByTestId("snow-measure").getByRole("listitem").filter({ hasText: name });
const snowRequests = (network: Network) => network.requests.filter((r) => r.url.includes("/api/neige/ch"));

test("neige au sol : le modèle avec les étages, étiqueté modèle, sans rien envoyer de plus", async ({ page, network }) => {
  await openMap(page);
  await askAtCenter(page);
  await levelsButton(page).click();
  await expect(page.getByTestId("snow-model")).toBeHidden();
  await openSnow(page);
  const model = page.getByTestId("snow-model");
  await expect(model).toBeVisible();
  await expect(model.getByRole("heading", { name: "Modèle" })).toBeVisible();
  for (const words of ["modèles ICON", "ce n’est pas la neige d’une pente", "Calcul du modèle"]) await expect(model).toContainText(words);
  const cells = model.locator("tbody tr").first().locator("td");
  await expect(cells.nth(0)).toHaveText("50 cm");
  await expect(cells.nth(1)).toHaveText("60 cm");
  await expect(cells.nth(2)).toHaveText("70 cm");
  expect(new URL(grouped(network)[0].url).searchParams.get("hourly")).toContain("snow_depth");
  expect(snowRequests(network)).toEqual([]);
  await expect(model).not.toContainText(/mesur/i);
});

test("neige au sol : mesures de stations au clic, avec distance, date, heure, et réserves quand la station est loin ou la mesure ancienne", async ({ page, network }) => {
  await openMap(page);
  await seeWholeArc(page);
  await askAtCenter(page);
  await levelsButton(page).click();
  await openSnow(page);
  const measure = page.getByTestId("snow-measure");
  await expect(measure).toContainText("Le SLF ne reçoit aucune coordonnée");
  await expect(measure).toContainText("Certains massifs n’ont pas de poste avec un relevé récent");
  await page.waitForTimeout(400);
  expect(network.requests.filter((r) => r.url.includes("/api/neige/"))).toEqual([]);
  expect(swissRequests(network)).toEqual([]);
  await expect(measure).toContainText("ce serveur voit leurs codes et ton adresse IP, pas ton point");

  await measure.getByRole("button", { name: "Voir les mesures de stations proches" }).click();
  await expect(measure.getByRole("listitem")).toHaveCount(7);
  expect(snowRequests(network).map((r) => new URL(r.url).pathname + new URL(r.url).search).sort()).toEqual(["/api/neige/ch", "/api/neige/ch/releves", "/api/neige/ch?stations=FIC1,FIC2,FIC3,FIC4"]);
  const near = items(page, "Station fictive (FIC1)");
  await expect(near).toContainText("85 cm, mesurés le");
  await expect(near).toContainText("il y a 20 min");
  await expect(near).toContainText("station à 2 300 m");
  await expect(near).toContainText("Air −6 °C · vent moyen 32 km/h de SO · rafale 58 km/h");
  await expect(near).not.toContainText("loin");
  const far = items(page, "Station lointaine fictive");
  await expect(far).toContainText("120 cm");
  await expect(far).toContainText("Station au-delà de 15 km du point");
  await expect(far).toContainText("Mesure au-delà de 3 h");
  await expect(far).toContainText("Air et vent : non fournis");
  await expect(items(page, "Crête fictive")).toContainText("rafale 58 km/h");
  await expect(items(page, "Crête fictive")).not.toContainText("Aucune hauteur");
  await expect(items(page, "Crête éloignée fictive")).toContainText("ne dit pas le vent de ton itinéraire");
  await expect(items(page, "Crête éloignée fictive")).not.toContainText("la neige de ton itinéraire");
  await expect(items(page, "Site de mesure fictif")).toContainText("Hauteur de neige 40 cm · neige fraîche sur 24 h non fournie");
  await expect(near.first()).toContainText(/Hauteur de neige au sol mesurée à Station fictive \(\d[\d\s]* m\) : 70 cm le .+, 92 cm le .+, 85 cm le /);
  await expect(near.first().getByRole("img", { name: /^Courbe de la hauteur de neige à Station fictive, entre 70 et 92 cm/ })).toBeVisible();
  await expect(page.getByText("Une hausse n’est pas la quantité de neige tombée.", { exact: false })).toContainText("Une station mesure un seul point");
  const french = items(page, "Poste fictif");
  await expect(french).toContainText("Hauteur de neige 86 cm · neige fraîche non fournie");
  await expect(french).toContainText("surface de la neige non fournie");
  await expect(french).toContainText("modéré, vent du sud");
  await expect(french).toContainText("il y a 30 h");
  await expect(measure).toContainText("Avalanches observées : non fournies dans ces relevés. Une absence d’avalanche observée ne dit rien du danger.");
  // Les titres de groupe restent sous « Mesure », pas plus gros que lui.
  const size = (title: Locator) => title.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
  expect(await size(measure.getByRole("heading", { level: 5 }).first())).toBeLessThan(await size(measure.getByRole("heading", { name: "Mesure", exact: true })));
  await expect(measure.getByRole("link", { name: /WSL-Institut/ })).toHaveAttribute("href", "https://www.slf.ch");
  await expect(measure).toContainText("CC BY 4.0");
  const swiss = items(page, "(VIO)");
  await expect(swiss).toContainText("Air −3 °C · vent moyen 18 km/h de SO · rafale 40 km/h (sur 10 min)");
  await expect(swiss).toContainText(/il y a 2[01] min/);
  await expect(swiss).toContainText("Hauteur de neige 52 cm");
  await expect(swiss).toContainText("sa mesure ne dit pas le temps de ton itinéraire");
  await expect(swiss.getByText("précipitations sur 10 min", { exact: false })).toBeHidden();
  await swiss.getByText("Humidité, précipitations, soleil").click();
  await expect(swiss).toContainText("Humidité de l’air 71 % · précipitations sur 10 min non fournies · soleil sur 10 min 7 min");
  expect(swissRequests(network).map((r) => r.url)).toEqual(["https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn/vio/ogd-smn_vio_t_now.csv"]);
  await expect(measure.getByRole("link", { name: "Source: MeteoSwiss" })).toBeVisible();
  await expect(measure).toContainText("Licence Ouverte 2.0");
  // Mesure et modèle restent dans deux blocs : aucune valeur de l'un dans l'autre.
  await expect(page.getByTestId("snow-model")).not.toContainText("85 cm");
  await expect(measure).not.toContainText(/modèle ICON/);
  await expect(page.getByTestId("snow-depth")).not.toContainText(/skiable|\bsûre?s?\b|feu vert/i);
});

test("neige au sol : une source en panne est nommée, les autres restent", async ({ page, network }) => {
  await openMap(page);
  await seeWholeArc(page);
  await askAtCenter(page);
  await levelsButton(page).click();
  await openSnow(page);
  network.down.add("snow-fr");
  network.down.add("meteoswiss");
  const measure = page.getByTestId("snow-measure");
  await measure.getByRole("button", { name: "Voir les mesures de stations proches" }).click();
  await expect(measure).toContainText("Les postes de Météo-France ne répondent pas.");
  await expect(measure).toContainText("Un fichier de station de MétéoSuisse au moins n’a pas pu être lu.");
  await expect(items(page, "FIC1")).toContainText("85 cm");
  await expect(items(page, "Poste fictif")).toHaveCount(0);
});

test("neige au sol : relais en panne, message et rien à la place", async ({ page, network }) => {
  await openMap(page);
  await askAtCenter(page);
  await levelsButton(page).click();
  await openSnow(page);
  network.down.add("snow");
  await page.getByTestId("snow-measure").getByRole("button", { name: "Voir les mesures de stations proches" }).click();
  await expect(page.getByTestId("snow-measure").getByRole("alert")).toContainText("ne répondent pas");
  await expect(page.getByTestId("snow-measure").getByRole("listitem")).toHaveCount(0);
});

test("neige au sol : sources en vrais liens, seuils d'AlpiSafe dits avec leurs chiffres, focus sur le résultat", async ({ page }) => {
  await openMap(page);
  await seeWholeArc(page);
  await askAtCenter(page);
  await levelsButton(page).click();
  await openSnow(page);
  const measure = page.getByTestId("snow-measure");
  await expect(measure.getByRole("link", { name: /WSL-Institut/ })).toHaveAttribute("href", "https://www.slf.ch");
  await expect(measure.getByRole("link", { name: "CC BY 4.0" }).first()).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
  await measure.getByRole("button", { name: "Voir les mesures de stations proches" }).click();
  await expect(measure.getByRole("listitem")).toHaveCount(7);
  await expect(measure.getByRole("heading", { name: "Mesure", exact: true })).toBeFocused();
  await expect(measure).toContainText("fixés par AlpiSafe");
  for (const words of ["15 km", "3 h", "40 km"]) await expect(measure).toContainText(words);
  await expect(items(page, "FIC2")).toContainText("au-delà de 15 km");
  await expect(items(page, "FIC2")).toContainText("au-delà de 3 h");
});

test("la page des sources dit d'où viennent les mesures de neige et ce qui part", async ({ page }) => {
  await page.goto("/fr/sources");
  const row = page.getByRole("row", { name: /mesures de neige/i });
  await expect(row).toContainText("seuls des codes de station partent, aucune coordonnée");
  await expect(row.getByRole("link", { name: /SLF/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /postes nivo-météo/i })).toContainText("aucune coordonnée ne part");
  await expect(page.getByRole("row", { name: /MétéoSuisse, stations automatiques/ })).toContainText("jamais ton point");
});

test("le relais refuse une demande mal formée avant de solliciter le SLF", async ({ request }) => {
  for (const query of ["stations=", "stations=DAV2,MUT2,TUM2,ADE2,ALB2,VSC1", "stations=../x"]) {
    expect((await request.get(`/api/neige/ch?${query}`)).status()).toBe(400);
  }
});
