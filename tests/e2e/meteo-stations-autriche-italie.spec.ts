import type { Page } from "@playwright/test";
import { expect, openMap, test } from "./support";

/** Trace fictive de trois points autour d'un lieu : le point des mesures est celui de l'étage du milieu. */
const trace = (lat: number, lon: number) => `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Fictif</name><trkseg>
<trkpt lat="${lat - 0.005}" lon="${lon}"><ele>2000</ele></trkpt>
<trkpt lat="${lat}" lon="${lon}"><ele>2300</ele></trkpt>
<trkpt lat="${lat + 0.005}" lon="${lon}"><ele>2600</ele></trkpt>
</trkseg></trk></gpx>`;

async function openSnow(page: Page, lat: number, lon: number) {
  await openMap(page);
  await page.locator('input[type="file"]').first().setInputFiles({ name: "fictif.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(trace(lat, lon)) });
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await page.getByRole("button", { name: "Demander la prévision" }).click();
  await page.locator("summary", { hasText: "Par étages d’altitude" }).click();
  await page.getByRole("button", { name: "Voir par étage d’altitude" }).click();
  await page.getByText("Neige au sol et mesures de stations", { exact: true }).click();
  return page.getByTestId("snow-measure");
}

async function askMeasures(page: Page, lat: number, lon: number) {
  const measure = await openSnow(page, lat, lon);
  await measure.getByRole("button", { name: "Voir les mesures de stations proches" }).click();
  return measure;
}

test("Salzbourg : stations de GeoSphere Austria, avec heure, distance, vent en km/h et source", async ({ page, network }) => {
  const measure = await askMeasures(page, 47.1, 12.8);
  const snow = measure.getByRole("listitem").filter({ hasText: "Alpe fictive de Salzbourg" });
  await expect(snow).toContainText(/Mesuré à Alpe fictive de Salzbourg \(2\s100 m, à [\d,]+ km du point\)/);
  await expect(snow).toContainText("Hauteur de neige 119 cm");
  await expect(snow).toContainText("vent moyen 18 km/h de O · rafale 36 km/h");
  const wind = measure.getByRole("listitem").filter({ hasText: "Sommet fictif de Salzbourg" });
  await expect(wind).toContainText("Mesure au-delà de 3 h");
  await expect(wind).toContainText("Hauteur de neige : non fournie");
  await expect(measure.getByRole("link", { name: "GeoSphere Austria", exact: true })).toHaveAttribute("href", "https://doi.org/10.60669/5ebv-gm29");
  const asked = network.requests.filter((r) => r.url.includes("/api/neige/at-geosphere"));
  expect(asked.map((r) => new URL(r.url).search)).toEqual([""]);
  await expect(measure).not.toContainText(/skiable|\bsûre?s?\b|feu vert/i);
});

test("Bolzano en panne : c'est dit, les stations des autres sources restent", async ({ page, network }) => {
  network.down.add("bolzano");
  const measure = await askMeasures(page, 46.6, 11.3);
  await expect(measure).toContainText("Les stations du Haut-Adige ne répondent pas.");
  await expect(measure.getByRole("listitem").filter({ hasText: "Station fictive du Trentin" })).toBeVisible();
  await expect(measure.getByText("Alpage fictif du Haut-Adige")).toHaveCount(0);
});

test("avant la demande, un seul paragraphe dit ce que le navigateur lit, selon le point", async ({ page }) => {
  const measure = await openSnow(page, 46.6, 11.3);
  const sent = measure.getByText(/^Ton navigateur lit aussi, sur le serveur d’AlpiSafe/);
  await expect(sent).toHaveCount(1);
  await expect(sent).toContainText("aucune coordonnée ne part");
  await expect(sent).toContainText("Haut-Adige");
  await expect(sent).toContainText("des listes de stations (Tyrol, GeoSphere Austria, Haut-Adige)");
  await expect(sent).toContainText("codes de trois stations proches");
  await expect(sent).not.toContainText("Piémont");
  await expect(measure).not.toContainText("Arpa Piemonte");
  await expect(measure).toContainText("Stations d’Autriche et d’Italie : une valeur plus vieille d’une heure que leur dernière mesure n’est pas reprise.");
  await expect(measure).not.toContainText("Relevé quotidien du Piémont");
});

test("un seul réseau : la liste au singulier, avec la règle du relevé quotidien au Piémont", async ({ page }) => {
  const measure = await openSnow(page, 45.2, 7.1);
  const sent = measure.getByText(/^Ton navigateur lit aussi, sur le serveur d’AlpiSafe/);
  await expect(sent).toContainText("la liste des stations (Piémont)");
  await expect(sent).toContainText("quelle liste est demandée");
  await expect(measure).toContainText("Relevé quotidien du Piémont : signalé dès qu’il date d’avant aujourd’hui.");
});

test("Pyrénées : ni phrase ni seuil propres à l'Autriche ou à l'Italie", async ({ page }) => {
  const measure = await openSnow(page, 42.8, 0.5);
  await expect(measure).toContainText("Ces seuils d’affichage sont fixés par AlpiSafe");
  await expect(measure).not.toContainText(/Autriche et d’Italie|Piémont|listes? de(s)? stations/);
});

test("Meteotrentino : un code inconnu est refusé", async ({ request }) => {
  expect((await request.get("/api/neige/it-tn?stations=T9999")).status()).toBe(400);
});

test("Haut-Adige : station de la Province de Bolzano, avec sa source", async ({ page }) => {
  const measure = await askMeasures(page, 46.6, 11.3);
  const snow = measure.getByRole("listitem").filter({ hasText: "Alpage fictif du Haut-Adige" });
  await expect(snow).toContainText("Hauteur de neige 69 cm");
  await expect(snow).toContainText(/vent moyen 9 km\/h de O \(direction à \d\d h \d\d\) · rafale 36 km\/h \(à \d\d h \d\d\)/);
  await expect(measure.getByRole("link", { name: "Provincia autonoma di Bolzano, Open Data" })).toBeVisible();
  const trentino = measure.getByRole("listitem").filter({ hasText: "Station fictive du Trentin" });
  await expect(trentino).toContainText("Hauteur de neige 85 cm");
  await expect(measure.getByRole("link", { name: "Meteotrentino, Provincia autonoma di Trento" })).toBeVisible();
});

test("Piémont : relevé quotidien daté, sans air ni vent, avec la formule d'Arpa Piemonte", async ({ page }) => {
  const measure = await askMeasures(page, 45.2, 7.1);
  const snow = measure.getByRole("listitem").filter({ hasText: "Colle fictif du Piémont" });
  await expect(snow).toContainText("Hauteur de neige 43 cm");
  await expect(snow).toContainText(/Relevé quotidien du \d\d\/\d\d à .+, heure italienne/);
  await expect(snow).not.toContainText(/Air|Mesure au-delà/);
  await expect(snow).toContainText(/Relevé d’(avant-)?hier\./);
  await expect(measure).toContainText("Relevé quotidien du Piémont : signalé dès qu’il date d’avant aujourd’hui.");
  await expect(measure.getByRole("link", { name: "Arpa Piemonte - www.arpa.piemonte.it" })).toBeVisible();
});

test("la page des sources cite les stations d'Autriche et d'Italie", async ({ page }) => {
  await page.goto("/fr/sources");
  await expect(page.getByRole("row", { name: /GeoSphere Austria/ })).toContainText("aucune coordonnée ne part");
  await expect(page.getByRole("row", { name: /Stations du Haut-Adige/ })).toContainText("CC0");
  await expect(page.getByRole("row", { name: /Relevés de neige du Piémont/ })).toContainText("Fonte: Arpa Piemonte");
  await expect(page.getByRole("row", { name: /Stations du Trentin/ })).toContainText("seuls des codes de station partent");
});
