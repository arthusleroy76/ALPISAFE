import type { Page } from "@playwright/test";
import { expect, test } from "./support";

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const bar = (page: Page) => page.getByRole("navigation", { name: "Étapes de la préparation" });

for (const width of [360, 375]) {
  test(`${width} px : ni débordement ni libellé coupé, sur les six pages`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/fr/preparer");
    await page.getByRole("button", { name: "Alpes valaisannes" }).click();
    await page.getByRole("radio", { name: "Une période" }).check();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    const id = new URL(page.url()).searchParams.get("sortie");
    for (const [path, name] of [["", "1 / 6 · Lieu et date"], ["/meteo", "2 / 6 · Météo"], ["/conditions", "3 / 6 · Conditions"], ["/organisation", "4 / 6 · Organisation"], ["/repli", "5 / 6 · Repli"], ["/relire", "6 / 6 · Relire"]]) {
      await page.goto(`/fr/preparer${path}?sortie=${id}`);
      await expect(bar(page).getByText(name)).toBeVisible();
      await expect(page.getByText("Ouverture de la préparation…")).toHaveCount(0);
      expect(await overflow(page), path).toBeLessThanOrEqual(0);
      for (const box of [await bar(page).getByText(name).boundingBox(), await bar(page).getByRole("button", { name: "Toutes les étapes" }).boundingBox()]) {
        expect(box!.height, `${path} sur une seule ligne`).toBeLessThanOrEqual(46);
      }
    }
  });
}

test("la météo lue tient à 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Écrins", exact: true }).click();
  await page.getByRole("button", { name: "Enregistrer et continuer" }).click();
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Soir/ })).toBeVisible();
  await page.getByText("Heure par heure", { exact: true }).first().click();
  await expect(page.getByTestId("weather-timeline")).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await bar(page).getByRole("button", { name: "Toutes les étapes" }).click();
  await page.getByRole("dialog").getByRole("link", { name: /Relire/ }).click();
  await expect(page.getByRole("region", { name: "Prévision gardée" })).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("à 375 px, le lieu et la date tiennent sans défiler", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.evaluate(() => window.scrollTo(0, 0));
  const barTop = (await bar(page).boundingBox())!.y;
  for (const part of [page.getByRole("heading", { name: "Ton lieu : Vanoise" }), page.getByLabel("Jour de la sortie"), page.getByRole("button", { name: "Changer de lieu" })]) {
    const box = (await part.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(barTop);
  }
});

test("la barre s'efface quand un champ est en cours de saisie", async ({ page }) => {
  await page.goto("/fr/preparer");
  await expect(bar(page)).toBeVisible();
  await page.getByRole("searchbox").focus();
  await expect(bar(page)).toBeHidden();
  await page.getByRole("searchbox").blur();
  await expect(bar(page)).toBeVisible();
});

test("« Toutes les étapes » : six étapes et leur état, Échap rend le focus", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  const all = bar(page).getByRole("button", { name: "Toutes les étapes" });
  await all.click();
  const sheet = page.getByRole("dialog", { name: "Toutes les étapes" });
  await expect(sheet.getByRole("listitem")).toHaveCount(6);
  await expect(sheet).toContainText("Vanoise · date pas encore fixée");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(all).toBeFocused();
  await all.click();
  await expect(sheet.getByRole("link", { name: /Lieu et date/ })).toContainText("Tu es ici");
  await expect(sheet.getByRole("link", { name: /Relire/ })).not.toContainText("pas encore ouverte");
  await sheet.getByRole("link", { name: /Relire/ }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Relire la préparation");
});
