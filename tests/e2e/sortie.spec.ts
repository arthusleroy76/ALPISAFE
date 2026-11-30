import AxeBuilder from "@axe-core/playwright";
import { expect, fixture, importTrack, openMap, test } from "./support";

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

const rows = (page: import("@playwright/test").Page) => page.getByRole("list", { name: "Points de passage" }).getByRole("listitem");

test("points de passage : repères du fichier, étapes et heures estimées", async ({ page }) => {
  await openOuting(page);
  await page.getByLabel("Heure de départ").fill("07:00");
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).nth(0)).toContainText("Départ");
  await expect(rows(page).nth(1)).toContainText("Col fictif");
  await expect(rows(page).nth(1)).toContainText(/km 2,0[\s\S]*1\s600\sm/);
  await expect(rows(page).nth(1)).toContainText("vers 9 h 15");
  await expect(rows(page).nth(2)).toContainText("vers 10 h 00");
  await expect(page.getByText("1 repère du fichier à plus de 200 m de la trace", { exact: false })).toBeVisible();
});

test("ajouter un point depuis un kilomètre ou le profil, le retrouver sur la trace, le retirer", async ({ page }) => {
  await openOuting(page);
  await page.getByLabel("Heure de départ").fill("07:00");
  await page.getByLabel("Nom du point").fill("Lac fictif");
  await page.getByLabel("Au kilomètre").fill("3");
  await page.getByRole("button", { name: "Ajouter ce point" }).click();
  await expect(rows(page)).toHaveCount(4);
  await expect(rows(page).nth(2)).toContainText("Lac fictif");
  await expect(rows(page).nth(2)).toContainText("vers 9 h 55");
  await expect(page.getByLabel("Nom du point")).toHaveValue("");

  await page.getByRole("button", { name: "Col fictif", exact: true }).click();
  await page.getByRole("tab", { name: "Trace" }).click();
  await expect(page.getByTestId("profile-readout")).toContainText(/altitude 1\s600\sm/);

  await page.getByRole("slider").focus();
  await page.keyboard.press("End");
  await page.getByRole("tab", { name: "Sortie" }).click();
  await expect(page.getByLabel("Au kilomètre")).toHaveValue("4,0");

  await page.getByRole("button", { name: "Retirer Lac fictif" }).click();
  await expect(rows(page)).toHaveCount(3);
});

test("un kilomètre hors de la trace est refusé, et une nouvelle trace repart de ses repères", async ({ page }) => {
  await openOuting(page);
  await page.getByLabel("Au kilomètre").fill("40");
  await expect(page.getByText("Entre 0 et 4,0", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ajouter ce point" })).toBeDisabled();
  await page.getByRole("tab", { name: "Trace" }).click();
  await importTrack(page, "deux-segments-fictif.gpx");
  await page.getByRole("tab", { name: "Sortie" }).click();
  await expect(rows(page).filter({ hasText: "Col fictif" })).toHaveCount(0);
  await expect(rows(page).filter({ hasText: "Repère fictif" })).toHaveCount(1);
});

const addVariant = (page: import("@playwright/test").Page, name: string) => page.getByLabel("Comparer avec une variante").setInputFiles(fixture(name));

test("variante : comparée côte à côte, refus expliqué, puis retirée", async ({ page, network }) => {
  await openOuting(page);
  await addVariant(page, "ligne-fictive.gpx");
  const table = page.getByRole("table", { name: "Trace principale et variante" });
  await expect(table.getByRole("row", { name: /Distance/ })).toContainText("4,0 km");
  await expect(table.getByRole("row", { name: /Distance/ })).toContainText("1,7 km");
  await expect(table.getByRole("row", { name: /Durée estimée/ })).toContainText("55 min");
  await expect(page.getByText("Fixture fictive en ligne droite")).toBeVisible();

  await addVariant(page, "invalide.gpx");
  await expect(page.getByRole("alert").filter({ hasText: "n'est pas un GPX lisible" })).toBeVisible();
  await expect(table).toBeVisible();

  await page.getByRole("button", { name: "Retirer la variante" }).click();
  await expect(table).toHaveCount(0);
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
});

test("plan B : l'heure limite dépassée est signalée, sans jamais donner de feu vert", async ({ page }) => {
  await openOuting(page);
  await page.getByLabel("Heure de départ").fill("07:00");
  await page.getByLabel("Point de demi-tour").selectOption({ label: "Col fictif" });
  await page.getByLabel("Heure limite à ce point").fill("09:00");
  const verdict = page.getByTestId("turnaround");
  await expect(verdict).toContainText("Passage estimé vers 9 h 15");
  await expect(verdict).toContainText("atteint ou dépasse ta limite");
  await page.getByLabel("Heure limite à ce point").fill("10:00");
  await expect(verdict).toContainText("Passage estimé vers 9 h 15");
  await expect(verdict).not.toContainText("limite :");
  await expect(verdict).not.toContainText(/dépasse|à temps|dans les temps|OK/i);
  await page.getByLabel("Ton plan B").fill("Retour par le même chemin");
  await page.getByRole("tab", { name: "Trace" }).click();
  await page.getByRole("tab", { name: "Sortie" }).click();
  await expect(page.getByLabel("Ton plan B")).toHaveValue("Retour par le même chemin");
});
