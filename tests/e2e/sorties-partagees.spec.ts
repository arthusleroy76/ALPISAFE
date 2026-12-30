import type { Page } from "@playwright/test";
import { expect, explorer, importTrack, openMap, test } from "./support";

/** La même sortie ouverte sur la carte, dans le parcours ou dans deux onglets : personne n'écrase ce qu'il n'a pas changé. */
type Stored = { id: string; title: string; savedAt: string; details: { area: string }; prep: { access: string; triggers: string } | null };

const stored = (page: Page) => page.evaluate(() => new Promise<unknown[]>((resolve, reject) => {
  const request = indexedDB.open("alpisafe", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
  request.onsuccess = () => {
    const read = request.result.transaction("sorties").objectStore("sorties").getAll();
    read.onsuccess = () => { request.result.close(); resolve(read.result); };
    read.onerror = () => reject(read.error);
  };
})) as Promise<Stored[]>;

const header = (page: Page, name: string) => page.locator(".site-header").getByRole("link", { name, exact: true });
const bar = (page: Page) => page.getByRole("navigation", { name: "Étapes de la préparation" });
const step = (page: Page, name: string) => bar(page).getByRole("link", { name: new RegExp(`^${name}`) });
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const access = (page: Page) => page.getByLabel("Route, navette, stationnement");
const kept = (page: Page) => page.getByText(/Gardée sur cet appareil à/).filter({ visible: true });
const gone = (page: Page) => page.getByRole("alert").filter({ hasText: "Cette préparation a été supprimée." });
const area = (page: Page) => page.getByLabel("Secteur", { exact: true });
const mapSave = (page: Page) => page.getByRole("button", { name: "Enregistrer la préparation" }).click();
const mapState = (page: Page) => page.locator(".outing-header-state");

async function organisation(page: Page) {
  await step(page, "Organisation").click();
  await expect(title(page)).toHaveText("Comment s’organise la sortie ?");
}

async function writeAccess(page: Page, text: string) {
  await access(page).fill(text);
  await expect.poll(async () => (await stored(page))[0]?.prep?.access).toBe(text);
}

/** Un brouillon sans tracé, ouvert sur Organisation. */
async function draft(page: Page) {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page).toHaveURL(/\?sortie=/);
  await organisation(page);
}

/** Une sortie avec tracé, ouverte dans le parcours : elle s'ouvre aussi sur la carte. */
async function tracked(page: Page) {
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/montee-fictive.gpx");
  await expect(page).toHaveURL(/\?sortie=/);
  await expect.poll(async () => (await stored(page)).length).toBe(1);
  return (await stored(page))[0].title;
}

/** Les outils de la carte n'ont plus d'entrée au menu : on y va par le routeur, toujours sans recharger. */
const toTools = (page: Page) => page.evaluate(() => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push("/fr/carte/outils"));

/** De la page du parcours à la sortie ouverte sur la carte, sans recharger. */
async function openOnMap(page: Page, name: string) {
  await toTools(page);
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: `Ouvrir ${name}` }).click();
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(area(page)).toBeVisible();
}

async function backTo(page: Page, address: RegExp) {
  for (let i = 0; i < 8 && !address.test(page.url()); i++) await page.goBack();
  await expect(page).toHaveURL(address);
}

test("la carte n'écrase pas ce qui a été écrit dans le parcours pendant qu'elle gardait la sortie", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await mapSave(page);
  await expect(mapState(page)).toHaveText(/^Enregistrée sur cet appareil/);
  await area(page).fill("Secteur de la carte");

  await header(page, "Préparer une sortie").click();
  await page.getByRole("link", { name: /^Reprendre :/ }).click();
  await organisation(page);
  await writeAccess(page, "Car du matin");

  await backTo(page, /\/fr\/carte/);
  await expect(area(page)).toHaveValue("Secteur de la carte");
  await mapSave(page);
  await expect(mapState(page)).toHaveText(/^Enregistrée sur cet appareil/);
  const [outing] = await stored(page);
  expect([outing.details.area, outing.prep?.access]).toEqual(["Secteur de la carte", "Car du matin"]);
});

test("le parcours relit la version de la carte au retour, et une frappe ne l'efface pas", async ({ page }) => {
  const name = await tracked(page);
  await organisation(page);
  await openOnMap(page, name);
  await area(page).fill("Secteur de la carte");
  await mapSave(page);
  await expect(mapState(page)).toHaveText(/^Enregistrée sur cet appareil/);

  await backTo(page, /\/fr\/preparer\/organisation/);
  await writeAccess(page, "Car du matin");
  const [outing] = await stored(page);
  expect(outing.details.area).toBe("Secteur de la carte");
});

