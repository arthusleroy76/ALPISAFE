import { center, expect, goToStep, openMap, test, visibleCenter } from "./support";

const points = (page: import("@playwright/test").Page) => page.getByRole("list", { name: "Points du tracé" }).getByRole("listitem");

/** Touche la carte autour du milieu de sa partie visible. */
const tapMap = async (page: import("@playwright/test").Page, dx: number, dy: number) => {
  const { x, y } = await visibleCenter(page);
  await page.mouse.click(x + dx, y + dy);
};

test("tracer à la main : des lignes droites annoncées, des points nommés, puis une reprise", async ({ page, network }) => {
  await openMap(page);
  await page.getByRole("button", { name: "Tracer à la main" }).click();
  await expect(page.getByText("reliés en ligne droite : ce n’est pas un chemin", { exact: false })).toBeVisible();
  const finish = page.getByRole("button", { name: "Terminer le tracé" });
  await expect(finish).toBeDisabled();

  await tapMap(page, -120, 40);
  await tapMap(page, 60, -50);
  await expect(points(page)).toHaveCount(2);
  // Sans souris : le centre de la carte, déplacée au clavier.
  await page.getByRole("button", { name: "Ajouter le centre de la carte" }).click();
  await expect(points(page)).toHaveCount(3);
  await expect(page.getByTestId("draft-distance")).toContainText("km");
  await page.getByRole("button", { name: "Annuler le dernier point" }).click();
  await expect(points(page)).toHaveCount(2);
  await page.getByLabel("Nom du point 2").fill("Col fictif");

  await finish.click();
  await expect(page.getByRole("heading", { name: "Tracé à la main" })).toBeVisible();
  await expect(page.getByText("Ton tracé est sur la carte, en lignes droites", { exact: false })).toBeVisible();
  await expect(page.getByText("Pas d'altitude dans ce fichier", { exact: false })).toBeVisible();
  await expect(page.getByRole("slider")).toHaveCount(0);

  await page.getByRole("tab", { name: "Préparer" }).click();
  await goToStep(page, "Itinéraire");
  await expect(page.getByText("Pas d’horaire estimé", { exact: false })).toBeVisible();
  await expect(page.getByRole("list", { name: "Points de passage" })).toContainText("Col fictif");

  await page.getByRole("tab", { name: "Trace" }).click();
  await page.getByRole("button", { name: "Reprendre ce tracé" }).click();
  await expect(points(page)).toHaveCount(2);
  await expect(page.getByLabel("Nom du point 2")).toHaveValue("Col fictif");
  await page.getByRole("button", { name: "Retirer le point 1" }).click();
  await expect(points(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Abandonner" }).click();
  // La trace précédente est intacte.
  await expect(page.getByRole("heading", { name: "Tracé à la main" })).toBeVisible();
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
});

test("hors de l'onglet Trace, toucher la carte n'ajoute aucun point", async ({ page }) => {
  await openMap(page);
  await page.getByRole("button", { name: "Tracer à la main" }).click();
  await tapMap(page, -60, 0);
  await expect(points(page)).toHaveCount(1);
  await page.getByRole("tab", { name: "Explorer" }).click();
  await tapMap(page, 80, 20);
  await page.getByRole("tab", { name: "Trace" }).click();
  await expect(points(page)).toHaveCount(1);
});

test("deux appuis rapprochés posent des points sans zoomer la carte", async ({ page }) => {
  await openMap(page);
  await page.getByRole("button", { name: "Tracer à la main" }).click();
  const zoom = await center(page).textContent();
  const { x, y } = await visibleCenter(page);
  await page.mouse.dblclick(x + 50, y);
  await page.waitForTimeout(600);
  await expect(points(page)).toHaveCount(1);
  expect(await center(page).textContent()).toBe(zoom);
});
