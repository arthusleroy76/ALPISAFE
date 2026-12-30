import type { Page } from "@playwright/test";
import { chooseSource, expect, openMap, openSearch, test, type Network } from "./support";

const asked = (network: Network) => network.requests.filter((r) => r.url.includes("/api/avalanche/euregio"));
const button = (page: Page) => page.getByRole("button", { name: "Voir le bulletin de l’Euregio pour ce point" });
const section = (page: Page) => page.getByRole("region", { name: "Bulletin d’avalanche" });

/** Déplace la carte sur un massif connu (bouton de l'onglet Explorer), puis revient sur Météo et prend le centre. */
async function openAt(page: Page, massif: RegExp, centered: string) {
  await openMap(page);
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: massif }).click();
  await expect(page.getByTestId("map-center")).toContainText(centered);
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
}

test("à la demande seulement, sans envoyer le point : un point côté Tyrol, Haut-Adige et Trentin est couvert", async ({ page, network }) => {
  await openAt(page, /Ortles-Cevedale/, "46.4900, 10.5700");
  await expect(button(page)).toBeVisible();
  expect(asked(network)).toEqual([]);
  await button(page).click();
  const bulletin = section(page);
  await expect(bulletin).toContainText("Région Fictive du Tyrol");
  await expect(bulletin).toContainText("Service d’alerte avalanches de la province du Tyrol");
  await expect(bulletin).toContainText("Degré 2 sur 5 : limité");
  await expect(bulletin).toContainText("Neige soufflée");
  await expect(bulletin.locator('[data-picto="wind_slab"]')).toBeVisible();
  await expect(bulletin).toContainText("au-dessus de 2000 m");
  await expect(bulletin).toContainText("N, NE");
  await expect(bulletin).toContainText("Activité fictive du bulletin de l’Euregio.");
  await expect(bulletin).toContainText("Publié le");
  await expect(bulletin).toContainText("Valable du");
  await expect(bulletin).toContainText("pas d’une pente");
  await expect(bulletin.getByRole("link", { name: "Lire le bulletin officiel" })).toHaveAttribute("href", "https://avalanche.report");
  await expect(bulletin.getByRole("link", { name: "CC BY 4.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
  expect(asked(network)).toHaveLength(1);
  expect(new URL(asked(network)[0].url).search).toBe("");
});

test("un point hors de la zone (Mont-Blanc, côté France) le dit, sans degré", async ({ page }) => {
  await openAt(page, /Mont-Blanc/, "45.8700, 6.9000");
  await chooseSource(page, "euregio");
  await button(page).click();
  await expect(section(page)).toContainText("ne couvre ce point");
  await expect(section(page)).not.toContainText("Degré");
});

test("un bulletin expiré n'affiche aucun degré", async ({ page, network }) => {
  network.down.add("euregio-expired");
  await openAt(page, /Ortles-Cevedale/, "46.4900, 10.5700");
  await button(page).click();
  await expect(section(page)).toContainText("n’est plus valable");
  await expect(section(page)).not.toContainText("Degré");
});

test("en cas d'échec, rien n'est inventé et on peut recommencer", async ({ page, network }) => {
  network.down.add("euregio");
  await openAt(page, /Ortles-Cevedale/, "46.4900, 10.5700");
  await button(page).click();
  await expect(section(page).getByRole("alert")).toContainText("indisponible");
  await expect(section(page)).not.toContainText("Degré");
  network.down.delete("euregio");
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(section(page)).toContainText("Degré 2");
});