test("deux onglets : chacun garde ce que l'autre a écrit", async ({ page, context }) => {
  await draft(page);
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(title(other)).toHaveText("Comment s’organise la sortie ?");
  await writeAccess(other, "Car du matin");
  await page.getByLabel("Prénom").fill("Camille");
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(access(page)).toHaveValue("Car du matin");
  await expect.poll(async () => (await stored(page))[0].prep?.access).toBe("Car du matin");
});

test("un onglet qui redevient visible montre la version gardée", async ({ page, context }) => {
  await draft(page);
  await expect(kept(page)).toBeVisible();
  const other = await context.newPage();
  await other.goto(page.url());
  await writeAccess(other, "Car du matin");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(access(page)).toHaveValue("Car du matin");
});

test("supprimée dans un onglet, la sortie ne revient pas depuis l'autre", async ({ page, context }) => {
  await draft(page);
  await expect(kept(page)).toBeVisible();
  const other = await context.newPage();
  await other.goto(page.url().replace("/organisation", "/relire"));
  await other.getByRole("button", { name: "Supprimer cette préparation" }).click();
  await other.getByRole("button", { name: "Oui, supprimer" }).click();
  await expect(other).toHaveURL(/\/fr\/preparer$/);

  await access(page).fill("Car du matin");
  await expect(gone(page)).toBeVisible();
  await expect(kept(page)).toHaveCount(0);
  expect(await stored(page)).toEqual([]);
  await page.getByRole("link", { name: "Commencer une préparation" }).click();
  await expect(page.getByText("Aucun lieu choisi.")).toBeVisible();
});

test("supprimée depuis la liste de la carte, la sortie n'est plus affichée au retour", async ({ page }) => {
  const name = await tracked(page);
  await organisation(page);
  await expect(kept(page)).toBeVisible();
  await toTools(page);
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: `Supprimer ${name}` }).click();
  await page.getByRole("button", { name: "Confirmer la suppression" }).click();
  await expect.poll(async () => (await stored(page)).length).toBe(0);

  await backTo(page, /\/fr\/preparer\/organisation/);
  await expect(gone(page)).toBeVisible();
  await expect(kept(page)).toHaveCount(0);
  expect(await stored(page)).toEqual([]);
});

test("supprimée dans un autre onglet, l'enregistrement depuis la carte n'écrit rien et le dit", async ({ page, context }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await mapSave(page);
  await expect(mapState(page)).toHaveText(/^Enregistrée sur cet appareil/);
  await area(page).fill("Secteur");
  const other = await context.newPage();
  await other.goto("/fr/preparer/relire?sortie=" + (await stored(page))[0].id);
  await other.getByRole("button", { name: "Supprimer cette préparation" }).click();
  await other.getByRole("button", { name: "Oui, supprimer" }).click();
  await expect(other).toHaveURL(/\/fr\/preparer$/);

  await mapSave(page);
  await expect(page.getByText("Cette sortie a été supprimée ailleurs", { exact: false })).toBeVisible();
  await expect(mapState(page)).toHaveText("Jamais enregistrée");
  expect(await stored(page)).toEqual([]);
});

test("une sortie suivie dont la trace a été retirée se suit au lieu noté, et peut s'arrêter", async ({ page }) => {
  const name = await tracked(page);
  await toTools(page);
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: `Suivre les changements : ${name}` }).click();
  await expect(page.getByRole("button", { name: `Ne plus suivre : ${name}` })).toBeVisible();

  await backTo(page, /\/fr\/preparer\?sortie=/);
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Retirer la trace" }).click();
  await expect.poll(async () => (await stored(page) as unknown as { main: unknown }[])[0].main).toBeNull();
  await toTools(page);
  await page.getByRole("tab", { name: "Organisation" }).click();
  // Le lieu noté à l'import reste : c'est lui qui est comparé, et l'écran le dit. Sans date, la météo ne l’est pas.
  const point = page.getByTestId("follow-point");
  await expect(point).toContainText("Sans trace, le bulletin SLF, Euregio, AINEVA ou Val d’Aran est suivi en un seul point");
  await page.getByRole("button", { name: `Ne plus suivre : ${name}` }).click();
  await expect(point).toHaveCount(0);
});
