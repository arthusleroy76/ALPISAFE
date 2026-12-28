import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, goToStep, importTrack, openMap, openSearch, test, type Network } from "./support";

const synthesis = (page: Page) => page.getByTestId("synthesis");
const line = (page: Page, id: string) => page.getByTestId(`synthesis-${id}`);
const gather = (page: Page) => synthesis(page).getByRole("button", { name: "Rassembler les infos" });
const sentOut = (network: Network) => network.requests.filter((r) => /open-meteo\.com\/v1\/forecast|\/api\/avalanche|\/api\/webcams/.test(r.url));

const toggle = (page: Page) => synthesis(page).getByRole("button", { name: /^Synthèse de la sortie/ });
const openSynthesis = async (page: Page) => {
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
};

async function openPrepare(page: Page) {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await openSynthesis(page);
}

test("sans trace, pas de synthèse ; avec une trace, rien n'est chargé ni envoyé avant le clic", async ({ page, network }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(synthesis(page)).toHaveCount(0);

  await page.getByRole("tab", { name: "Sortie" }).click();
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(synthesis(page)).toBeVisible();
  await expect(toggle(page)).toContainText("rubriques non chargées");
  await openSynthesis(page);
  for (const id of ["weather", "avalanche", "webcams"]) await expect(line(page, id)).toContainText("Non chargé");
  await expect(line(page, "huts")).toContainText("Aucun refuge ajouté");
  await expect(synthesis(page).getByText("Rien ne part avant ton clic", { exact: false })).toBeVisible();
  await expect(synthesis(page).getByText("hauteur de neige mesurée", { exact: false })).toBeVisible();
  await expect(synthesis(page).getByText("À vérifier par toi")).toBeVisible();
  await page.waitForTimeout(600);
  expect(sentOut(network)).toEqual([]);
});

test("rassembler les infos : chaque rubrique dit sa source, sa date, et ce qu'elle ne trouve pas", async ({ page, network }) => {
  await openPrepare(page);
  await synthesis(page).getByLabel("Massif pour le bulletin français").selectOption({ label: "Belledonne" });
  await expect(gather(page)).toBeEnabled();
  await gather(page).click();

  await expect(line(page, "weather")).toContainText("Prévision du point 45.0000, 6.0000");
  await expect(line(page, "weather")).toContainText("Derniers calculs des modèles");
  await expect(line(page, "weather")).toContainText("Open-Meteo");

  const avalanche = line(page, "avalanche");
  await expect(avalanche).toContainText("Météo-France : Belledonne");
  await expect(avalanche).toContainText("Degré 3 sur 5");
  await expect(avalanche).toContainText("Diffusé le");
  await expect(avalanche).toContainText("Valable jusqu’au");
  await expect(avalanche).toContainText("Orientations citées par le bulletin : N, NE, NO");
  await expect(avalanche).toContainText("Ta trace va de 1000 à 1600 m");
  await expect(avalanche).toContainText("À croiser toi-même");
  // Le bulletin suisse ne couvre pas ce point : le dire, jamais le combler.
  await expect(avalanche).toContainText("SLF : aucun bulletin pour ce point");
  await expect(avalanche).not.toContainText(/\bsûr\b|feu vert/i);

  await expect(line(page, "webcams")).toContainText("Windy");
  await expect(line(page, "webcams")).not.toContainText("Non chargé");

  const forecasts = network.requests.filter((r) => r.url.includes("/v1/forecast") && !new URL(r.url).searchParams.get("models")?.includes(","));
  expect(forecasts).toHaveLength(1);
  expect(Object.fromEntries(new URL(forecasts[0].url).searchParams)).toMatchObject({ latitude: "45.0000", longitude: "6.0000" });
});

test("bulletin périmé : dit périmé, sans reprendre le niveau", async ({ page, network }) => {
  network.down.add("bra-expired");
  await openPrepare(page);
  await synthesis(page).getByLabel("Massif pour le bulletin français").selectOption({ label: "Belledonne" });
  await gather(page).click();
  await expect(line(page, "avalanche")).toContainText("Bulletin périmé");
  await expect(line(page, "avalanche")).not.toContainText("Degré 3 sur 5");
  await expect(line(page, "avalanche").getByText("Périmé", { exact: true })).toBeVisible();
});

