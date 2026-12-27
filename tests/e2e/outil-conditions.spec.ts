import type { Page } from "@playwright/test";
import { expect, fixture, test } from "./support";

const PATH = "/fr/outils/debits-et-glace";
const hours = (n: number) => Math.floor(Date.now() / 1000) - n * 3600;

type Reading = { value: number; measuredAt: number; method: string | null };
const station = (over: Partial<{ code: string; label: string; river: string; distanceKm: number; height: Reading | null; flow: Reading | null; influenceNote: string | null }> = {}) => ({
  code: "X0015010", label: "La Guisane au Monêtier-les-Bains [Le Casset] (station fictive)", river: "La Guisane", commune: "MONETIER-LES-BAINS", lat: 44.98, lng: 6.48,
  influenceNote: null, distanceKm: 9.8, height: { value: 411, measuredAt: hours(0.5), method: "Mesurée" }, flow: { value: 1170, measuredAt: hours(0.5), method: "Calculée" }, ...over,
});

/** Réponses fictives du relais : les parcours ne sollicitent jamais Hub'Eau. */
async function hydro(page: Page, body: unknown, status = 200) {
  const asked: string[] = [];
  await page.route("**/api/hydro/fr**", (route) => {
    asked.push(route.request().url());
    return route.fulfill({ status, json: body });
  });
  return asked;
}

/** Sept jours de températures fictives du modèle, à la forme de la réponse d'Open-Meteo. */
async function frost(page: Page) {
  const asked: string[] = [];
  await page.route("https://api.open-meteo.com/**", (route) => {
    const url = new URL(route.request().url());
    if (!url.searchParams.has("past_days")) return route.fallback();
    asked.push(route.request().url());
    const end = Math.floor(Date.now() / 3_600_000) * 3600 + 24 * 3600;
    const times = Array.from({ length: 192 }, (_, i) => end - (192 - i) * 3600);
    return route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: { elevation: 2150, hourly_units: { time: "unixtime", temperature_2m: "°C" }, hourly: { time: times, temperature_2m: times.map((_, i) => (i % 24 < 12 ? -6 : 1)) } },
    });
  });
  return asked;
}

async function chooseStart(page: Page) {
  await page.goto(PATH);
  await page.getByLabel("Lieu du départ").fill("col fictif");
  await page.getByRole("button", { name: "Chercher le lieu" }).click();
  await page.getByRole("button", { name: "Choisir Col Fictif" }).click();
  await expect(page.getByTestId("chosen-start")).toContainText("Col Fictif");
}

test("répond 200, h1 et titre distincts, canonique, listée dans Outils", async ({ page, request }) => {
  expect((await request.get(PATH)).status()).toBe(200);
  await page.goto(PATH);
  expect(await page.title()).not.toBe(await page.locator("h1").innerText());
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/fr\/outils\/debits-et-glace$/);
  await page.goto("/fr/outils");
  await expect(page.getByRole("article").getByRole("link", { name: "Débits et repère de gel pour une sortie hors neige" })).toBeVisible();
});

test("sans départ choisi, rien ne part et la page le dit", async ({ page, network }) => {
  const asked = await hydro(page, { status: "none", radiusKm: 15 });
  await page.goto(PATH);
  await expect(page.getByText("Choisis d’abord un départ.")).toBeVisible();
  expect(asked).toEqual([]);
  expect(network.requests.filter((r) => /open-meteo|hubeau/.test(r.url))).toEqual([]);
});

test("les stations : valeur, date et heure de la mesure, source, lien officiel, limites ; point arrondi, jamais Hub'Eau en direct", async ({ page, network }) => {
  const asked = await hydro(page, { status: "ok", radiusKm: 15, receivedAt: Date.now(), stations: [station()] });
  await chooseStart(page);
  await page.getByRole("button", { name: "Chercher les stations proches" }).click();
  const list = page.getByTestId("hydro-list");
  await expect(list).toContainText("La Guisane au Monêtier-les-Bains");
  await expect(list).toContainText("9,8 km du point choisi");
  await expect(list).toContainText("Hauteur d’eau : 0,41 m, mesure du");
  await expect(list).toContainText("Débit : 1,17 m³/s, mesure du");
  await expect(list).toContainText("(calculée)");
  await expect(list.getByRole("link", { name: /Fiche officielle de la station La Guisane/ })).toHaveAttribute("href", "https://hydro.eaufrance.fr/stationhydro/X0015010/fiche");
  const section = page.getByTestId("hydro-section");
  await expect(section).toContainText("Une station en aval ne dit pas le débit dans le canyon");
  await expect(section).toContainText("Un orage ou une fonte en amont");
  await expect(section).toContainText("Les lâchers d’eau des barrages");
  await expect(section).toContainText("Licence Ouverte Etalab 2.0");
  expect(asked).toHaveLength(1);
  const url = new URL(asked[0]);
  expect(url.searchParams.get("lat")).toBe("45.06");
  expect(url.searchParams.get("lng")).toBe("6.41");
  expect(network.requests.some((r) => r.url.includes("hubeau.eaufrance.fr"))).toBe(false);
});

