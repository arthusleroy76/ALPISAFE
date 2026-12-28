import { expect, test } from "./support";

test("au doigt : filtre par zone et sommaire, sans débordement", async ({ page }) => {
  await page.goto("/fr/outils/sites-de-montagne");
  await page.getByLabel("Zone").selectOption("autriche");
  await expect(page.getByRole("link", { name: "ÖBB", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Bison Futé" })).toBeHidden();
  await page.getByRole("navigation", { name: "Sommaire" }).getByRole("link", { name: "Transports en commun" }).tap();
  await expect(page).toHaveURL(/#transports$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
