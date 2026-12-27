import AxeBuilder from "@axe-core/playwright";
import type { Page, Route } from "@playwright/test";
import { dayFrom, fakeCatalogue, FIRST, OLD_ID, SECOND } from "./refuges-fictifs";
import { expect, settled, test } from "./support";

/** Serveur « sans-camptocamp » : réseau gardiens allumé, Supabase factice, tout est intercepté ici. */
const RPC = "http://127.0.0.1:54321/rest/v1/rpc/refuge_declarations_publiques";

const row = (structure: string, champ: string, valeur: string, over: Record<string, unknown> = {}) => ({
  structure, champ, valeur, role: "gardien", debut: dayFrom(0), fin: null, declare_le: dayFrom(0), confirme_le: dayFrom(0), validite_jours: 7, ...over,
});

type Answer = (route: Route, asked: string[]) => unknown;

test.use({ serviceWorkers: "block" });

/** Rend les listes d'identifiants demandées à la base. */
async function mock(page: Page, answer: Answer) {
  const calls: string[][] = [];
  await fakeCatalogue(page);
  await page.route(RPC, (route) => {
    const asked = (route.request().postDataJSON() as { p_structures: string[] }).p_structures;
    calls.push(asked);
    return answer(route, asked);
  });
  return calls;
}

const sheet = (page: Page) => page.getByRole("region", { name: "Voir la fiche" });
const block = (page: Page) => sheet(page).locator("section").filter({ has: page.getByRole("heading", { level: 3, name: "Déclaré par le refuge" }) });

async function open(page: Page, fiche: { id: string; name: string }) {
  await page.goto(`/fr/refuges?fiche=${fiche.id}`);
  await expect(page.getByRole("heading", { level: 2, name: fiche.name })).toBeVisible();
}

test("sans compte : le bloc précède « État », qui ne change pas, et dit la contradiction", async ({ page }) => {
  const calls = await mock(page, (route) => route.fulfill({ json: [
    row(FIRST.id, "ouverture", "ferme", { fin: dayFrom(20), role: "gestionnaire" }),
    row(FIRST.id, "information", "Passerelle fictive retirée."),
    row(OLD_ID, "gardiennage", "garde", { debut: dayFrom(200), fin: dayFrom(260) }),
  ] }));
  await open(page, FIRST);
  await expect(block(page)).toContainText("Refuge fermé");
  await expect(block(page)).toContainText("Déclaré par le gestionnaire");
  await expect(block(page)).toContainText("Passerelle fictive retirée.");
  await expect(block(page).getByRole("heading", { name: "À venir" })).toBeVisible();
  await expect(block(page)).toContainText("Période gardée");
  await expect(block(page)).toContainText("qui indique « Ouvert »");
  await expect(sheet(page).locator("section h3").first()).toHaveText("Déclaré par le refuge");
  await expect(sheet(page).locator(".sheet-states .sheet-state").first()).toContainText("Ouvert");
  // Un seul bloc et une seule lecture : la fiche redessinée ne le monte pas une seconde fois.
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { level: 3, name: "Déclaré par le refuge" })).toHaveCount(1);
  expect(calls).toEqual([[FIRST.id, OLD_ID]]);
  await settled(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((violation) => `${violation.id} ${violation.nodes[0]?.target}`)).toEqual([]);
});

test("rien de déclaré : une ligne le dit, sans conclure sur l'ouverture", async ({ page }) => {
  await mock(page, (route) => route.fulfill({ json: [] }));
  await open(page, FIRST);
  await expect(block(page)).toContainText("Le refuge n’a rien déclaré ici. Cela ne dit pas qu’il est ouvert ou fermé.");
});

test("base en panne : jamais « rien déclaré », puis « Réessayer »", async ({ page }) => {
  let down = true;
  await mock(page, (route) => (down ? route.fulfill({ status: 500, json: { message: "panne fictive" } }) : route.fulfill({ json: [row(FIRST.id, "eau", "non")] })));
  await open(page, FIRST);
  await expect(block(page).getByRole("alert")).toContainText("n’ont pas pu être lues");
  await expect(block(page)).not.toContainText("rien déclaré ici");
  down = false;
  await block(page).getByRole("button", { name: "Réessayer" }).click();
  await expect(block(page)).toContainText("Pas d’eau");
});

test("changer de fiche : la réponse de la précédente ne s'affiche jamais", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let lateAnswered = false;
  await mock(page, async (route, asked) => {
    if (asked[0] === SECOND.id) return route.fulfill({ json: [row(SECOND.id, "eau", "oui")] });
    await held;
    await route.fulfill({ json: [row(FIRST.id, "information", "Réponse tardive de la première fiche.")] });
    lateAnswered = true;
  });
  await open(page, FIRST);
  await expect(block(page)).toContainText("Lecture des déclarations…");
  await page.getByRole("button", { name: "Revenir à la liste" }).click();
  await page.locator(".catalogue-list li button").filter({ hasText: SECOND.name }).click();
  await expect(block(page)).toContainText("Eau disponible");
  release();
  await expect.poll(() => lateAnswered).toBe(true);
  await page.waitForTimeout(500);
  await expect(block(page)).toContainText("Eau disponible");
  await expect(sheet(page)).not.toContainText("Réponse tardive");
});

test("page traduite : le bloc est dans la langue affichée", async ({ page }) => {
  await mock(page, (route) => route.fulfill({ json: [] }));
  await page.goto(`/de/refuges?fiche=${FIRST.id}`);
  await expect(page.getByRole("heading", { level: 3, name: "Angaben der Hütte" })).toBeVisible();
  await expect(page.getByText("Die Hütte hat hier nichts angegeben.")).toBeVisible();
});
