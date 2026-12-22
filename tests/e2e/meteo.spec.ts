import type { Page } from "@playwright/test";
import { center, expect, goToStep, importTrack, info, openMap, test, type Network, visibleCenter } from "./support";

const asked = (network: Network) => network.requests.filter((r) => r.url.includes("api.open-meteo.com"));
const forecasts = (network: Network) => asked(network).filter((r) => r.url.includes("/v1/forecast"));
const compares = (network: Network) => forecasts(network).filter((r) => new URL(r.url).searchParams.get("models")?.includes(","));
const marker = (page: Page) => page.getByRole("img", { name: "Repère : Point météo" });
const request = (page: Page) => page.getByRole("button", { name: "Demander la prévision" });
const compare = (page: Page) => page.getByRole("button", { name: "Comparer les modèles" });
const comparisonTable = (page: Page) => page.getByRole("table", { name: /Comparaison heure par heure/ });
const read = (page: Page) => page.getByTestId("weather-read");
const hourTable = (page: Page) => page.getByRole("table", { name: /Prévision heure par heure/ });
/** Le tableau complet et la comparaison sont repliés : on les ouvre par leur titre. */
const open = (page: Page, title: string) => page.locator("summary", { hasText: title }).click();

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
  // Ce qui partira est dit avant tout choix ; sans trace chargée, pas de point haut à proposer.
  await info(page).first().click();
  await expect(page.getByText("ces coordonnées partent chez Open-Meteo", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Prendre le point haut de la trace" })).toHaveCount(0);
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await expect(page.getByTestId("weather-point")).toHaveText("46.0000, 9.6000");
  await info(page).first().click();
  await expect(page.getByText("ces coordonnées partent chez Open-Meteo", { exact: false })).toBeVisible();
  await expect(marker(page)).toBeVisible();
  await page.waitForTimeout(800);
  expect(asked(network)).toEqual([]);

  await request(page).click();
  await expect(read(page)).toBeVisible();
  await open(page, "Voir le détail heure par heure");
  await expect(hourTable(page)).toBeVisible();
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
  await expect(read(page)).toBeVisible();
  await open(page, "Comparer les modèles");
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
  await open(page, "Voir le détail heure par heure");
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
  await expect(read(page)).toBeVisible();
  await expect(request(page)).toHaveCount(0);
  const { x, y } = await visibleCenter(page);
  await page.mouse.click(x + 120, y + 60);
  await expect(page.getByText("La prévision affichée est celle du point précédent", { exact: false })).toBeVisible();
  // L'ancien rapport est replié et nommé : rien de lui n'est lu comme le nouveau.
  const previous = page.locator("details.wx-previous");
  await expect(previous.locator(":scope > summary")).toHaveText("Prévision du point précédent (46.0000, 9.6000)");
  await expect(previous).not.toHaveAttribute("open", "");
  await expect(read(page)).toBeHidden();
  await expect(page.getByRole("tabpanel")).toContainText("Point 46.0000, 9.6000");
  expect(forecasts(network)).toHaveLength(1);
  await request(page).click();
  await expect(page.getByText("La prévision affichée est celle du point précédent", { exact: false })).toHaveCount(0);
  await expect(previous).toHaveCount(0);
  await expect(read(page)).toBeVisible();
  expect(forecasts(network)).toHaveLength(2);
});

