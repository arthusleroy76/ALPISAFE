import type { Page } from "@playwright/test";
import { expect, goToStep, importTrack, openMap, test } from "./support";

/**
 * Les onglets « Préparer », « Explorer » et « Météo » ne sont chargés qu'à leur ouverture : un morceau de code
 * qui n'arrive pas se dit à l'écran et se redemande, sans recharger la page (la trace ouverte reste).
 */
test.use({ serviceWorkers: "block" });

for (const { tab, ready } of [
  { tab: "Préparer", ready: "Sorties enregistrées" },
  { tab: "Explorer", ready: "Autour du centre de la carte" },
  { tab: "Météo", ready: "Prendre le centre de la carte" },
]) {
  test(`onglet ${tab} : un morceau introuvable est dit, puis « Réessayer » l’affiche et y place le clavier`, async ({ page }) => {
    await openMap(page);
    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    await page.getByRole("tab", { name: tab }).click();
    const panel = page.getByRole("tabpanel");
    await expect(panel.getByRole("alert").filter({ hasText: "n’a pas pu se charger" })).toBeVisible();
    await panel.getByRole("button", { name: "Réessayer" }).click();
    // Second échec : on propose aussi de recharger, et le clavier reste sur la commande.
    await expect(panel.getByRole("button", { name: "Recharger la page" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Réessayer" })).toBeFocused();
    await page.unroute("**/_next/static/**/*.js");
    await page.keyboard.press("Enter");
    await expect(panel.getByRole("alert").filter({ hasText: "n’a pas pu se charger" })).toHaveCount(0);
    await expect(panel.getByText(ready, { exact: false }).first()).toBeVisible();
    // Le clavier arrive sur le bloc affiché, pas en haut de la page.
    await expect(panel.locator(":focus")).toContainText(ready);
  });
}

/** Coupe tout nouveau morceau de code, puis ouvre chaque onglet : son contenu doit déjà être là. */
async function opensOffline(page: Page, tabs: Array<[string, string]>) {
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  const panel = page.getByRole("tabpanel");
  for (const [tab, ready] of tabs) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(panel.getByText(ready, { exact: false }).first()).toBeVisible();
  }
}

test("après un premier geste, les onglets s’ouvrent même si le réseau tombe", async ({ page }) => {
  await openMap(page);
  await page.keyboard.press("Shift");
  await page.waitForTimeout(1500);
  await opensOffline(page, [["Explorer", "Autour du centre de la carte"], ["Météo", "Prendre le centre de la carte"], ["Préparer", "Sorties enregistrées"]]);
});

test("trace ouverte : « Préparer », « Météo » et « Explorer » s’ouvrent même si le réseau tombe ensuite", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await expect(page.getByTestId("stat-distance")).toBeVisible();
  await page.waitForTimeout(1500);
  await opensOffline(page, [["Météo", "Prendre le centre de la carte"], ["Explorer", "Autour du centre de la carte"]]);
  await page.getByRole("tab", { name: "Préparer" }).click();
  await goToStep(page, "Objectif");
});

test("sorties enregistrées : leur préparation arrive sans attendre de geste", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Préparer" }).click();
  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();
  await openMap(page);
  await page.waitForTimeout(1500);
  // Le premier geste est ici le toucher de l'onglet, réseau déjà coupé.
  await opensOffline(page, [["Préparer", "Sorties enregistrées"]]);
  await expect(page.getByRole("tabpanel").getByRole("alert")).toHaveCount(0);
});
