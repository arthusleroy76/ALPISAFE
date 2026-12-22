import type { Page } from "@playwright/test";
import { expect, explorer, goToStep, importTrack, openMap, test } from "./support";

const header = (page: Page) => page.getByRole("region", { name: "Ta préparation" });
const state = (page: Page) => header(page).locator(".outing-header-state");

/** Fait refuser l'écriture dans IndexedDB tant que `window.__refuseSave` est vrai. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof put>) {
      if ((window as unknown as { __refuseSave?: boolean }).__refuseSave) throw new DOMException("refusé pour le test", "QuotaExceededError");
      return put.apply(this, args);
    };
  });
});

const openOuting = async (page: Page) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(header(page)).toBeVisible();
};
const refuse = (page: Page, value: boolean) => page.evaluate((v) => ((window as unknown as { __refuseSave: boolean }).__refuseSave = v), value);
const report = (page: Page) => page.getByRole("button", { name: "Reporter ou annuler" });
const reopen = async (page: Page, name: string) => {
  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: `Ouvrir ${name}` }).click();
};

test("l'en-tête reste à chaque étape et sur l'onglet Météo, avec un seul titre de page", async ({ page }) => {
  await openOuting(page);
  await expect(header(page)).toContainText("Secteur non renseigné");
  await expect(header(page)).toContainText("départ");
  await expect(header(page)).toContainText("Date non renseignée");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  for (const label of ["Objectif", "Conditions", "Itinéraire", "Équipe", "Fiche"]) {
    await goToStep(page, label);
    await expect(header(page)).toContainText(label);
    await expect(header(page).getByRole("button", { name: "Enregistrer la préparation" })).toBeVisible();
  }
  await page.getByRole("tab", { name: "Conditions" }).click();
  await expect(header(page)).toContainText("Météo");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await page.getByRole("tab", { name: "Sortie" }).click();
  await expect(header(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

test("le secteur et la date écrits apparaissent dans l'en-tête", async ({ page }) => {
  await openOuting(page);
  await page.getByLabel("Secteur", { exact: true }).fill("Beaufortain");
  await page.getByLabel("Date de départ").fill("2026-12-20");
  await expect(header(page)).toContainText("Beaufortain");
  await expect(header(page)).not.toContainText("Secteur non renseigné");
  await expect(header(page)).toContainText("dimanche 20 décembre 2026");
});

test("l'état d'enregistrement dit les faits, y compris un refus", async ({ page }) => {
  await openOuting(page);
  await expect(state(page)).toHaveText("Jamais enregistrée");
  await header(page).getByRole("button", { name: "Enregistrer la préparation" }).click();
  await expect(state(page)).toHaveText(/^Enregistrée sur cet appareil à \d{1,2} h \d{2}$/);
  await page.getByLabel("Date de départ").fill("2026-12-21");
  await expect(state(page)).toHaveText("Changements non enregistrés");
  await refuse(page, true);
  await header(page).getByRole("button", { name: "Enregistrer la préparation" }).click();
  await expect(header(page).getByRole("alert")).toContainText("Enregistrement impossible");
  await expect(state(page)).toHaveText("Changements non enregistrés");
  await refuse(page, false);
  await header(page).getByRole("button", { name: "Enregistrer la préparation" }).click();
  await expect(state(page)).toHaveText(/^Enregistrée sur cet appareil à/);
  await expect(header(page).getByRole("alert")).toHaveCount(0);
  // Revenir à la valeur enregistrée ne laisse pas de changement à signaler.
  await page.getByLabel("Date de départ").fill("2026-12-22");
  await expect(state(page)).toHaveText("Changements non enregistrés");
  await page.getByLabel("Date de départ").fill("2026-12-21");
  await expect(state(page)).toHaveText(/^Enregistrée sur cet appareil/);
});

test("reporter sans date, recharger, puis reprendre la préparation", async ({ page }) => {
  await openOuting(page);
  await page.getByLabel("Date de départ").fill("2026-12-20");
  await report(page).click();
  await expect(report(page)).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Reporter sans date" }).click();
  await expect(header(page).getByText("Report enregistré. Ta préparation reste disponible.")).toBeVisible();
  await expect(header(page).locator(".pill")).toHaveText("Reportée");
  await expect(header(page)).toContainText("Date non renseignée");
  await expect(report(page)).toHaveAttribute("aria-expanded", "false");
  await expect(report(page)).toBeFocused();
  await expect(page.getByText("Reportée").first()).toBeVisible();

  await reopen(page, "Fixture fictive montée et descente");
  await expect(header(page).locator(".pill")).toHaveText("Reportée");
  await expect(header(page)).toContainText("Date non renseignée");
  await header(page).getByRole("button", { name: "Reprendre la préparation" }).click();
  await expect(header(page).locator(".pill")).toHaveCount(0);
  await expect(state(page)).toHaveText(/^Enregistrée sur cet appareil/);
});

test("annuler garde tout, la liste le dit, et Rétablir remet l'état et la date d'avant", async ({ page }) => {
  await openOuting(page);
  await page.getByLabel("Date de départ").fill("2026-12-20");
  await report(page).click();
  await page.getByRole("button", { name: "Annuler cette sortie" }).click();
  await expect(header(page).getByText("Sortie annulée. Ta préparation reste disponible.")).toBeVisible();
  await expect(header(page).locator(".pill")).toHaveText("Annulée");
  await expect(header(page)).toContainText("dimanche 20 décembre 2026");
  await goToStep(page, "Fiche");
  await expect(page.locator(".saved li").first()).toContainText("Annulée");
  await header(page).getByRole("button", { name: "Rétablir" }).click();
  await expect(header(page).locator(".pill")).toHaveCount(0);
  await expect(header(page)).toContainText("dimanche 20 décembre 2026");
  await expect(header(page).getByRole("button", { name: "Reprendre la préparation" })).toHaveCount(0);
});

test("choisir une autre date repasse en préparation ; un refus garde l'état d'avant et le dit", async ({ page }) => {
  await openOuting(page);
  await report(page).click();
  await page.getByRole("button", { name: "Reporter sans date" }).click();
  await expect(header(page).locator(".pill")).toHaveText("Reportée");
  await report(page).click();
  await expect(page.getByRole("button", { name: "Enregistrer la nouvelle date" })).toBeDisabled();
  await page.getByLabel("Choisir une autre date").fill("2026-12-20");
  await refuse(page, true);
  await page.getByRole("button", { name: "Enregistrer la nouvelle date" }).click();
  await expect(header(page).getByRole("alert").filter({ hasText: "Rien n’a changé" })).toBeVisible();
  await expect(header(page).locator(".pill")).toHaveText("Reportée");
  await expect(header(page)).toContainText("Date non renseignée");
  await refuse(page, false);
  await page.getByRole("button", { name: "Enregistrer la nouvelle date" }).click();
  await expect(header(page).getByText("Nouvelle date enregistrée : dimanche 20 décembre 2026.")).toBeVisible();
  await expect(header(page).locator(".pill")).toHaveCount(0);
  await expect(header(page)).toContainText("dimanche 20 décembre 2026");
});

test("laisser en brouillon enregistre et referme", async ({ page }) => {
  await openOuting(page);
  await report(page).click();
  await page.getByRole("button", { name: "Laisser en brouillon" }).click();
  await expect(header(page).getByText("Brouillon enregistré.")).toBeVisible();
  await expect(header(page).getByRole("button", { name: "Rétablir" })).toHaveCount(0);
  await expect(state(page)).toHaveText(/^Enregistrée sur cet appareil/);
});

test("au clavier : ouvrir, parcourir, Échap referme et le focus revient au bouton", async ({ page }) => {
  await openOuting(page);
  await report(page).focus();
  await page.keyboard.press("Enter");
  await expect(report(page)).toHaveAttribute("aria-expanded", "true");
  // Le bouton est en haut de l'en-tête : le formulaire s'atteint après « Enregistrer la préparation ».
  await page.keyboard.press("Tab");
  await expect(header(page).getByRole("button", { name: "Enregistrer la préparation" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Choisir une autre date")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(report(page)).toHaveAttribute("aria-expanded", "false");
  await expect(report(page)).toBeFocused();
});

const LONG = "Traversée très longue du massif des Grandes Rousses par le col de la Cochette, le lac Blanc et la crête de l’Étendard, variante hiver".padEnd(120, "x").slice(0, 120);
for (const [label, width, height] of [["1280 px", 1280, 800], ["375 px", 375, 700]] as const) {
  test.describe(`nom très long à ${label}`, () => {
    test.use({ viewport: { width, height } });
    test("passe à la ligne, sans déborder ni cacher le texte", async ({ page }) => {
      await openOuting(page);
      await goToStep(page, "Fiche");
      await page.getByLabel("Nom de la sortie").fill(LONG);
      const name = header(page).locator(".outing-header-name");
      await expect(name).toHaveText(LONG);
      const overflow = await page.evaluate(() => {
        const bar = document.querySelector(".outing-header")!;
        const panel = document.querySelector(".panel")!;
        const name = bar.querySelector(".outing-header-name")!;
        return { bar: bar.scrollWidth - bar.clientWidth, doc: document.documentElement.scrollWidth - document.documentElement.clientWidth, panel: panel.scrollWidth - panel.clientWidth, clipped: name.scrollHeight - name.clientHeight };
      });
      expect(overflow).toEqual({ bar: 0, doc: 0, panel: 0, clipped: 0 });
      for (const button of await header(page).getByRole("button").all()) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    });
  });
}

test("l'en-tête reste compact pour un nom court sur ordinateur", async ({ page }) => {
  await openOuting(page);
  const box = await header(page).boundingBox();
  expect(box!.height).toBeLessThanOrEqual(200);
});
