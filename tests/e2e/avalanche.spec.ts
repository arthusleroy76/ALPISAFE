import type { Page } from "@playwright/test";
import { chooseSource, expect, openMap, openSearch, test, visibleCenter, type Network } from "./support";

const asked = (network: Network) => network.requests.filter((r) => r.url.includes("/api/avalanche"));
const button = (page: Page) => page.getByRole("button", { name: "Voir le bulletin pour ce point" });
const section = (page: Page) => page.getByRole("region", { name: "Bulletin d’avalanche" });

async function openAtCenter(page: Page) {
  await openMap(page);
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await chooseSource(page, "slf");
}

test("à la demande seulement, sans envoyer le point : degré, altitudes, orientations, validité et lien officiel", async ({ page, network }) => {
  await openAtCenter(page);
  await expect(button(page)).toBeVisible();
  expect(asked(network)).toEqual([]);
  await button(page).click();
  const bulletin = section(page);
  await expect(bulletin).toContainText("Région Fictive");
  await expect(bulletin).toContainText("Degré 3− sur 5 : marqué");
  await expect(bulletin).toContainText("Neige ancienne");
  await expect(bulletin).toContainText("au-dessus de 2600 m");
  await expect(bulletin).toContainText("N, NE");
  await expect(bulletin.locator('[data-picto="persistent_weak_layers"]')).toBeVisible();
  await expect(bulletin.getByTestId("orientation-rose").first()).toBeVisible();
  await expect(bulletin.locator('.risk-altitude[data-side="above"]').first()).toBeVisible();
  await expect(bulletin).toContainText("Commentaire fictif du bulletin.");
  await expect(bulletin).toContainText("Publié le");
  await expect(bulletin).toContainText("Valable du");
  await expect(bulletin).toContainText("pas d’une pente");
  await expect(bulletin.getByRole("link", { name: "Lire le bulletin officiel" })).toHaveAttribute("href", /slf\.ch\/fr\/bulletin/);
  await expect(bulletin.getByRole("link", { name: /SLF/ }).first()).toHaveAttribute("href", /www\.slf\.ch/);
  expect(asked(network)).toHaveLength(1);
  expect(new URL(asked(network)[0].url).search).toBe("");
});

test("un point hors des zones du bulletin le dit, sans degré", async ({ page }) => {
  await openAtCenter(page);
  await button(page).click();
  await expect(section(page)).toContainText("Région Fictive");
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Écrins/ }).click();
  await expect(page.getByTestId("map-center")).toContainText("44.9200, 6.3300");
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await chooseSource(page, "slf");
  await expect(section(page)).toContainText("ne couvre ce point");
  await expect(section(page)).not.toContainText("Degré");
});

test("un bulletin expiré n'affiche aucun degré", async ({ page, network }) => {
  network.down.add("avalanche-expired");
  await openAtCenter(page);
  await button(page).click();
  await expect(section(page)).toContainText("n’est plus valable");
  await expect(section(page)).not.toContainText("Degré");
  await expect(section(page)).not.toContainText("Commentaire fictif");
});

test("en cas d'échec, rien n'est inventé et on peut recommencer", async ({ page, network }) => {
  network.down.add("avalanche");
  await openAtCenter(page);
  await button(page).click();
  await expect(section(page).getByRole("alert")).toContainText("indisponible");
  await expect(section(page)).not.toContainText("Degré");
  network.down.delete("avalanche");
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(section(page)).toContainText("Degré 3−");
});

test("le point posé sur la carte change la zone lue sans nouvelle demande", async ({ page, network }) => {
  await openAtCenter(page);
  await button(page).click();
  const { x, y } = await visibleCenter(page);
  await page.mouse.click(x + 20, y + 10);
  await expect(page.getByTestId("weather-point")).not.toHaveText("45.5500, 6.5500");
  await expect(section(page)).toContainText("Région Fictive");
  await page.mouse.click(x + 140, y + 60);
  await expect(section(page)).toContainText("ne couvre ce point");
  expect(asked(network)).toHaveLength(1);
});

test("les pages disent ce qui est branché, relayé sans le point", async ({ page }) => {
  await page.goto("/fr/sources");
  const article = page.getByRole("article");
  await expect(article.getByRole("link", { name: "SLF", exact: true })).toHaveAttribute("href", /slf\.ch/);
  await expect(article).toContainText("au plus une fois toutes les dix minutes");
  await expect(article).toContainText("bulletins d’avalanche hors de Suisse");
  await page.goto("/fr/securite");
  await expect(page.getByRole("article")).toContainText("Ils ne couvrent pas tous les massifs : là où rien n’est fourni, lis le bulletin du service officiel du pays.");
  await page.goto("/fr");
  await expect(page.getByRole("link", { name: "Lire le bulletin d’avalanche" })).toHaveAttribute("href", "/fr/meteo/avalanche");
});
