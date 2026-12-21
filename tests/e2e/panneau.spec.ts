import type { Locator, Page } from "@playwright/test";
import { expect, openFold, openMap, openSearch, test } from "./support";

/** Mots lus à l'écran dans l'onglet ouvert ; le texte replié d'un <details> fermé n'en fait pas partie. */
const words = (page: Page) => page.getByRole("tabpanel").evaluate((panel) => (panel as HTMLElement).innerText.split(/\s+/).filter(Boolean).length);
const region = (page: Page, name: string) => page.getByRole("region", { name });

/** L'explication de ce qui part est repliée : visible seulement après avoir ouvert « Ce qui part ». */
async function folded(section: Locator, text: string) {
  const explanation = section.getByText(text, { exact: false });
  await expect(explanation).toBeHidden();
  await section.getByText("Ce qui part", { exact: true }).click();
  await expect(explanation).toBeVisible();
}

test("onglet Trace : l'essentiel en quelques lignes, les explications repliées", async ({ page }) => {
  await openMap(page);
  // Le suivi GPS ajoute un bouton essentiel (« Enregistrer ma trace ») : ses limites restent repliées.
  expect(await words(page)).toBeLessThanOrEqual(80);
  const limits = page.getByText("ton navigateur peut arrêter la mesure sans te prévenir", { exact: false });
  await expect(limits).toBeHidden();
  // Les limites se lisent avant de démarrer : elles sont au-dessus du bouton, sans repli de plus.
  await openFold(page, "Enregistrer avec le GPS");
  await expect(limits).toBeVisible();
  await openFold(page, "Chercher un itinéraire");
  const routes = region(page, "Itinéraires en ligne");
  await expect(routes.getByText("Écrits par des contributeurs, non vérifiés par AlpiSafe.")).toBeVisible();
  await folded(routes, "un rectangle autour du centre part chez camptocamp et OpenStreetMap");
  await expect(page.getByText("Ton fichier reste sur ton appareil.", { exact: true })).toBeVisible();
});

test("onglet Explorer : ce qui part à l'IGN et à refuges.info est replié", async ({ page }) => {
  await openMap(page);
  await openSearch(page, "Refuges et cabanes");
  await expect(page.getByText("Départements alpins français seulement.", { exact: true })).toBeVisible();
  await folded(page.getByRole("search"), "le texte tapé est envoyé à l’IGN");
  await folded(region(page, "Refuges et cabanes"), "un rectangle autour de la zone part chez refuges.info");
});

test("onglet Météo : le bulletin de Météo-France tient en une ligne avant le choix du massif", async ({ page }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Météo" }).click();
  const bra = region(page, "Bulletin d’avalanche de Météo-France");
  await expect(bra.getByText("Bulletin officiel par massif, de novembre à fin mai.", { exact: true })).toBeVisible();
  await folded(bra, "seul le numéro du massif part");
});
