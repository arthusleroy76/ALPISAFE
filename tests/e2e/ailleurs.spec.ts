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
  await block.locator("summary").click();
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
