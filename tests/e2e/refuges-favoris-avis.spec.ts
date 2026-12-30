import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect, settled, test } from "./support";

/** Le catalogue publié est lu tel quel : il est servi par le site. */
const GOUTER = { id: "rfa813d3e9000", name: "Refuge du Goûter" };
const SHOTS = process.env.CAPTURES;

const sheet = (page: Page) => page.getByRole("region", { name: "Voir la fiche" });
const visits = (page: Page) => sheet(page).locator(".sheet-visits");
const panel = (page: Page) => page.locator(".prep-night");

async function openSheet(page: Page) {
  await page.goto(`/fr/refuges?fiche=${GOUTER.id}`);
  await expect(page.getByRole("heading", { level: 2, name: GOUTER.name })).toBeVisible({ timeout: 30_000 });
}

/** Une date passée, à l'heure de la machine. */
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toLocaleDateString("sv-SE");

async function clean(page: Page) {
  await settled(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((violation) => `${violation.id} ${violation.nodes[0]?.target}`)).toEqual([]);
}

/** Aucun débordement aux trois largeurs, et des captures claires et sombres quand on les demande. */
async function widths(page: Page, block: Locator, name: string) {
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(block).toBeVisible();
    // Attendu, pas lu une fois : la carte reprend sa taille après la fenêtre.
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), { message: `${name} ${width}` }).toBeLessThanOrEqual(0);
    if (!SHOTS) continue;
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await settled(page);
      await block.screenshot({ path: `${SHOTS}/${name}-${width}-${colorScheme}.png` });
    }
    await page.emulateMedia({ colorScheme: "light" });
  }
}

test("favori gardé après rechargement, retrouvé dans « Mes refuges », puis retiré", async ({ page }) => {
  await openSheet(page);
  const button = sheet(page).locator(".sheet-favorite button");
  await expect(button).toHaveText("Ajouter aux favoris");
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(button).toHaveText("Dans tes favoris");
  await page.reload();
  await expect(button).toHaveAttribute("aria-pressed", "true", { timeout: 30_000 });
  await widths(page, sheet(page).locator(".sheet-favorite"), "bouton");
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.goto("/fr/refuges");
  const mine = page.locator(".catalogue-favorites");
  await mine.locator("summary").click();
  await expect(mine.locator("li")).toContainText(GOUTER.name);
  await clean(page);
  await widths(page, mine, "favoris");
  await mine.locator(".favorite-open").click();
  await expect(page.getByRole("heading", { level: 2, name: GOUTER.name })).toBeVisible();
  await page.getByRole("button", { name: "Revenir à la liste" }).click();
  await mine.getByRole("button", { name: `Retirer ${GOUTER.name} des favoris` }).click();
  await expect(mine.getByRole("status")).toHaveText(`${GOUTER.name} retiré de tes favoris.`);
  await expect(mine.getByRole("status")).toBeFocused();
  await page.reload();
  await expect(mine.locator("summary")).toHaveText("Mes refuges (0)");
  await mine.locator("summary").click();
  await expect(mine).toContainText("Aucun favori");
});