test("panne ou quota atteint : c'est dit, rien n'est affiché à la place", async ({ page, network }) => {
  network.down.add("weather");
  await openWeather(page);
  await askAtCenter(page);
  await expect(page.getByRole("alert").filter({ hasText: "ne répond pas" })).toBeVisible();
  await expect(read(page)).toHaveCount(0);
  await expect(hourTable(page)).toHaveCount(0);
  network.down.delete("weather");
  network.down.add("weather-busy");
  await request(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Trop de demandes" })).toBeVisible();
  network.down.delete("weather-busy");
  await request(page).click();
  await expect(read(page)).toBeVisible();
  // Dans le panneau : Next.js garde ailleurs une alerte vide pour annoncer les pages.
  await expect(page.getByRole("tabpanel").getByRole("alert")).toHaveCount(0);
});

test("une prévision ancienne est signalée", async ({ page }) => {
  await page.clock.install();
  await openWeather(page);
  await askAtCenter(page);
  await expect(read(page)).toBeVisible();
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

/**
 * Prévision inventée dont les heures se distinguent : neige modérée de 8 h à 14 h (heure de Paris), rafales de
 * 30 km/h + l'heure, aucune rafale à 12 h, de l'air chaud à 13 h seulement.
 */
async function variedForecast(page: Page, quiet = false) {
  const local = (unix: number) => Number.parseInt(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "numeric", hourCycle: "h23" }).format(unix * 1000), 10);
  await page.route("https://api.open-meteo.com/v1/forecast*", (route) => {
    if (new URL(route.request().url()).searchParams.get("models")?.includes(",")) return route.fallback();
    const start = Math.floor(Date.now() / 3_600_000) * 3600 - 3 * 3600;
    const time = Array.from({ length: 168 }, (_, i) => start + i * 3600);
    const by = (value: (hour: number) => number | null) => time.map((t) => value(local(t)));
    return route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: {
        latitude: 45.0014, longitude: 6.2978, elevation: 3135, timezone: "Europe/Paris",
        hourly_units: {
          time: "unixtime", temperature_2m: "°C", wind_speed_10m: "km/h", wind_gusts_10m: "km/h", wind_direction_10m: "°",
          precipitation: "mm", snowfall: "cm", cloud_cover: "%", freezing_level_height: "m", weather_code: "wmo code",
        },
        hourly: {
          time, temperature_2m: by(() => -5), wind_speed_10m: by(() => 15), wind_gusts_10m: by((h) => (h === 12 ? null : 30 + h)),
          wind_direction_10m: by(() => 315), precipitation: by((h) => (h >= 8 && h <= 14 ? 0.4 : 0)), snowfall: by((h) => (h >= 8 && h <= 14 ? 0.3 : 0)),
          cloud_cover: by(() => 80), freezing_level_height: by((h) => (h < 6 ? null : 2000 + h * 10)), weather_code: by((h) => (!quiet && h >= 8 && h <= 14 ? 73 : 3)),
        },
      },
    });
  });
}

test("la prévision se lit sans rien ouvrir : jour, lieu, altitude, source, phénomènes et extrêmes avec leur heure", async ({ page }) => {
  await variedForecast(page);
  await openWeather(page);
  await askAtCenter(page);
  const first = read(page);
  await expect(first).toBeVisible();
  await expect(page.getByRole("tabpanel").locator("details[open]")).toHaveCount(0);
  // Jour suivant : une journée entière, sans aucune heure de sortie connue.
  await page.getByRole("combobox", { name: "Jour" }).selectOption({ index: 2 });
  await expect(first).toContainText("Aucune date de sortie n’est notée");
  for (const words of ["Point 46.0000, 9.6000", "3 135 m", "modèle de terrain à 90 m", "Valable du", "Demandée le", "Weather data by Open-Meteo.com", "CC BY 4.0"]) await expect(first).toContainText(words);
  const phenomena = page.getByTestId("weather-phenomena");
  await expect(phenomena).toContainText("Neige modérée, de 8 h à 14 h");
  await expect(phenomena).toContainText("Journée affichée");
  const extremesBlock = page.getByTestId("weather-extremes");
  await expect(extremesBlock.locator("div", { hasText: "Température la plus basse" })).toContainText("−5 °C, à 0 h");
  await expect(extremesBlock.locator("div", { hasText: "Rafale la plus forte" })).toContainText("53 km/h, à 23 h, 1 h sans donnée");
  await expect(extremesBlock.locator("div", { hasText: "Précipitations, cumul" })).toContainText("2,8 mm");
  await expect(extremesBlock.locator("div", { hasText: "Isotherme 0 °C le plus bas" })).toContainText("2 060 m, à 6 h, 6 h sans donnée");
  await expect(first).toContainText("pas un feu vert");
  await expect(first.getByRole("button", { name: "Lire les bulletins d’avalanche, plus bas" })).toBeVisible();
  await expect(first).not.toContainText(/\bsûre?s?\b|idéal|beau temps/i);
});

test("une valeur que le modèle ne donne pas du tout est écrite « non fourni »", async ({ page }) => {
  await openWeather(page);
  await askAtCenter(page);
  // Dernier jour : l'isotherme 0 °C n'y est pas du tout fourni.
  const days = page.getByRole("combobox", { name: "Jour" });
  // Compter les jours seulement une fois la prévision arrivée : avant, la liste est vide et l'index vaudrait -1.
  await expect(page.getByTestId("weather-extremes")).toBeVisible();
  await expect(days.locator("option")).not.toHaveCount(0);
  await days.selectOption({ index: (await days.locator("option").count()) - 1 });
  await expect(page.getByTestId("weather-extremes").locator("div", { hasText: "Isotherme 0 °C le plus bas" })).toContainText("non fourni");
  await expect(page.getByTestId("weather-extremes").locator("div", { hasText: "Isotherme 0 °C le plus haut" })).toContainText("non fourni");
});

