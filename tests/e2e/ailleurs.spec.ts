import AxeBuilder from "@axe-core/playwright";
import { expect, goToStep, importTrack, openMap, test } from "./support";

test("« Ailleurs pour ta sortie » : replié, des liens sortants, rien n'est envoyé avant le clic", async ({ page, network }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Conditions");

  const block = page.getByTestId("elsewhere");
  const link = block.getByRole("link", { name: "meteoblue" });
  await expect(link).toBeHidden();
  await block.locator("summary").first().click();
  // Chaque besoin est replié : le bloc reste court.
  await expect(link).toBeHidden();
  for (const need of ["Glace et eau vive", "Routes et cols", "Transports en commun", "Réglementation : faune, chasse, escalade"]) {
    await expect(block.getByRole("region", { name: need }).locator("summary")).toBeVisible();
  }
  const all = block.getByRole("link", { name: "Voir tous les sites" });
  await expect(all).toHaveAttribute("href", "/fr/outils/sites-de-montagne");
  expect((await all.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(block.getByRole("heading", { level: 3, name: /^Routes et cols/ })).toBeVisible();
  await block.getByRole("region", { name: "Météo" }).locator("summary").click();
  await block.getByRole("region", { name: "Récits et itinéraires" }).locator("summary").click();
  await expect(link).toHaveAttribute("href", "https://www.meteoblue.com/fr/meteo/semaine/45.00N6.00E");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  await expect(block.getByRole("link", { name: "camptocamp", exact: true })).toHaveAttribute("href", /^https:\/\/www\.camptocamp\.org\/outings\?bbox=\d+,\d+,\d+,\d+$/);
  await expect(block).toContainText("Rien ne part avant ton clic");
  await expect(block).toContainText("Chaque lien s’ouvre dans un nouvel onglet.");
  await expect(block.getByRole("link", { name: "MétéoSuisse" })).toHaveCount(0);
  expect(network.requests.filter((r) => /meteoblue|refuges\.info\/nav|cartes\.gouv/.test(r.url))).toEqual([]);

  // Un contraste mesuré pendant une apparition en fondu échoue par moments.
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => null))));
  const results = await new AxeBuilder({ page }).include("[data-testid=elsewhere]").analyze();
  expect(results.violations).toEqual([]);
});

test("départ à moins de 2 km d'une frontière : les sites des deux pays, et l'écran le dit", async ({ page }) => {
  await openMap(page);
  const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="test"><trk><name>Trace fictive</name><trkseg>${
    [0, 1, 2, 3].map((i) => `<trkpt lat="${44.931 + i / 1000}" lon="6.723"><ele>${1850 + i * 30}</ele></trkpt>`).join("")
  }</trkseg></trk></gpx>`;
  await page.locator('input[type="file"]').first().setInputFiles({ name: "frontiere-fictive.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx) });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Conditions");
  const block = page.getByTestId("elsewhere");
  await block.locator("summary").first().click();
  await expect(block.getByRole("status")).toHaveText("Près d’une frontière : les sites des pays voisins sont proposés aussi.");
  await block.getByRole("region", { name: "Routes et cols" }).locator("summary").click();
  await expect(block.getByRole("link", { name: "Bison Futé" })).toBeVisible();
  await expect(block.getByRole("link", { name: "CCISS" })).toBeVisible();
});
