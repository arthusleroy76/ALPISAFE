import type { Page } from "@playwright/test";
import { expect, openMap, test } from "./support";

/** Trace fictive dans le Stubai : le point des mesures est celui de l'étage du milieu. */
const stubai = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Fictif</name><trkseg>
<trkpt lat="46.995" lon="11.100"><ele>2000</ele></trkpt>
<trkpt lat="47.000" lon="11.100"><ele>2300</ele></trkpt>
<trkpt lat="47.005" lon="11.100"><ele>2600</ele></trkpt>
</trkseg></trk></gpx>`;

async function openSnow(page: Page) {
  await openMap(page);
  await page.locator('input[type="file"]').first().setInputFiles({ name: "stubai-fictif.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(stubai) });
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await page.getByRole("button", { name: "Demander la prévision" }).click();
  await page.locator("summary", { hasText: "Par étages d’altitude" }).click();
  await page.getByRole("button", { name: "Voir par étage d’altitude" }).click();
  await page.getByText("Neige au sol et mesures de stations", { exact: true }).click();
  return page.getByTestId("snow-measure");
}

test("stations du Tyrol : au clic, sans coordonnée, avec heure, distance, calcul dit et source", async ({ page, network }) => {
  const measure = await openSnow(page);
  await expect(measure).toContainText("aucune coordonnée ne part");
  const asked = () => network.requests.filter((r) => r.url.includes("/api/neige/at"));
  expect(asked()).toEqual([]);
  await measure.getByRole("button", { name: "Voir les mesures de stations proches" }).click();

  const snow = measure.getByRole("listitem").filter({ hasText: "Alpage fictif" });
  await expect(snow).toContainText(/Mesuré à Alpage fictif \(2\s100 m, à [\d,]+ km du point\)/);
  await expect(snow).toContainText("il y a 2");
  await expect(snow).toContainText("Hauteur de neige 95 cm · variation de la hauteur sur 24 h −3 cm");
  await expect(snow).toContainText("Neige fraîche calculée par le service : non fournie sur 24 h, 24 cm sur 72 h");
  await expect(snow).toContainText("Air −6 °C · vent moyen non fourni · rafale non fournie");
  const wind = measure.getByRole("listitem").filter({ hasText: "Arête fictive" });
  await expect(wind).toContainText("vent moyen 32 km/h de SO · rafale 58 km/h");
  await expect(wind).toContainText("Mesure au-delà de 3 h");
  await expect(wind).not.toContainText("Hauteur de neige");
  await expect(measure.getByRole("link", { name: "Land Tirol, Lawinenwarndienst" })).toHaveAttribute("href", "https://lawinen.report");
  expect(asked().map((r) => new URL(r.url).pathname + new URL(r.url).search)).toEqual(["/api/neige/at"]);
  await expect(measure).not.toContainText(/skiable|\bsûre?s?\b|feu vert/i);
});

test("stations du Tyrol en panne : c'est dit, rien à la place", async ({ page, network }) => {
  network.down.add("snow-at");
  const measure = await openSnow(page);
  await measure.getByRole("button", { name: "Voir les mesures de stations proches" }).click();
  await expect(measure).toContainText(/Les stations du Tyrol ne répondent pas|Les mesures des stations ne répondent pas/);
  await expect(measure.getByRole("listitem").filter({ hasText: "fictif" }).filter({ hasText: "Mesuré à" })).toHaveCount(0);
});

test("la page des sources cite les stations du Tyrol", async ({ page }) => {
  await page.goto("/fr/sources");
  await expect(page.getByRole("row", { name: /Stations de mesure du Tyrol/ })).toContainText("aucune coordonnée ne part");
});