test("avis saisi au clavier, gardé, modifié puis supprimé ; les blocs de sources ne changent pas", async ({ page }) => {
  await openSheet(page);
  await expect(visits(page)).toContainText("Un retour dit ce qui a été vu ce jour-là, pas l’état d’aujourd’hui.");
  await expect(visits(page)).toContainText("Tes avis restent sur cet appareil.");
  await expect(visits(page)).toContainText("Aucun avis de ta part.");
  const states = await sheet(page).locator(".sheet-states").innerText();

  const add = visits(page).getByRole("button", { name: "Ajouter un avis" });
  await add.focus();
  await page.keyboard.press("Enter");
  const save = visits(page).getByRole("button", { name: "Enregistrer l’avis" });
  await save.press("Enter");
  await expect(visits(page)).toContainText("Choisis une note de 1 à 5.");
  await expect(visits(page)).toContainText("Indique la date de ta visite.");
  await expect(visits(page).getByRole("radio", { name: "1" })).toBeFocused();
  // Les flèches choisissent la note, comme tout groupe de boutons radio.
  await page.keyboard.press("Space");
  for (let step = 0; step < 3; step++) await page.keyboard.press("ArrowRight");
  await expect(visits(page).getByRole("radio", { name: "4" })).toBeChecked();
  const date = visits(page).getByLabel("Date de visite");
  await date.fill(daysAgo(-2));
  await save.press("Enter");
  await expect(visits(page)).toContainText("La date de visite ne peut pas être dans le futur.");
  await date.fill(daysAgo(130));
  await visits(page).getByLabel("État constaté (facultatif)").selectOption("ouvert");
  await visits(page).getByLabel("Accès observé (facultatif)").fill("Sentier sec, fictif.");
  await visits(page).getByLabel("Ton retour (facultatif)").fill("Accueil simple, fictif.");
  await save.press("Enter");

  await expect(visits(page).getByRole("status")).toHaveText("Avis enregistré.");
  await expect(visits(page)).toContainText("Moyenne de tes avis : 4 sur 5, 1 avis.");
  await expect(visits(page).locator(".visit-stars")).toHaveText("★★★★☆");
  await expect(visits(page)).toContainText(/Visite du .+ \d{4}, il y a 4 mois/);
  await expect(visits(page)).toContainText(/Vu ouvert le /);
  // Un ancien avis ne change aucun état : ni sur la fiche, ni dans la liste.
  expect(await sheet(page).locator(".sheet-states").innerText()).toBe(states);
  await expect(page.locator(".catalogue-list")).not.toContainText("Vu ouvert");
  await clean(page);
  await widths(page, visits(page), "avis");

  await page.reload();
  await expect(visits(page)).toContainText("Accueil simple, fictif.", { timeout: 30_000 });
  await visits(page).getByRole("button", { name: /^Modifier l’avis du/ }).click();
  await visits(page).getByRole("radio", { name: "2" }).check({ force: true });
  await clean(page);
  await widths(page, visits(page), "avis-formulaire");
  await visits(page).getByRole("button", { name: "Enregistrer l’avis" }).click();
  await page.reload();
  await expect(visits(page)).toContainText("Moyenne de tes avis : 2 sur 5, 1 avis.", { timeout: 30_000 });

  const remove = visits(page).getByRole("button", { name: /^Supprimer l’avis du/ });
  await remove.click();
  await expect(visits(page).getByRole("button", { name: "Annuler" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(remove).toBeFocused();
  await remove.click();
  await visits(page).getByRole("button", { name: "Supprimer l’avis", exact: true }).click();
  await expect(visits(page).getByRole("status")).toHaveText("Avis supprimé.");
  await page.reload();
  await expect(visits(page)).toContainText("Aucun avis de ta part.", { timeout: 30_000 });
});

test("supprimer un autre avis ne ferme ni n'efface le formulaire en cours", async ({ page }) => {
  await openSheet(page);
  for (const [date, comment] of [["2026-01-05", "Premier retour, fictif."], ["2026-02-05", "Second retour, fictif."]]) {
    await visits(page).getByRole("button", { name: "Ajouter un avis" }).click();
    await visits(page).getByRole("radio", { name: "4", exact: true }).check({ force: true });
    await visits(page).getByLabel("Date de visite").fill(date);
    await visits(page).getByLabel("Ton retour (facultatif)").fill(comment);
    await visits(page).getByRole("button", { name: "Enregistrer l’avis" }).click();
    await expect(visits(page)).toContainText(comment);
  }

  await visits(page).getByRole("button", { name: "Ajouter un avis" }).click();
  const comment = visits(page).getByLabel("Ton retour (facultatif)");
  await comment.fill("En cours de saisie, fictif.");
  await expect(visits(page).getByRole("button", { name: /^Modifier l’avis du/ })).toHaveCount(0);
  const remove = visits(page).getByRole("button", { name: /^Supprimer l’avis du/ });
  await remove.first().click();
  await visits(page).getByRole("button", { name: "Annuler" }).first().click();
  await expect(remove.first()).toBeFocused();
  await expect(comment).toHaveValue("En cours de saisie, fictif.");
  await remove.first().click();
  await visits(page).getByRole("button", { name: "Supprimer l’avis", exact: true }).click();
  await expect(visits(page).getByRole("status")).toHaveText("Avis supprimé.");
  await expect(comment).toHaveValue("En cours de saisie, fictif.");

  // Pendant la modification d'un avis aussi.
  await visits(page).getByRole("button", { name: "Annuler" }).click();
  await visits(page).getByRole("button", { name: "Ajouter un avis" }).click();
  await visits(page).getByRole("radio", { name: "3", exact: true }).check({ force: true });
  await visits(page).getByLabel("Date de visite").fill("2026-03-05");
  await visits(page).getByRole("button", { name: "Enregistrer l’avis" }).click();
  await visits(page).getByRole("button", { name: /^Modifier l’avis du/ }).first().click();
  await comment.fill("Modification en cours, fictive.");
  await remove.first().click();
  await visits(page).getByRole("button", { name: "Supprimer l’avis", exact: true }).click();
  await expect(visits(page).getByRole("status")).toHaveText("Avis supprimé.");
  await expect(comment).toHaveValue("Modification en cours, fictive.");
});

test("une écriture que le navigateur refuse est annoncée", async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.startsWith("alpisafe:refuges")) throw new DOMException("plein", "QuotaExceededError");
      original.call(this, key, value);
    };
  });
  await openSheet(page);
  await sheet(page).getByRole("button", { name: "Ajouter aux favoris" }).click();
  await expect(sheet(page).getByRole("alert")).toContainText("ne l’a pas enregistré");

  // Un avis refusé reste dans le formulaire : rien de tapé n'est perdu.
  await visits(page).getByRole("button", { name: "Ajouter un avis" }).click();
  await visits(page).getByRole("radio", { name: "4", exact: true }).check();
  await visits(page).getByLabel("Date de visite").fill("2026-01-05");
  await visits(page).getByLabel("Ton retour (facultatif)").fill("Trace faite");
  await visits(page).getByRole("button", { name: "Enregistrer l’avis" }).click();
  await expect(visits(page).getByRole("alert")).toBeVisible();
  await expect(visits(page).getByLabel("Ton retour (facultatif)")).toHaveValue("Trace faite");
  // Un second essai reprend le même avis : pas de doublon dans la liste ni dans la moyenne.
  await visits(page).getByRole("button", { name: "Enregistrer l’avis" }).click();
  await expect(visits(page)).toContainText("Moyenne de tes avis : 4 sur 5, 1 avis.");
  await expect(visits(page).locator(".visit-stars")).toHaveCount(1);
});