test("récits : un lien de recherche camptocamp, aucun récit recopié ni date inventée", async ({ page }) => {
  await openPrepare(page);
  const stories = line(page, "stories");
  await expect(stories.getByRole("link", { name: /camptocamp/ })).toHaveAttribute("href", /^https:\/\/www\.camptocamp\.org\//);
  await expect(stories).toContainText("ne recopie aucun récit");
  await expect(stories).toContainText("Lien seulement");
});

test("une recherche de webcams faite ailleurs ne s'affiche pas comme celle du départ de la trace", async ({ page }) => {
  await openPrepare(page);
  await openSearch(page, "Webcams");
  await page.getByRole("region", { name: "Webcams" }).getByRole("button", { name: "Voir les webcams autour du centre" }).click();
  await expect(page.getByRole("region", { name: "Webcams" }).getByText("demande du", { exact: false })).toBeVisible();
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(line(page, "webcams")).toContainText("Non chargé");
});

/** Réponses fictives du relais Hub'Eau et du modèle : les adresses demandées sont rendues, rien ne sort. */
async function offSnowAnswers(page: Page) {
  const asked: string[] = [];
  await page.route("**/api/hydro/fr**", (route) => {
    asked.push(route.request().url());
    const measuredAt = Math.floor(Date.now() / 1000) - 1800;
    return route.fulfill({
      json: {
        status: "ok", radiusKm: 15, receivedAt: Date.now(),
        stations: [{
          code: "X0015010", label: "Torrent fictif au Pont Fictif", river: "Torrent fictif", commune: "FICTIVE", lat: 45.01, lng: 6.01, influenceNote: null, distanceKm: 3.2,
          height: { value: 411, measuredAt, method: "Mesurée" }, flow: { value: 1170, measuredAt, method: "Calculée" },
        }],
      },
    });
  });
  await page.route("**/api/hydro/fr/vigilance**", (route) => {
    asked.push(route.request().url());
    return route.fulfill({ json: { status: "none", publishedAt: Math.floor(Date.now() / 1000), radiusKm: 15, receivedAt: Date.now() } });
  });
  await page.route("https://api.open-meteo.com/**", (route) => {
    if (!new URL(route.request().url()).searchParams.has("past_days")) return route.fallback();
    asked.push(route.request().url());
    const end = Math.floor(Date.now() / 3_600_000) * 3600 + 24 * 3600;
    const time = Array.from({ length: 192 }, (_, i) => end - (192 - i) * 3600);
    return route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: { elevation: 1010, hourly_units: { time: "unixtime", temperature_2m: "°C" }, hourly: { time, temperature_2m: time.map((_, i) => (i % 24 < 12 ? -6 : 1)) } },
    });
  });
  return asked;
}
const offSnow = (page: Page) => page.getByTestId("synthesis-off-snow");
const openOffSnow = (page: Page) => offSnow(page).locator("summary").click();

test("débits et gel : repliés, rien ne part avant leurs boutons, puis le départ de la trace et son altitude", async ({ page }) => {
  const asked = await offSnowAnswers(page);
  await openPrepare(page);
  await expect(offSnow(page)).toContainText("Débits et repère de gel, à la demande");
  await expect(page.getByTestId("off-snow-conditions")).toHaveCount(0);
  await openOffSnow(page);
  await expect(offSnow(page).getByRole("button", { name: "Chercher les stations proches" })).toBeVisible();
  expect(asked).toEqual([]);

  await offSnow(page).getByRole("button", { name: "Chercher les stations proches" }).click();
  await expect(page.getByTestId("hydro-list")).toContainText("À 3,2 km du départ");
  await expect(page.getByTestId("hydro-list")).toContainText("Débit : 1,17 m³/s, mesure du");
  await expect(page.getByTestId("hydro-section")).toContainText("Une station en aval ne dit pas le débit dans le canyon");
  await offSnow(page).getByRole("button", { name: "Calculer le repère de gel" }).click();
  await expect(page.getByTestId("frost-result")).toContainText("Altitude demandée : 1000 m ; le modèle a retenu 1010 m.");
  await expect(page.getByTestId("frost-section")).toContainText("Il ne dit pas si la glace est formée, ni si elle tient");

  // Un lien ouvert dans le même onglet ferait perdre une préparation pas encore enregistrée.
  for (const link of await offSnow(page).getByRole("link").all()) await expect(link).toHaveAttribute("target", "_blank");

  expect(asked).toHaveLength(3);
  const [hydro, vigilance, ice] = asked.map((url) => Object.fromEntries(new URL(url).searchParams));
  expect(hydro).toMatchObject({ lat: "45", lng: "6" });
  expect(vigilance).toMatchObject({ lat: "45", lng: "6" });
  expect(ice).toMatchObject({ latitude: "45.0000", longitude: "6.0000", elevation: "1000" });
});