test("aucun phénomène : c'est dit pour ces heures, sans en faire une absence de risque", async ({ page }) => {
  await variedForecast(page, true);
  await openWeather(page);
  await askAtCenter(page);
  await expect(page.getByTestId("weather-phenomena")).toContainText("Aucune précipitation, aucun brouillard ni orage n’est écrit pour ces heures");
  await expect(page.getByTestId("weather-phenomena")).toContainText("Ce n’est pas une absence de risque");
});

test("la frise : une heure à la souris puis au clavier, l'écart avec l'heure d'avant est annoncé, une donnée manquante reste n. f.", async ({ page }) => {
  await variedForecast(page);
  await openWeather(page);
  await askAtCenter(page);
  await page.getByRole("combobox", { name: "Jour" }).selectOption({ index: 2 });
  const strip = page.getByRole("group", { name: /Heure par heure/ });
  await expect(strip.getByRole("radio")).toHaveCount(24);
  const radio = (hour: number) => strip.getByRole("radio", { name: new RegExp(`^${hour} h,`) });
  const column = (hour: number) => page.locator(".wx-col", { has: page.getByRole("radio", { name: new RegExp(`^${hour} h,`) }) });
  await expect(page.getByTestId("weather-chosen")).toContainText("Aucune heure choisie");

  await radio(9).click();
  const gap = page.getByTestId("weather-gap");
  await expect(page.getByTestId("weather-chosen").getByRole("heading", { name: "À 9 h" })).toBeVisible();
  await expect(gap).toContainText("première heure choisie");
  await expect(gap).toHaveAttribute("role", "status");

  // Clavier : la flèche choisit l'heure suivante, le focus reste visible sur la colonne.
  await page.keyboard.press("ArrowRight");
  await expect(radio(10)).toBeChecked();
  await expect(radio(10)).toBeFocused();
  await expect(gap).toContainText("Rafales 40 km/h, 1 de plus qu’à 9 h");
  await expect(gap).toContainText("Température −5 °C, comme à 9 h");
  await expect(column(10)).toHaveCSS("outline-style", "solid");
  const box = (await radio(10).boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);

  // Heure sans rafale : « n. f. » écrit, motif en pointillés, jamais un zéro ni une barre vide.
  await radio(12).click();
  await expect(gap).toContainText("Rafales n. f. à 12 h, écart non calculable");
  await expect(column(12).locator(".wx-gust")).toHaveText("n. f.");
  await expect(column(12).locator(".wx-bar i")).toHaveCSS("border-top-style", "dashed");
  await expect(page.getByTestId("weather-chosen").locator("dd.wx-nf")).toContainText("n. f.");
  await radio(13).click();
  await expect(gap).toContainText("Rafales 43 km/h, écart non calculable : n. f. à 12 h");

  // La frise défile à l'intérieur d'elle-même, jamais la page ni le panneau.
  const overflow = await page.evaluate(() => {
    const scroll = document.querySelector(".wx-scroll")!;
    const panel = document.querySelector(".panel")!;
    return { frise: scroll.scrollWidth - scroll.clientWidth, page: document.documentElement.scrollWidth - window.innerWidth, panel: panel.scrollWidth - panel.clientWidth };
  });
  expect(overflow.frise).toBeGreaterThan(0);
  expect(overflow.page).toBeLessThanOrEqual(0);
  expect(overflow.panel).toBeLessThanOrEqual(0);

  // L'heure choisie survit à un changement d'onglet.
  await page.getByRole("tab", { name: "Trace" }).click();
  await page.getByRole("tab", { name: "Météo" }).click();
  await expect(radio(13)).toBeChecked();
});

