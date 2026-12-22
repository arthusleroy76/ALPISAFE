import { expect, goToStep, importTrack, openMap, test } from "./support";

/**
 * Serveur de parcours par défaut (projet « ordinateur », voir playwright.config.ts) : les comptes sont
 * éteints, comme en ligne aujourd'hui. Les parcours avec les comptes allumés sont dans
 * `sorties-compte-sans-camptocamp.spec.ts`, sur le second serveur (variables figées au build).
 */
test("comptes éteints : aucun bouton « Garder aussi dans mon compte », aucune requête vers Supabase", async ({ page, network }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Garder aussi dans mon compte" })).toHaveCount(0);
  await expect(page.getByText("Dans mon compte")).toHaveCount(0);
  expect(network.requests.some((r) => r.url.includes("rest/v1") || r.url.includes("supabase") || r.url.includes("54321"))).toBe(false);
});
