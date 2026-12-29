import type { Page } from "@playwright/test";
import { expect, goToStep, importTrack, openExplorer, openMap, searchZone, test } from "./support";

/**
 * « Organisation », « Conditions », « Lieux et couches » et la recherche d'itinéraire ne sont chargés qu'à leur
 * ouverture : un morceau de code qui n'arrive pas se dit à l'écran et se redemande, sans recharger la page
 * (la trace ouverte reste).
 */
test.use({ serviceWorkers: "block" });

const rail = (name: string) => (page: Page) => page.getByRole("tab", { name }).click();
const BLOCKS = {
  organisation: { name: "Organisation", open: rail("Organisation"), ready: "Sorties enregistrées" },
  lieux: { name: "Lieux et couches", open: openExplorer, ready: "Autour du centre de la carte" },
  conditions: { name: "Conditions", open: rail("Conditions"), ready: "Prendre le centre de la carte" },
  itineraires: { name: "Recherche dans la zone", open: searchZone, ready: "Activité" },
};

/** L’alerte du bloc, au premier comme au second échec. La recherche d’itinéraires, lancée réseau coupé, garde la sienne. */
const NOT_LOADED = /Ce bloc n’a (toujours )?pas pu se charger/;

for (const { name, open, ready } of Object.values(BLOCKS)) {
  test(`${name} : un morceau introuvable est dit, puis « Réessayer » l’affiche et y place le clavier`, async ({ page }) => {
    await openMap(page);
    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    await open(page);
    const panel = page.getByRole("tabpanel");
    await expect(panel.getByRole("alert").filter({ hasText: NOT_LOADED })).toBeVisible();
    await panel.getByRole("button", { name: "Réessayer" }).click();
    // Second échec : on propose aussi de recharger, et le clavier reste sur la commande.
    await expect(panel.getByRole("button", { name: "Recharger la page" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Réessayer" })).toBeFocused();
    await page.unroute("**/_next/static/**/*.js");
    await page.keyboard.press("Enter");
    await expect(panel.getByRole("alert").filter({ hasText: NOT_LOADED })).toHaveCount(0);
    await expect(panel.getByText(ready, { exact: false }).first()).toBeVisible();
    // Le clavier arrive sur le bloc affiché, pas en haut de la page.
    await expect(panel.locator(":focus")).toContainText(ready);
  });
}

test("synthèse de la sortie : le bloc « Débits et repère de gel » introuvable est dit, le reste de la synthèse tient", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  const synthesis = page.getByTestId("synthesis");
  await synthesis.getByRole("button", { name: /^Synthèse de la sortie/ }).click();
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await synthesis.getByText("Débits et repère de gel, à la demande").click();
  await expect(synthesis.getByRole("alert")).toContainText("n’a pas pu se charger");
  await expect(synthesis.getByRole("button", { name: "Rassembler les infos" })).toBeVisible();
});

test("synthèse de la sortie : accès, routes et zones introuvables le disent chacun, sans faire tomber la page", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  const synthesis = page.getByTestId("synthesis");
  await synthesis.getByRole("button", { name: /^Synthèse de la sortie/ }).click();
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  for (const [key, title] of [["parkings", "Parkings et transports"], ["roads", "Routes et cols"], ["zones", "Zones protégées"]]) {
    const rubric = synthesis.getByTestId(`synthesis-${key}`);
    await rubric.getByRole("button", { name: new RegExp(`^${title}`) }).click();
    await expect(rubric.getByRole("alert")).toContainText("n’a pas pu se charger");
  }
  await expect(synthesis.getByRole("button", { name: "Rassembler les infos" })).toBeVisible();
});

/** Coupe tout nouveau morceau de code, puis ouvre chaque bloc : son contenu doit déjà être là. */
async function opensOffline(page: Page, blocks: Array<keyof typeof BLOCKS>) {
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  const panel = page.getByRole("tabpanel");
  for (const block of blocks) {
    await BLOCKS[block].open(page);
    await expect(panel.getByText(BLOCKS[block].ready, { exact: false }).first()).toBeVisible();
  }
}

test("après un premier geste, les blocs s’ouvrent même si le réseau tombe", async ({ page }) => {
  await openMap(page);
  await page.keyboard.press("Shift");
  await page.waitForTimeout(1500);
  // La recherche dans la zone n’est proposée que sur « Sortie » : d’abord.
  await opensOffline(page, ["itineraires"]);
  // Les topos de ski arrivent avec la recherche : hors ligne, leur morceau manquant faisait tomber la page.
  await expect(page.getByRole("tabpanel").getByText("Topos de ski sur Skitour").first()).toBeVisible();
  await opensOffline(page, ["lieux", "conditions", "organisation"]);
});

test("trace ouverte : « Conditions », « Lieux et couches » et « Organisation » s’ouvrent même si le réseau tombe ensuite", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await expect(page.getByTestId("stat-distance")).toBeVisible();
  await page.waitForTimeout(1500);
  await opensOffline(page, ["conditions", "lieux"]);
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Objectif");
});

test("sorties enregistrées : leur préparation arrive sans attendre de geste", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();
  await openMap(page);
  await page.waitForTimeout(1500);
  // Le premier geste est ici le toucher de la case, réseau déjà coupé.
  await opensOffline(page, ["organisation"]);
  await expect(page.getByRole("tabpanel").getByRole("alert")).toHaveCount(0);
});
