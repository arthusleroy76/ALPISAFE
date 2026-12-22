import { expect, goToStep, importTrack, openMap, test } from "./support";

/**
 * Le service worker (`public/sw.js`) doit avoir fini de précharger la page de repli et son JavaScript
 * avant qu'on coupe le réseau : sinon le test lui-même imiterait une coupure plus dure que le vrai cas.
 */
async function waitForServiceWorker(page: import("@playwright/test").Page) {
  await page.waitForFunction(async () => {
    if (!("serviceWorker" in navigator)) return false;
    const registration = await navigator.serviceWorker.ready;
    return !!registration.active;
  });
}

test("une sortie enregistrée s'ouvre sans réseau, depuis la page de repli", async ({ page, context }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();

  await waitForServiceWorker(page);

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByRole("heading", { name: "Tes sorties, sans réseau", level: 1 })).toBeVisible();
    const item = page.getByRole("list", { name: "Sorties gardées sur cet appareil" }).getByRole("listitem");
    await expect(item).toContainText("Fixture fictive montée et descente");
    await expect(item).toContainText("Enregistrée le");
    // La liste est le cœur de la page : son titre a la taille des autres titres de section, et elle n'a pas de puces.
    const headingSizes = await page.locator(".page-text h2").evaluateAll((headings) => headings.map((heading) => getComputedStyle(heading).fontSize));
    expect(new Set(headingSizes).size, headingSizes.join(" / ")).toBe(1);
    await expect(page.getByRole("list", { name: "Sorties gardées sur cet appareil" })).toHaveCSS("list-style-type", "none");
    await expect(page.getByRole("list", { name: "Sorties gardées sur cet appareil" })).toHaveCSS("padding-left", "0px");
    // L'avertissement sur l'âge des données se lit avant la liste, donc avant toute fiche ouverte.
    await expect(page.locator("#hors-ligne-liste ~ .notice-warn")).toContainText("datent du jour de son enregistrement");
    await item.getByRole("button", { name: "Voir la fiche" }).click();
    const sheet = item.frameLocator("iframe");
    await expect(sheet.locator("h1")).toHaveText("Fixture fictive montée et descente");
    await expect(sheet.getByText("AlpiSafe ne lit que les contours des glaciers de Suisse et du Haut-Adige", { exact: false })).toBeVisible();
    await expect(page.getByText("appelle le 112", { exact: false })).toBeVisible();
    await expect(page.getByText("ni la carte, ni la météo, ni les bulletins d’avalanche", { exact: false })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

test("sans aucune sortie gardée, la page de repli le dit clairement", async ({ page, context }) => {
  await page.goto("/fr/hors-ligne");
  await waitForServiceWorker(page);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByText("Aucune sortie enregistrée sur cet appareil", { exact: false })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
