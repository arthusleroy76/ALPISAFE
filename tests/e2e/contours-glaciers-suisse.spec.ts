import { expect, openLayers, openMap, test } from "./support";

const OUTLINE_1973 = "Contours des glaciers en 1973 (Suisse)";
const OUTLINE_2023 = "Contours des glaciers en 2023 (Suisse)";

const minimalGeojson = {
  type: "FeatureCollection",
  features: [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[[7, 46], [7.01, 46], [7.01, 46.01], [7, 46]]] } }],
};

test("éteintes par défaut : aucune requête vers les contours tant qu'on ne les demande pas", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => { if (request.url().includes("/data/climat/")) asked.push(request.url()); });
  await openMap(page);
  await openLayers(page, "Glaciers");
  await expect(page.getByRole("checkbox", { name: OUTLINE_1973 })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: OUTLINE_2023 })).not.toBeChecked();
  await page.waitForTimeout(500);
  expect(asked).toEqual([]);
});

test("cocher 1973 charge le fichier ; décocher puis recocher le recharge (la source a été enlevée)", async ({ page }) => {
  const asked: string[] = [];
  await page.route("**/data/climat/suisse-1973.geojson", async (route) => {
    asked.push(route.request().url());
    await route.fulfill({ json: minimalGeojson, headers: { "cache-control": "no-store" } });
  });
  await openMap(page);
  await openLayers(page, "Glaciers");
  const box1973 = page.getByRole("checkbox", { name: OUTLINE_1973 });

  await box1973.check();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toContain("/data/climat/suisse-1973.geojson");
  expect(asked.some((url) => url.includes("2023"))).toBe(false);

  await box1973.uncheck();
  await box1973.check();
  await expect.poll(() => asked.length).toBe(2);
});

test("cocher 2023 charge le fichier, sans toucher à 1973 ; le texte de la carte nomme GLAMOS et ses limites", async ({ page }) => {
  const asked: string[] = [];
  await page.route("**/data/climat/suisse-2023.geojson", async (route) => {
    asked.push(route.request().url());
    await route.fulfill({ json: minimalGeojson, headers: { "cache-control": "no-store" } });
  });
  await openMap(page);
  await openLayers(page, "Glaciers");
  await expect(page.getByText(/GLAMOS/)).toBeVisible();
  await expect(page.getByText(/ne dit rien du passage praticable/)).toBeVisible();

  await page.getByRole("checkbox", { name: OUTLINE_2023 }).check();
  await expect.poll(() => asked.length).toBe(1);
  await expect(page.getByRole("checkbox", { name: OUTLINE_1973 })).not.toBeChecked();
});

test("un fichier en panne laisse une trace dans la console, comme les autres sources", async ({ page }) => {
  const warnings: string[] = [];
  // L'erreur est passée telle quelle : son texte n'est lisible que sur l'objet.
  page.on("console", async (message) => {
    if (message.type() !== "warning") return;
    for (const arg of message.args()) warnings.push(await arg.evaluate((value) => String((value as Error)?.message ?? value)).catch(() => ""));
  });
  await page.route("**/data/climat/suisse-1973.geojson", (route) => route.fulfill({ status: 500, body: "" }));
  await openMap(page);
  await openLayers(page, "Glaciers");
  await page.getByRole("checkbox", { name: OUTLINE_1973 }).check();
  await expect.poll(() => warnings.some((text) => text.includes("suisse-1973"))).toBe(true);
});
