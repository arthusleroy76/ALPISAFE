import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, explorer, goToStep, importTrack, openMap, settled, test } from "./support";

const openOuting = async (page: Page) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Équipe");
};
const details = (page: Page) => page.getByRole("region", { name: "Participants" });
const piece = (page: Page, label: string, person: string) => details(page).getByRole("group", { name: `${label} : ${person}` });
const addPerson = async (page: Page, name: string) => {
  await details(page).getByLabel("Ajouter une personne").fill(name);
  await details(page).getByLabel("Ajouter une personne").press("Enter");
};

test("DVA, pelle et sonde se déclarent par personne, sans verdict, et partent avec la sortie enregistrée", async ({ page, network }) => {
  await openOuting(page);
  await addPerson(page, "Sam Fictif");
  await addPerson(page, "Alix Fictif");
  // Rien n'est coché d'office : tout est « non renseigné ».
  await expect(piece(page, "Contrôle du DVA effectué", "Sam Fictif").getByLabel("Non renseigné")).toBeChecked();
  await piece(page, "Contrôle du DVA effectué", "Sam Fictif").getByLabel("Déclaré").check();
  await piece(page, "Sonde emportée", "Sam Fictif").getByLabel("Non fait").check();
  await expect(piece(page, "Contrôle du DVA effectué", "Alix Fictif").getByLabel("Non renseigné")).toBeChecked();
  await expect(details(page).getByText("AlpiSafe ne contrôle ni les DVA ni le matériel", { exact: false })).toBeVisible();
  await expect(details(page)).not.toContainText(/prêt|équipe complète|sûr|tout est bon/i);

  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Pense à enregistrer de nouveau" })).toBeVisible();
  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: /^Ouvrir/ }).click();
  await goToStep(page, "Équipe");
  await expect(piece(page, "Contrôle du DVA effectué", "Sam Fictif").getByLabel("Déclaré")).toBeChecked();
  await expect(piece(page, "Sonde emportée", "Sam Fictif").getByLabel("Non fait")).toBeChecked();

  // Retirer puis réajouter une personne ne ressuscite pas sa déclaration.
  await details(page).getByRole("button", { name: "Retirer Sam Fictif" }).click();
  await addPerson(page, "Sam Fictif");
  await expect(piece(page, "Contrôle du DVA effectué", "Sam Fictif").getByLabel("Non renseigné")).toBeChecked();
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
});

test("la section reste accessible avec des participants", async ({ page }) => {
  await openOuting(page);
  await addPerson(page, "Sam Fictif");
  await settled(page);
  const results = await new AxeBuilder({ page }).include("main").analyze();
  expect(results.violations).toEqual([]);
});

test("chaque participant a sa carte : résumé neutre, gros boutons à toucher, sans couleur de feu vert", async ({ page }) => {
  await openOuting(page);
  await addPerson(page, "Sam Fictif");
  const card = details(page).getByTestId("person-card").filter({ hasText: "Sam Fictif" });
  await expect(card).toContainText("0 sur 3 renseigné");
  await piece(page, "Contrôle du DVA effectué", "Sam Fictif").getByLabel("Déclaré").check();
  await expect(card).toContainText("1 sur 3 renseigné");
  // Chaque choix est un bouton d'au moins 44 px, et le choix fait se voit autrement que par la couleur.
  for (const choice of ["Non renseigné", "Déclaré", "Non fait"]) {
    const label = piece(page, "Pelle emportée", "Sam Fictif").locator("label").filter({ hasText: choice });
    expect((await label.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await expect(piece(page, "Contrôle du DVA effectué", "Sam Fictif").locator("label").filter({ hasText: "Déclaré" })).toHaveAttribute("data-on", "true");
  await expect(card).not.toContainText(/prêt|sûr|complet|tout est bon/i);
});
