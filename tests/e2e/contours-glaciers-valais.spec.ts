import { expect, openMap, test } from "./support";

const OUTLINE_1973 = "Contours des glaciers en 1973 (Valais)";
const OUTLINE_2023 = "Contours des glaciers en 2023 (Valais)";

const minimalGeojson = {
  type: "FeatureCollection",
  features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[7, 46], [7.01, 46], [7.01, 46.01], [7, 46]]] } }],
};

test("éteintes par défaut : aucune requête vers les contours tant qu'on ne les demande pas", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => { if (request.url().includes("/data/climat/")) asked.push(request.url()); });
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
  await expect(page.getByRole("checkbox", { name: OUTLINE_1973 })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: OUTLINE_2023 })).not.toBeChecked();
  await page.waitForTimeout(500);
  expect(asked).toEqual([]);
});

test("cocher 1973 charge le fichier ; décocher puis recocher le recharge (la source a été enlevée)", async ({ page }) => {
  const asked: string[] = [];
  await page.route("**/data/climat/valais-1973.geojson", async (route) => {
    asked.push(route.request().url());
    await route.fulfill({ json: minimalGeojson, headers: { "cache-control": "no-store" } });
  });
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
  const box1973 = page.getByRole("checkbox", { name: OUTLINE_1973 });

  await box1973.check();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toContain("/data/climat/valais-1973.geojson");
  expect(asked.some((url) => url.includes("2023"))).toBe(false);

  await box1973.uncheck();
  await box1973.check();
  await expect.poll(() => asked.length).toBe(2);
});

test("cocher 2023 charge le fichier, sans toucher à 1973 ; le texte de la carte nomme GLAMOS et ses limites", async ({ page }) => {
  const asked: string[] = [];
  await page.route("**/data/climat/valais-2023.geojson", async (route) => {
    asked.push(route.request().url());
    await route.fulfill({ json: minimalGeojson, headers: { "cache-control": "no-store" } });
  });
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
  await expect(page.getByText(/GLAMOS/)).toBeVisible();
  await expect(page.getByText(/ne dit rien du passage praticable/)).toBeVisible();

  await page.getByRole("checkbox", { name: OUTLINE_2023 }).check();
  await expect.poll(() => asked.length).toBe(1);
  await expect(page.getByRole("checkbox", { name: OUTLINE_1973 })).not.toBeChecked();
});