test("une mesure ancienne est signalée, une mesure trop ancienne ne montre pas sa valeur", async ({ page }) => {
  await hydro(page, {
    status: "ok", radiusKm: 15, receivedAt: Date.now(),
    stations: [
      station({ code: "A1", label: "Station ancienne fictive", height: { value: 300, measuredAt: hours(6), method: "Mesurée" }, flow: null }),
      station({ code: "B2", label: "Station périmée fictive", height: { value: 777, measuredAt: hours(60), method: "Mesurée" }, flow: null }),
    ],
  });
  await chooseStart(page);
  await page.getByRole("button", { name: "Chercher les stations proches" }).click();
  const list = page.getByTestId("hydro-list");
  await expect(list).toContainText("Mesure ancienne (plus de 3 h)");
  await expect(list).toContainText("Dernière mesure vieille de plus de 48 h : la valeur n’est pas affichée.");
  await expect(list).not.toContainText("0,78 m");
  await expect(list).toContainText("Débit : aucune mesure lue");
});

test("la remarque d'influence de la station est recopiée telle quelle", async ({ page }) => {
  await hydro(page, { status: "ok", radiusKm: 15, receivedAt: Date.now(), stations: [station({ influenceNote: "Influence forte (aménagement hydroélectrique fictif)." })] });
  await chooseStart(page);
  await page.getByRole("button", { name: "Chercher les stations proches" }).click();
  await expect(page.getByTestId("hydro-list")).toContainText("Remarque de la source : Influence forte (aménagement hydroélectrique fictif).");
});

test("aucune station proche : on le dit, sans rien afficher à la place", async ({ page }) => {
  await hydro(page, { status: "none", radiusKm: 15 });
  await chooseStart(page);
  await page.getByRole("button", { name: "Chercher les stations proches" }).click();
  await expect(page.getByTestId("hydro-none")).toContainText("Aucune station hydrométrique en service dans un rayon de 15 km");
  await expect(page.getByTestId("hydro-list")).toHaveCount(0);
});

test("hors de France : le dit, avec le lien de l'OFEV pour la Suisse", async ({ page }) => {
  await hydro(page, { status: "out" });
  await chooseStart(page);
  await page.getByRole("button", { name: "Chercher les stations proches" }).click();
  await expect(page.getByTestId("hydro-out")).toContainText("hors de France");
  await expect(page.getByRole("link", { name: "Stations de l’OFEV (hydrodaten.admin.ch)" })).toBeVisible();
});

test("la source ne répond pas : message net, aucune valeur à la place", async ({ page }) => {
  await hydro(page, { status: "failed" }, 502);
  await chooseStart(page);
  await page.getByRole("button", { name: "Chercher les stations proches" }).click();
  await expect(page.getByTestId("hydro-failed")).toContainText("Hub’Eau n’a pas répondu");
  await expect(page.getByTestId("hydro-list")).toHaveCount(0);
});

test("repère de gel : tableau du modèle étiqueté, altitude retenue, limites, aucun verdict sur la glace", async ({ page }) => {
  const asked = await frost(page);
  await chooseStart(page);
  await page.getByLabel("Altitude du départ en mètres (facultative)").fill("2200");
  await page.getByRole("button", { name: "Calculer le repère de gel" }).click();
  const result = page.getByTestId("frost-result");
  await expect(result).toContainText("Altitude demandée : 2200 m ; le modèle a retenu 2150 m.");
  await expect(result.locator("tbody tr")).toHaveCount(7);
  await expect(result).toContainText("−6 °C");
  await expect(result).toContainText("Sur les 72 dernières heures du modèle : 36 heures sous 0 °C sur 72 heures connues.");
  await expect(result).toContainText("modèle DWD ICON d’Open-Meteo");
  const section = page.getByTestId("frost-section");
  await expect(section).toContainText("Il ne dit pas si la glace est formée, ni si elle tient");
  await expect(section).toContainText("Weather data by Open-Meteo.com");
  await expect(section.getByRole("link", { name: /récits datés/ })).toHaveAttribute("href", /camptocamp/);
  await expect(result).not.toContainText(/glace (est )?(formée|bonne)/);
  const url = new URL(asked[0]);
  expect(url.searchParams.get("past_days")).toBe("7");
  expect(url.searchParams.get("elevation")).toBe("2200");
});

