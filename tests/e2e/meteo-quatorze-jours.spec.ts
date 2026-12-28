import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, importTrack, openMap, test, type Network } from "./support";

const pastRequests = (network: Network) => network.requests.filter((r) => r.url.includes("past_days=13"));
const fold = (page: Page) => page.locator("summary", { hasText: "Les 14 derniers jours" });

async function askForecast(page: Page) {
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await page.getByRole("button", { name: "Demander la prévision" }).click();
  await expect(page.getByRole("heading", { name: "À approfondir" })).toBeVisible();
}

test("sans trace, pas de bloc des 14 derniers jours", async ({ page }) => {
  await openMap(page);
  await askForecast(page);
  await expect(fold(page)).toHaveCount(0);
});

for (const width of [412, 1280]) {
  test(`14 derniers jours à ${width} px : au clic, aux altitudes de la trace, sans défilement horizontal`, async ({ page, network }) => {
    await page.setViewportSize({ width, height: 900 });
    await openMap(page);
    await importTrack(page, "montee-fictive.gpx");
    await askForecast(page);
    await fold(page).click();
    const block = page.getByTestId("past-days");
    await expect(block.getByText("des points de ta trace partent", { exact: false })).toContainText("45.0000, 6.0000");
    expect(pastRequests(network)).toEqual([]);

    await block.getByRole("button", { name: "Voir les 14 derniers jours" }).click();
    await expect(block.getByRole("listitem").filter({ hasText: "mini" })).toHaveCount(14);
    expect(new URL(pastRequests(network)[0].url).searchParams.get("elevation")).toBe("1000,1300,1600");
    await expect(block).toContainText(/Dernière chute d’après le modèle : 9 cm du .+ au .+\. Compte les jours avec au moins 1 cm \(seuil d’AlpiSafe\)\./);
    await expect(block).toContainText(/Pendant ces jours : rafale la plus forte calculée 80 km\/h, le .+, venant de NO\./);
    await expect(block).toContainText(/Nuits avec un minimum sous 0 °C \(du coucher au lever du soleil\) : (\d+) sur \1\./);
    await expect(block).toContainText(/jusqu’à \d{2} h \d{2}/);
    await expect(block).toContainText("Calcul d’un modèle, pas une mesure.");
    await expect(block).not.toContainText(/dégel|regel|qualité/i);
    await block.getByLabel("Altitude").selectOption({ index: 0 });
    await expect(block).toContainText("Jour par jour à 1 000 m");

    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    expect(await block.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).include("[data-testid=past-days]").analyze()).violations).toEqual([]);
    expect(pastRequests(network)).toHaveLength(1);
  });
}

test("le lendemain de la demande, le dit et propose de relire", async ({ page, network }) => {
  await page.clock.install();
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await askForecast(page);
  await fold(page).click();
  const block = page.getByTestId("past-days");
  await block.getByRole("button", { name: "Voir les 14 derniers jours" }).click();
  await expect(block).toContainText("Dernière chute");
  await expect(block).not.toContainText("La date a changé");
  await page.clock.fastForward("25:00:00");
  await expect(block).toContainText("La date a changé depuis cette demande.");
  await block.getByRole("button", { name: "Relire les 14 derniers jours" }).click();
  await expect.poll(() => pastRequests(network).length).toBe(2);
});
