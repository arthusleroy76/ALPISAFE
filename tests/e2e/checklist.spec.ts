import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, explorer, goToStep, importTrack, openMap, settled, shift, test } from "./support";

const openOuting = async (page: Page) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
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
  await page.getByRole("tab", { name: "Sortie" }).click();
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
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
  await page.getByRole("tab", { name: "Organisation" }).click();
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

const reminder = (page: Page) => page.getByRole("region", { name: "Rappel par activité et saison" });
const reminderLines = (page: Page) => reminder(page).getByRole("list", { name: "Lignes du rappel" }).getByRole("listitem");

test("rappel par activité : suit la sortie, se change, garde les cases après rechargement et alimente la checklist", async ({ page, network }) => {
  // Sans date de sortie, la saison du rappel est celle du jour : jour figé pour que les lignes ne changent pas avec le calendrier.
  await page.clock.setFixedTime(new Date("2027-07-12T09:00:00Z"));
  await openOuting(page);
  await goToStep(page, "Objectif");
  await page.getByLabel("Activité").selectOption("escalade");
  await goToStep(page, "Équipe");
  await expect(reminder(page).getByLabel("Activité du rappel")).toHaveValue("escalade");
  await expect(reminder(page).getByText("Chaussons d’escalade")).toBeVisible();
  await expect(reminder(page).getByText("DVA")).toHaveCount(0);
  await expect(reminder(page)).not.toContainText(/prêt|sûr|obligatoire/i);
  await expect(reminder(page).getByText("ne remplace pas ton jugement", { exact: false })).toBeVisible();

  await reminder(page).getByLabel("Activité du rappel").selectOption("ski");
  await reminder(page).getByLabel("Saison du rappel").selectOption("hiver");
  await expect(reminder(page).getByText("DVA, et savoir s’en servir")).toBeVisible();
  await expect(reminder(page).getByText("Chaussons d’escalade")).toHaveCount(0);
  await reminder(page).getByRole("checkbox", { name: "Eau et en-cas" }).check();
  await expect(reminder(page).getByText(/^1 sur \d+ cochée pour cette sortie, sur cet appareil\.$/)).toBeVisible();

  await reminder(page).getByRole("button", { name: "Ajouter à ma checklist" }).click();
  expect(await lines(page).count()).toBe(await reminderLines(page).count());
  await expect(section(page).getByRole("checkbox", { name: "Eau et en-cas" })).not.toBeChecked();

  await reopen(page);
  await page.getByRole("tab", { name: "Sortie" }).click();
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Équipe");
  await expect(reminder(page).getByRole("checkbox", { name: "Eau et en-cas" })).toBeChecked();
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
});

test("rappel : saison déduite de la date de la sortie, sans accroc d’accessibilité", async ({ page }) => {
  await openOuting(page);
  await goToStep(page, "Objectif");
  await page.getByLabel("Date de départ").fill("2027-01-20");
  await goToStep(page, "Équipe");
  await expect(reminder(page).getByLabel("Saison du rappel")).toHaveValue("hiver");
  await expect(reminder(page).getByText("Gants de rechange")).toBeVisible();
  // Les blocs d'une étape montent en fondu : le contraste se lit une fois l'animation finie.
  await settled(page);
  const results = await new AxeBuilder({ page }).include('[aria-labelledby="reminder-title"]').analyze();
  expect(results.violations).toEqual([]);
});

test("rappel : l'action et la réserve se lisent avant la liste, et sans date la saison du jour est dite", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-12T09:00:00Z"));
  await openOuting(page);
  await goToStep(page, "Objectif");
  await page.getByLabel("Activité").selectOption("ski");
  await goToStep(page, "Équipe");
  const top = async (locator: ReturnType<typeof reminder>) => (await locator.boundingBox())!.y;
  const list = reminder(page).getByRole("list", { name: "Lignes du rappel" });
  expect(await top(reminder(page).getByRole("button", { name: "Ajouter à ma checklist" }))).toBeLessThan(await top(list));
  expect(await top(reminder(page).getByText("ne remplace pas ton jugement", { exact: false }))).toBeLessThan(await top(list));
  await expect(reminder(page).getByLabel("Saison du rappel")).toHaveValue("hiver");
  await expect(reminder(page)).toContainText("Sans date de sortie, la saison affichée est celle d’aujourd’hui : change-la si besoin.");
});

test("rappel et checklist : une case non cochée est vide, une case cochée porte une coche", async ({ page }) => {
  await openOuting(page);
  await reminder(page).getByRole("button", { name: "Ajouter à ma checklist" }).click();
  const mark = (box: ReturnType<typeof section>) => box.evaluate((el) => getComputedStyle(el, "::after").opacity);
  for (const list of [reminder(page), section(page)]) {
    const box = list.getByRole("checkbox", { name: "Eau et en-cas" });
    expect(await mark(box)).toBe("0");
    const before = (await box.boundingBox())!.width;
    await box.check();
    expect(await mark(box)).toBe("1");
    expect((await box.boundingBox())!.width, "le texte ne bouge pas").toBeCloseTo(before, 1);
  }
});