test("repère de gel : service occupé ou en panne, aucun repère inventé", async ({ page, network }) => {
  await chooseStart(page);
  // La météo est une page du site : plus un onglet des outils de la carte.
  await expect(page.getByText("partent vers Open-Meteo, comme pour la page Météo.", { exact: false })).toBeVisible();
  network.down.add("weather-busy");
  await page.getByRole("button", { name: "Calculer le repère de gel" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "trop de demandes" })).toBeVisible();
  await expect(page.getByTestId("frost-result")).toHaveCount(0);
  network.down.delete("weather-busy");
  network.down.add("weather");
  await page.getByRole("button", { name: "Calculer le repère de gel" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Open-Meteo n’a pas répondu" })).toBeVisible();
});

test("une trace GPX donne le départ et son altitude", async ({ page }) => {
  await frost(page);
  await page.goto(PATH);
  await page.getByLabel("Ou une trace GPX").setInputFiles(fixture("deux-segments-fictif.gpx"));
  await expect(page.getByTestId("chosen-start")).toContainText("45.9200, 6.8700");
  await expect(page.getByLabel("Altitude du départ en mètres (facultative)")).toHaveValue("1040");
});

test("un fichier qui n'est pas un GPX est refusé en clair", async ({ page }) => {
  await page.goto(PATH);
  await page.getByLabel("Ou une trace GPX").setInputFiles(fixture("invalide.gpx"));
  await expect(page.getByText("n’a pas pu être lu comme une trace GPX")).toBeVisible();
  await expect(page.getByTestId("chosen-start")).toHaveCount(0);
});

test("à 375 px de large, la page ne déborde pas, même avec les résultats", async ({ page }) => {
  await hydro(page, { status: "ok", radiusKm: 15, receivedAt: Date.now(), stations: [station()] });
  await frost(page);
  await page.setViewportSize({ width: 375, height: 700 });
  await chooseStart(page);
  await page.getByRole("button", { name: "Chercher les stations proches" }).click();
  await page.getByRole("button", { name: "Calculer le repère de gel" }).click();
  await expect(page.getByTestId("frost-result")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("la page Sources cite Hub'Eau avec sa licence et la date de lecture", async ({ page }) => {
  await page.goto("/fr/sources");
  const row = page.getByRole("row", { name: /Hub’Eau, cours d’eau/ });
  await expect(row).toContainText("Licence Ouverte Etalab 2.0");
  await expect(row).toContainText("22/12/2026");
  await expect(row.getByRole("link", { name: /Hub’Eau/ })).toHaveAttribute("href", /hubeau\.eaufrance\.fr/);
});

for (const [width, height] of [[1440, 900], [375, 812]] as const) {
  test(`après « Choisir », les conditions arrivent dans la fenêtre (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await chooseStart(page);
    await expect(page.getByTestId("chosen-start")).toBeInViewport();
    await expect(page.getByRole("button", { name: "Chercher les stations proches" })).toBeInViewport();
    await expect(page.getByTestId("place-results")).toHaveCount(0);
    const size = (name: string) => page.getByRole("heading", { level: 2, name }).evaluate((el) => getComputedStyle(el).fontSize);
    const limits = await size("Ce que ça ne dit pas");
    for (const name of ["Choisir le départ", "Conditions près de ce départ"]) expect(await size(name)).toBe(limits);
  });
}

test("à 375 px, les quatre colonnes du repère de gel se lisent sans défiler", async ({ page }) => {
  await frost(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await chooseStart(page);
  await page.getByRole("button", { name: "Calculer le repère de gel" }).click();
  const scroll = page.getByTestId("frost-result").locator(".table-scroll");
  await expect(scroll).toBeVisible();
  expect(await scroll.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});

test("lancer le gel pendant la recherche de stations ne rend pas le bouton des stations, et inversement", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/hydro/fr**", async (route) => {
    await held;
    await route.fulfill({ json: { status: "ok", radiusKm: 15, receivedAt: Date.now(), stations: [station()] } });
  });
  await frost(page);
  await chooseStart(page);
  const stations = page.getByRole("button", { name: "Chercher les stations proches" });
  await stations.click();
  await expect(stations).toBeDisabled();
  await page.getByTestId("frost-section").getByRole("button").first().click();
  await expect(page.locator(".frost-table")).toBeVisible();
  await expect(stations).toBeDisabled();
  await expect(page.getByTestId("hydro-section").getByRole("status").first()).not.toBeEmpty();
  release();
  await expect(page.getByTestId("hydro-list")).toBeVisible();
  await expect(stations).toBeEnabled();
});
