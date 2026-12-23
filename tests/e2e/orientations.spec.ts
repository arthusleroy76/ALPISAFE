import { center, expect, explorerShown, openLayers, openMap, openSearch, test } from "./support";

const ASPECTS = /^Orientation des versants/;

test("éteinte par défaut, sans clé sur la carte", async ({ page }) => {
  await openMap(page);
  await openLayers(page, "Pentes et domaines skiables");
  await expect(page.getByRole("checkbox", { name: ASPECTS })).not.toBeChecked();
  await expect(page.getByTestId("aspects-key")).toHaveCount(0);
});

test("allumée : la carte dit à partir de quel zoom, puis montre sa clé ; le calcul se fait dans un worker", async ({ page }) => {
  await openMap(page);
  const workers: string[] = [];
  page.on("worker", (worker) => workers.push(worker.url()));
  await openLayers(page, "Pentes et domaines skiables");
  await page.getByRole("checkbox", { name: ASPECTS }).check();
  await expect(page.getByTestId("aspects-notice")).toContainText("à partir du zoom 11");
  await expect(page.getByTestId("aspects-key")).toHaveCount(0);

  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Écrins/ }).click();
  await expect(center(page)).toContainText("zoom 10.8");
  await page.getByRole("button", { name: "Zoomer", exact: true }).click();
  await expect(center(page)).toContainText("zoom 11.8");
  await expect(page.getByTestId("aspects-notice")).toHaveCount(0);
  const key = page.getByTestId("aspects-key");
  await expect(key).toContainText("Orientation du versant");
  await expect(key.getByRole("listitem")).toHaveCount(8);
  await expect(key).toContainText("pas un danger");
  await expect.poll(() => workers.length).toBeGreaterThan(0);
});

test("légende, limites et choix gardé d'une visite à l'autre", async ({ page }) => {
  await openMap(page);
  await openLayers(page, "Pentes et domaines skiables");
  await page.getByRole("checkbox", { name: ASPECTS }).check();
  const legend = page.getByRole("region", { name: "Légende des orientations" });
  await expect(legend.getByRole("list", { name: "Orientations", exact: true }).getByRole("listitem")).toHaveCount(8);
  await expect(legend).toContainText("nord-est");
  await expect(legend).toContainText("25°");
  await expect(legend.getByRole("list", { name: "Ce que les orientations ne disent pas" })).toContainText("ni l’état de la neige ni un danger d’avalanche");
  for (const word of ["sûr", "recommandé", "praticable"]) expect((await legend.innerText()).toLowerCase()).not.toContain(word);
  await page.reload();
  // L'adresse rouvre « Lieux et couches » après l'hydratation : l'attendre, sinon l'aide clique pendant la bascule.
  await explorerShown(page);
  await openLayers(page, "Pentes et domaines skiables");
  await expect(page.getByRole("checkbox", { name: ASPECTS })).toBeChecked();
});
