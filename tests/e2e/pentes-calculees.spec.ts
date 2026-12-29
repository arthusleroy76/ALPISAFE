import { center, expect, openLayers, openSearch, openMap, test } from "./support";

const COMPUTED = /^Pentes de plus de 30° \(calculées\)/;

test("éteinte par défaut ; allumée, la carte dit à partir de quel zoom, puis montre la clé et dit d'où vient la pente", async ({ page }) => {
  await openMap(page);
  const workers: string[] = [];
  page.on("worker", (worker) => workers.push(worker.url()));
  await openLayers(page, "Pentes et domaines skiables");
  const box = page.getByRole("checkbox", { name: COMPUTED });
  await expect(box).not.toBeChecked();
  await box.check();
  await expect(page.getByTestId("computed-slopes-notice")).toContainText("à partir du zoom 12");

  // Valais : hors de la carte des pentes de l'IGN.
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Alpes valaisannes/ }).click();
  await expect(center(page)).not.toContainText("45.5500, 6.5500");
  // Le zoom de départ dépend de la taille de la fenêtre de carte : on zoome jusqu'à 12 au moins.
  await expect(async () => {
    if (!/zoom 1[2-4]/.test((await center(page).textContent()) ?? "")) await page.getByRole("button", { name: "Zoomer", exact: true }).click();
    await expect(center(page)).toContainText(/zoom 1[2-4]/, { timeout: 1500 });
  }).toPass({ timeout: 20000 });
  await expect(page.getByTestId("computed-slopes-notice")).toHaveCount(0);
  const key = page.getByTestId("slopes-key");
  await expect(key.getByRole("listitem")).toHaveCount(4);
  await expect(key).toContainText("Pente calculée par AlpiSafe sur le relief");
  await expect.poll(() => workers.length).toBeGreaterThan(0);
});

test("légende et limites : finesse variable, jamais un danger ; choix gardé", async ({ page }) => {
  await openMap(page);
  await openLayers(page, "Pentes et domaines skiables");
  await page.getByRole("checkbox", { name: COMPUTED }).check();
  const legend = page.getByRole("region", { name: "Légende des pentes calculées" });
  await expect(legend.getByRole("list", { name: "Classes de pente", exact: true }).getByRole("listitem")).toHaveCount(4);
  const limits = legend.getByRole("list", { name: "Ce que les pentes calculées ne disent pas" });
  await expect(limits).toContainText("Sa finesse change avec la région et le zoom");
  await expect(limits).toContainText("ni l’état de la neige ni un danger d’avalanche");
  expect((await legend.innerText()).toLowerCase()).not.toContain("sûr");
  await page.reload();
  await openLayers(page, "Pentes et domaines skiables");
  await expect(page.getByRole("checkbox", { name: COMPUTED })).toBeChecked();
});