test.describe("avec une trace et la date de la sortie", () => {
  const dayFromNow = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  async function conditionsWith(page: Page, date: string | null) {
    await openMap(page);
    await importTrack(page, "montee-fictive.gpx");
    await page.getByRole("tab", { name: "Préparer" }).click();
    if (date) {
      await goToStep(page, "Objectif");
      await page.getByLabel("Date de départ").fill(date);
      await goToStep(page, "Itinéraire");
      await page.getByLabel("Heure de départ").fill("07:00");
    }
    await goToStep(page, "Conditions");
  }
  const day = (page: Page) => page.getByRole("combobox", { name: "Jour" });

  test("le point haut de la trace se propose, avec son altitude à côté de celle de la prévision", async ({ page, network }) => {
    await conditionsWith(page, null);
    await page.getByRole("button", { name: "Prendre le point haut de la trace" }).click();
    await expect(page.getByTestId("weather-point")).toHaveText(/^\d+\.\d{4}, \d+\.\d{4}$/);
    await page.waitForTimeout(500);
    expect(asked(network)).toEqual([]);
    await request(page).click();
    await expect(read(page)).toContainText("Point haut de ta trace");
    await expect(read(page)).toContainText("lue dans ta trace");
    await expect(read(page)).toContainText("AlpiSafe ne corrige rien");
    await expect(read(page)).toContainText("3 135 m");
  });

  test("la date de la sortie choisit le jour, dit que c'est le sien, et suit un changement de date", async ({ page }) => {
    await variedForecast(page);
    await conditionsWith(page, dayFromNow(1));
    await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
    await request(page).click();
    await expect(read(page)).toContainText("C’est le jour de ta sortie");
    const chosenLabel = await day(page).locator("option:checked").textContent();
    // Heures de la sortie : colonnes marquées, passages nommés, phénomènes lus sur ces heures seulement.
    const marked = page.locator('.wx-col[data-outing="true"]');
    expect(await marked.count()).toBeGreaterThan(0);
    await expect(page.locator(".wx-names", { hasText: "Départ" })).toHaveCount(1);
    // La bande s'ouvre sur le départ, pas sur 0 h.
    const start = (await page.locator(".wx-col", { has: page.locator(".wx-names", { hasText: "Départ" }) }).boundingBox())!;
    const strip = (await page.locator(".wx-scroll").boundingBox())!;
    expect(start.x).toBeGreaterThanOrEqual(strip.x);
    expect(start.x + start.width).toBeLessThanOrEqual(strip.x + strip.width + 1);
    await expect(page.getByTestId("weather-phenomena")).toContainText("Heures de ta sortie, de 7 h à");
    await expect(page.getByTestId("weather-phenomena")).toContainText("Neige modérée, de 8 h à");
    await expect(page.getByTestId("passage-weather")).toBeVisible();

    // Autre jour choisi à la main : ce n'est plus dit comme celui de la sortie.
    await day(page).selectOption({ index: 4 });
    await expect(read(page)).toContainText("Ce n’est pas le jour de ta sortie");
    await expect(page.locator('.wx-col[data-outing="true"]')).toHaveCount(0);
    await expect(page.getByTestId("weather-phenomena")).toContainText("Ce jour n’est pas celui de ta sortie");

    // Une nouvelle date de sortie reprend la main : le choix fait pour l'ancienne ne vaut plus.
    await goToStep(page, "Objectif");
    await page.getByLabel("Date de départ").fill(dayFromNow(2));
    await goToStep(page, "Conditions");
    await expect(read(page)).toContainText("C’est le jour de ta sortie");
    expect(await day(page).locator("option:checked").textContent()).not.toBe(chosenLabel);
  });

  test("date de sortie hors de la prévision : aucune valeur avant que tu choisisses un jour toi-même", async ({ page }) => {
    await conditionsWith(page, dayFromNow(40));
    await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
    await request(page).click();
    const first = read(page);
    await expect(first).toBeVisible();
    await expect(first).toContainText("hors de la prévision");
    await expect(first).toContainText("couvre du");
    await expect(page.getByTestId("weather-alerts")).toContainText("est hors de la prévision");
    await expect(day(page)).toHaveValue("");
    await expect(day(page).locator("option").first()).toHaveText("Choisis un jour");
    // Rien de chiffré : ni phénomène, ni extrême, ni frise, ni tableau, ni heure de passage.
    await expect(page.getByTestId("weather-phenomena")).toHaveCount(0);
    await expect(page.getByTestId("weather-extremes")).toHaveCount(0);
    await expect(page.locator(".wx-frise").getByRole("radio")).toHaveCount(0);
    await expect(page.getByTestId("passage-weather")).toHaveCount(0);
    await expect(page.getByRole("tabpanel")).not.toContainText(/°C|km\/h/);

    await day(page).selectOption({ index: 1 });
    await expect(page.getByTestId("weather-phenomena")).toBeVisible();
    await expect(first).toContainText("Ce n’est pas le jour de ta sortie");
    await expect(page.locator(".wx-frise").getByRole("radio").first()).toBeVisible();
  });

  test("une date passée est hors de la prévision aussi", async ({ page }) => {
    await conditionsWith(page, dayFromNow(-30));
    await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
    await request(page).click();
    await expect(read(page)).toContainText("hors de la prévision");
    await expect(page.locator(".wx-frise").getByRole("radio")).toHaveCount(0);
  });
});
