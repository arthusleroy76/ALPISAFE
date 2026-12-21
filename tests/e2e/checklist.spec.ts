import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, explorer, goToStep, importTrack, openMap, settled, shift, test } from "./support";

const openOuting = async (page: Page) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Préparer" }).click();
  await goToStep(page, "Équipe");
};
const section = (page: Page) => page.getByRole("region", { name: "Checklist" });
const lines = (page: Page) => page.getByRole("list", { name: "Lignes de la checklist" }).getByRole("listitem");
const add = async (page: Page, label: string) => {
  await section(page).getByLabel("Ajouter une ligne").fill(label);
  await section(page).getByLabel("Ajouter une ligne").press("Enter");
};
/** Le repli se referme quand on change d'étape : on l'ouvre s'il ne l'est pas. */
const unfold = async (page: Page) => {
  const fold = section(page).locator("details");
  if (!(await fold.evaluate((element) => (element as HTMLDetailsElement).open))) await fold.locator("summary").click();
};
const keep = async (page: Page, name: string) => {
  await unfold(page);
  await section(page).getByLabel("Nom du modèle").fill(name);
  await section(page).getByRole("button", { name: /^(Garder comme|Remplacer le) modèle/ }).click();
};
const reopen = async (page: Page) => {
  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
};

test("checklist vide au départ : tu écris, coches et retires tes lignes, sans verdict", async ({ page, network }) => {
  await openOuting(page);
  await expect(lines(page)).toHaveCount(0);
  await add(page, "Frontale");
  await add(page, "Eau");
  await add(page, "frontale");
  await expect(lines(page)).toHaveCount(2);
  await expect(section(page).getByText("0 sur 2 cochée.")).toBeVisible();
  await section(page).getByRole("checkbox", { name: "Frontale" }).check();
  await section(page).getByRole("checkbox", { name: "Eau" }).check();
  await expect(section(page).getByText("2 sur 2 cochées.")).toBeVisible();
  await expect(section(page).getByText("ne sait pas ce qu’il faut emporter", { exact: false })).toBeVisible();
  await expect(section(page)).not.toContainText(/prêt|sac complet|sûr/i);
  await section(page).getByRole("button", { name: "Retirer Eau" }).click();
  await expect(lines(page)).toHaveCount(1);
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
});

test("modèle gardé sur demande, proposé pour la même activité, repris sans rien retirer, puis supprimé", async ({ page }) => {
  await openOuting(page);
  await expect(section(page).getByText("Mes modèles (0)")).toBeVisible();
  await unfold(page);
  await expect(section(page).getByText("Aucun modèle gardé")).toBeVisible();
  await expect(section(page).getByRole("button", { name: "Garder comme modèle" })).toBeDisabled();
  await goToStep(page, "Objectif");
  await page.getByLabel("Activité").selectOption("alpinisme");
  await goToStep(page, "Équipe");
  await add(page, "Casque");
  await section(page).getByRole("checkbox", { name: "Casque" }).check();
  await unfold(page);
  await section(page).getByLabel("Saison du modèle").selectOption("ete");
  await keep(page, "Alpi d’été");

  await reopen(page);
  // L’adresse a gardé l’onglet « Sortie » : l’import est dans « Trace ».
  await page.getByRole("tab", { name: "Trace" }).click();
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Préparer" }).click();
  await goToStep(page, "Équipe");
  await expect(lines(page)).toHaveCount(0);
  await goToStep(page, "Objectif");
  await page.getByLabel("Activité").selectOption("alpinisme");
  await goToStep(page, "Équipe");
  await add(page, "Eau");
  await unfold(page);
  const models = section(page).getByLabel("Modèle à reprendre");
  await expect(models.locator('optgroup[label="Pour cette activité et cette durée"] option')).toHaveText(["Alpi d’été (alpinisme, été, 1 jour)"]);
  await models.selectOption("Alpi d’été");
  await section(page).getByRole("button", { name: "Reprendre ce modèle" }).click();
  await expect(lines(page)).toHaveCount(2);
  await expect(section(page).getByRole("checkbox", { name: "Casque" })).not.toBeChecked();

  // Sur plusieurs jours, il n'est plus annoncé comme correspondant.
  await goToStep(page, "Objectif");
  await page.getByLabel("Nombre de jours").fill("3");
  await goToStep(page, "Équipe");
  await expect(models.locator('optgroup[label="Autres modèles"] option')).toHaveCount(1);

  // Le même nom remplace, et le bouton le dit avant.
  await unfold(page);
  await section(page).getByLabel("Nom du modèle").fill("alpi d’été");
  await expect(section(page).getByRole("button", { name: "Remplacer le modèle" })).toBeVisible();

  await models.selectOption("Alpi d’été");
  await section(page).getByRole("button", { name: "Supprimer ce modèle" }).click();
  await section(page).getByRole("button", { name: "Confirmer la suppression" }).click();
  await expect(section(page).getByText("Aucun modèle gardé")).toBeVisible();
  await expect(lines(page)).toHaveCount(2);
});