test("Nuit en refuge ? Oui déplie la fiche utile du favori, gardée après rechargement ; Non replie sans effacer", async ({ page }) => {
  await openSheet(page);
  await sheet(page).getByRole("button", { name: "Ajouter aux favoris" }).click();

  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page).toHaveURL(/\?sortie=/);
  await page.goto(page.url().replace("/fr/preparer", "/fr/preparer/organisation"));

  const question = page.getByRole("group", { name: "Nuit en refuge ?" });
  await expect(panel(page)).toHaveCount(0);
  await question.getByRole("radio", { name: "Oui" }).check();
  await expect(page.getByText("Panneau du refuge déplié.")).toBeAttached();
  // Aucun refuge choisi : la recherche par nom est déjà ouverte.
  await expect(panel(page).getByRole("searchbox", { name: "Nom du refuge" })).toBeVisible();
  await panel(page).getByRole("group", { name: "Tes favoris" }).getByRole("button", { name: GOUTER.name }).click();
  const info = panel(page).getByRole("region", { name: "Fiche du refuge choisi" });
  await expect(panel(page).getByLabel("Refuge", { exact: true })).toHaveValue(GOUTER.name);
  for (const label of ["Ouverture", "Accès", "Position", "Site du refuge", "Réservation"]) await expect(info.locator("dt", { hasText: new RegExp(`^${label}$`) })).toBeVisible();
  await expect(info).toContainText("Inconnu");
  await expect(info).toContainText(/OpenStreetMap, /);
  await clean(page);
  await widths(page, panel(page), "nuit");

  await page.reload();
  await expect(info).toContainText(GOUTER.name, { timeout: 30_000 });
  await expect(panel(page).getByLabel("Refuge", { exact: true })).toHaveValue(GOUTER.name);

  await question.getByRole("radio", { name: "Non" }).check();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByText("Panneau du refuge replié.")).toBeAttached();
  await question.getByRole("radio", { name: "Oui" }).check();
  await expect(panel(page).getByLabel("Refuge", { exact: true })).toHaveValue(GOUTER.name);
  await expect(info).toContainText(GOUTER.name);

  // Sans favori, la recherche du catalogue désigne la fiche, au clavier.
  await panel(page).getByLabel("Refuge", { exact: true }).fill("Un nom écrit à la main");
  await expect(info).toHaveCount(0);
  await panel(page).locator(".night-catalogue summary").press("Enter");
  await panel(page).getByRole("searchbox", { name: "Nom du refuge" }).fill("gouter");
  await panel(page).getByRole("button", { name: new RegExp(`^Choisir ${GOUTER.name}`) }).press("Enter");
  await expect(info).toContainText(GOUTER.name);
});
