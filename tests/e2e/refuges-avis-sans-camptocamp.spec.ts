import AxeBuilder from "@axe-core/playwright";
import { dayFrom, fakeCatalogue, FIRST } from "./refuges-fictifs";
import { expect, settled, test } from "./support";

/** Serveur « sans-camptocamp » : avis partagés allumés, Supabase factice, tout est intercepté ici. */
const RPC = "http://127.0.0.1:54321/rest/v1/rpc/";

test.use({ serviceWorkers: "block" });

test("avis partagés : lus sans compte, datés, et publier demande de se connecter", async ({ page }) => {
  await fakeCatalogue(page);
  await page.route(`${RPC}refuge_declarations_publiques`, (route) => route.fulfill({ json: [] }));
  await page.route(`${RPC}refuge_avis_publics`, (route) => route.fulfill({ json: {
    total: 1, moyenne: 5, avis: [{ id: "0f8fad5b-d9cb-469f-a165-70867728950e", note: 5, visite: dayFrom(-200), etat_constate: "ouvert", acces: "", retour: "Retour fictif.", de_moi: false }],
  } }));
  await page.route(`${RPC}refuge_avis_signaler`, (route) => route.fulfill({ status: 401, json: { code: "42501", message: "permission denied" } }));
  await page.goto(`/fr/refuges?fiche=${FIRST.id}`);
  const visits = page.locator(".sheet-visits");
  await expect(visits).toContainText("Moyenne des avis partagés : 5 sur 5, 1 avis.", { timeout: 30_000 });
  await expect(visits).toContainText(/Vu ouvert le .+ \d{4}/);
  await expect(visits).toContainText("il y a 6 mois");
  await visits.getByRole("button", { name: "Signaler" }).click();
  await expect(visits).toContainText("Connecte-toi pour publier ou signaler.");
  await settled(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((violation) => `${violation.id} ${violation.nodes[0]?.target}`)).toEqual([]);
});