test("la checklist suit la sortie enregistrée et figure dans la fiche", async ({ page }) => {
  await openOuting(page);
  await add(page, "Frontale");
  await add(page, "Eau");
  await section(page).getByRole("checkbox", { name: "Frontale" }).check();
  await goToStep(page, "Fiche");
  await page.getByLabel("Nom de la sortie").fill("Sortie à liste");
  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();

  await reopen(page);
  await page.getByRole("tab", { name: "Préparer" }).click();
  await page.getByRole("button", { name: "Ouvrir Sortie à liste" }).click();
  await goToStep(page, "Équipe");
  await expect(lines(page)).toHaveCount(2);
  await expect(section(page).getByRole("checkbox", { name: "Frontale" })).toBeChecked();
  await expect(section(page).getByRole("checkbox", { name: "Eau" })).not.toBeChecked();

  await goToStep(page, "Fiche");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Télécharger la fiche" }).click()]);
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  const sheet = Buffer.concat(chunks).toString("utf8");
  expect(sheet).toContain("<h2>Checklist</h2>");
  expect(sheet).toContain("1 sur 2 cochée.");
});

test("listes publiées : des liens selon l'activité, rien de recopié", async ({ page, network }) => {
  await openOuting(page);
  const links = section(page).getByRole("link");
  await expect(links).toHaveCount(2);
  await goToStep(page, "Objectif");
  await page.getByLabel("Activité").selectOption("ski");
  await goToStep(page, "Équipe");
  await expect(links).toHaveText([/Club Alpin Suisse.*mars 2021/]);
  await expect(links).toHaveAttribute("target", "_blank");
  await expect(links).toHaveAttribute("rel", /noopener/);
  await goToStep(page, "Objectif");
  await page.getByLabel("Activité").selectOption("escalade");
  await goToStep(page, "Équipe");
  await expect(links).toHaveCount(0);
  await expect(section(page).getByText("Aucune liste publiée relevée")).toBeVisible();
  expect(network.requests.filter((r) => /sac-cas|ffrandonnee/.test(r.url))).toEqual([]);
});

test("stockage refusé : le modèle ne passe pas pour gardé", async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.includes("checklist")) throw new DOMException("plein", "QuotaExceededError");
      write.call(this, key, value);
    };
  });
  await openOuting(page);
  await add(page, "Eau");
  await keep(page, "Essai");
  await expect(section(page).getByRole("alert")).toContainText("n’a pas pu être gardé");
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`accessibilité de la checklist (${colorScheme === "light" ? "clair" : "sombre"})`, () => {
    test.use({ colorScheme });
    test("remplie", async ({ page }) => {
      await openOuting(page);
      await add(page, "Une ligne très longue sans coupure ".repeat(3));
      await keep(page, "Essai");
      await settled(page);
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
      expect(await shift(page)).toEqual({ explorer: 0, extra: 0, window: 0 });
    });
  });
}