test("débits et gel : les réponses restent quand on replie ou change d'étape ; « Rassembler les infos » ne les demande pas", async ({ page }) => {
  const asked = await offSnowAnswers(page);
  await openPrepare(page);
  await gather(page).click();
  await expect(line(page, "weather")).toContainText("Derniers calculs des modèles");
  expect(asked).toEqual([]);
  await openOffSnow(page);
  await offSnow(page).getByRole("button", { name: "Chercher les stations proches" }).click();
  await expect(page.getByTestId("hydro-list")).toBeVisible();
  await openOffSnow(page);
  await expect(page.getByTestId("hydro-list")).toBeHidden();
  await goToStep(page, "Itinéraire");
  await openOffSnow(page);
  await expect(page.getByTestId("hydro-list")).toBeVisible();
  expect(asked).toHaveLength(2);
});

test("débits et gel : ouverts avec leurs résultats, accessibles et sans débordement à 375 px", async ({ page }) => {
  await offSnowAnswers(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await openPrepare(page);
  await openOffSnow(page);
  await offSnow(page).getByRole("button", { name: "Chercher les stations proches" }).click();
  await offSnow(page).getByRole("button", { name: "Calculer le repère de gel" }).click();
  await expect(page.getByTestId("hydro-list")).toBeVisible();
  const scroll = page.getByTestId("frost-result").locator(".table-scroll");
  await expect(scroll).toBeVisible();
  expect(await scroll.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity));
  const results = await new AxeBuilder({ page }).include("[data-testid=synthesis-off-snow]").analyze();
  expect(results.violations).toEqual([]);
});

test("la synthèse est accessible, boutons de 44 px au moins", async ({ page }) => {
  await openPrepare(page);
  const box = await gather(page).boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  // Le contraste se mesure une fois les apparitions en fondu finies : au milieu, le texte est encore à demi transparent.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity));
  const results = await new AxeBuilder({ page }).include("[data-testid=synthesis]").analyze();
  expect(results.violations).toEqual([]);
});

test("fermée par défaut, la synthèse laisse la barre d'étapes dans le premier écran ; elle s'ouvre au clavier et reste ouverte d'une étape à l'autre", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "false");
  await expect(gather(page)).toBeHidden();

  await toggle(page).focus();
  await page.keyboard.press("Enter");
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
  await expect(gather(page)).toBeVisible();
  await goToStep(page, "Itinéraire");
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
  await expect(gather(page)).toBeVisible();
});

for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
  test(`la barre d'étapes reste sous 55 % de la fenêtre à ${size.width}×${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await openMap(page);
    await importTrack(page, "montee-fictive.gpx");
    await page.getByRole("tab", { name: "Organisation" }).click();
    const bar = page.getByRole("navigation", { name: "Étapes de la préparation" });
    await expect(bar).toBeVisible();
    expect((await bar.boundingBox())!.y).toBeLessThan(size.height * 0.55);
    expect((await toggle(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
}

test("vigilance crues : une sortie dans trois jours ne reprend pas le niveau du jour", async ({ page }) => {
  await offSnowAnswers(page);
  const now = Math.floor(Date.now() / 1000);
  await page.route("**/api/hydro/fr/vigilance**", (route) =>
    route.fulfill({ json: { status: "ok", publishedAt: now, radiusKm: 15, receivedAt: Date.now(), sections: [{ code: "AN41", name: "Arc fictif", level: 3, distanceKm: 1.4 }] } }));
  await openPrepare(page);
  await openOffSnow(page);
  await offSnow(page).getByRole("button", { name: "Chercher les stations proches" }).click();
  const vigilance = page.getByTestId("vigilance-result");
  await expect(vigilance).toContainText("niveau 3 sur 4 (orange)");

  await goToStep(page, "Objectif");
  await page.getByLabel("Date de départ").fill(new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10));
  await expect(vigilance).toContainText("ne couvre pas ton départ");
  await expect(page.getByTestId("hydro-list")).toContainText("Ta sortie est prévue après ces mesures");
  await expect(vigilance).not.toContainText(/sur 4|orange/);
});
