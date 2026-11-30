import AxeBuilder from "@axe-core/playwright";
import { expect, importTrack, openMap, test } from "./support";

const openOuting = async (page: import("@playwright/test").Page, file = "montee-fictive.gpx") => {
  await openMap(page);
  await importTrack(page, file);
  await page.getByRole("tab", { name: "Sortie" }).click();
};

test("sans trace, l'onglet Sortie explique quoi faire", async ({ page }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Sortie" }).click();
  await expect(page.getByText("Importe d’abord une trace", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Aller à l’import" }).click();
  await expect(page.getByRole("tab", { name: "Trace" })).toHaveAttribute("aria-selected", "true");
});

test("horaire estimé : durée, heure d'arrivée, pauses, vitesses et méthode affichée", async ({ page }) => {
  await openOuting(page);
  // 4 km à plat : 1 h ; 600 m de montée (2 h) et 250 m de descente (30 min) : 2 h 30 + 30 min.
  await expect(page.getByTestId("schedule-duration")).toHaveText("3 h");
  await expect(page.getByTestId("schedule-arrival")).toHaveCount(0);
  await page.getByLabel("Heure de départ").fill("07:00");
  await expect(page.getByTestId("schedule-arrival")).toContainText("10 h 00");
  await page.getByLabel("Pauses en tout (minutes)").fill("30");
  await expect(page.getByTestId("schedule-duration")).toHaveText("3 h 30");
  await expect(page.getByTestId("schedule-arrival")).toContainText("10 h 30");
  await expect(page.getByText("Estimation, pas une promesse", { exact: false })).toBeVisible();

  await page.getByText("Méthode et vitesses").click();
  await expect(page.getByText("DIN 33466", { exact: false })).toBeVisible();
  await page.getByLabel("Montée (m/h)").fill("200");
  await expect(page.getByTestId("schedule-duration")).toHaveText("4 h 30");
  await page.getByLabel("Montée (m/h)").fill("5");
  await expect(page.getByText("Entre 50 et 1500", { exact: false })).toBeVisible();
  await expect(page.getByTestId("schedule-duration")).toHaveCount(0);
  await page.getByRole("button", { name: "Revenir aux vitesses de départ" }).click();
  await expect(page.getByTestId("schedule-duration")).toHaveText("3 h 30");
});

test("sans altitude, aucun horaire n'est inventé", async ({ page }) => {
  await openOuting(page, "sans-altitude-fictif.gpx");
  await expect(page.getByText("Pas d’horaire estimé : ce fichier n’a pas d’altitude", { exact: false })).toBeVisible();
  await expect(page.getByTestId("schedule-duration")).toHaveCount(0);
});

test("coupure dans la trace : l'horaire le dit", async ({ page }) => {
  await openOuting(page, "deux-segments-fictif.gpx");
  await expect(page.getByTestId("schedule-duration")).toBeVisible();
  await expect(page.getByText("La coupure de la trace n’est pas comptée", { exact: false })).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`accessibilité de l'onglet Sortie (${colorScheme === "light" ? "clair" : "sombre"})`, () => {
    test.use({ colorScheme });
    test("rempli", async ({ page }) => {
      await openOuting(page);
      await page.getByLabel("Heure de départ").fill("07:00");
      await page.getByText("Méthode et vitesses").click();
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
    });
  });
}
