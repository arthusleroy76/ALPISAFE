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
  test(`onglet ${tab} : un morceau introuvable est dit, puis « Réessayer » l’affiche`, async ({ page }) => {
    await openMap(page);
    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    await page.getByRole("tab", { name: tab }).click();
    const panel = page.getByRole("tabpanel");
    await expect(panel.getByRole("alert").filter({ hasText: "n’a pas pu se charger" })).toBeVisible();
    await page.unroute("**/_next/static/**/*.js");
    await panel.getByRole("button", { name: "Réessayer" }).click();
    await expect(panel.getByRole("alert").filter({ hasText: "n’a pas pu se charger" })).toHaveCount(0);
    await expect(panel.getByText(ready, { exact: false }).first()).toBeVisible();
  });
}

test("trace ouverte : « Préparer » s’ouvre même si le réseau tombe ensuite", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await expect(page.getByTestId("stat-distance")).toBeVisible();
  await page.waitForTimeout(1500);
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.getByRole("tab", { name: "Préparer" }).click();
  await goToStep(page, "Objectif");
  await expect(page.getByRole("tabpanel").getByRole("alert").filter({ hasText: "n’a pas pu se charger" })).toHaveCount(0);
});
