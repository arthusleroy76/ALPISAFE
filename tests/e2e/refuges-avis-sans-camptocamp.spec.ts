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
  await expect(visits).toContainText("Moyenne du dernier avis de chaque compte : 5 sur 5, 1 compte.", { timeout: 30_000 });
  await expect(visits).toContainText(/Vu ouvert le .+ \d{4}/);
  await expect(visits).toContainText("il y a 6 mois");
  await visits.getByRole("button", { name: "Signaler" }).click();
  await expect(visits).toContainText("Connecte-toi pour publier ou signaler.");
  await settled(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((violation) => `${violation.id} ${violation.nodes[0]?.target}`)).toEqual([]);
});

test("avis supprimé de l'appareil : l'écran dit que la copie reste publiée et propose de la retirer", async ({ page }) => {
  await fakeCatalogue(page);
  await page.route(`${RPC}refuge_declarations_publiques`, (route) => route.fulfill({ json: [] }));
  let published = true;
  await page.route(`${RPC}refuge_avis_publics`, (route) => route.fulfill({ json: published
    ? { total: 1, moyenne: 3, avis: [{ id: "0f8fad5b-d9cb-469f-a165-70867728950e", note: 3, visite: dayFrom(-30), etat_constate: null, acces: "", retour: "Copie fictive.", de_moi: true, cle: "appareil-1" }] }
    : { total: 0, moyenne: null, avis: [] } }));
  await page.route(`${RPC}refuge_avis_supprimer`, (route) => {
    published = false;
    return route.fulfill({ status: 200, contentType: "application/json", body: "null" });
  });
  await page.addInitScript(([hut, visitedOn]) => {
    if (sessionStorage.getItem("pose")) return;
    sessionStorage.setItem("pose", "1");
    localStorage.setItem("alpisafe:refuges-avis", JSON.stringify([{ id: "appareil-1", hut, rating: 3, visitedOn, state: null, access: "", comment: "Copie fictive." }]));
  }, [FIRST.id, dayFrom(-30)]);
  await page.goto(`/fr/refuges?fiche=${FIRST.id}`);
  const shared = page.locator(".visit-shared");
  await expect(shared).toContainText("Ton avis publié", { timeout: 30_000 });
  await expect(shared).not.toContainText("mais il reste publié");
  await page.locator(".sheet-visits").getByRole("button", { name: /^Supprimer l’avis du/ }).click();
  await page.locator(".sheet-visits").getByRole("button", { name: "Supprimer l’avis", exact: true }).click();
  await expect(shared).toContainText("Cet avis n’est pas sur cet appareil, mais il reste publié.");
  await shared.getByRole("button", { name: "Retirer de la publication" }).click();
  await expect(shared).toContainText("Avis retiré de la publication.");
  await expect(shared).not.toContainText("mais il reste publié");
});
