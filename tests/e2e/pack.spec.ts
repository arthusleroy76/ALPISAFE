import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, explorer, goToStep, importTrack, openMap, settled, shift, test } from "./support";

const openOuting = async (page: Page) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Équipe");
};
const section = (page: Page) => page.getByRole("region", { name: "Sac et poids" });
/** Le repli se referme quand on change d'étape : on l'ouvre s'il ne l'est pas. */
const unfold = async (page: Page) => {
  const fold = section(page).locator("details");
  if (!(await fold.evaluate((element) => (element as HTMLDetailsElement).open))) await fold.locator("summary").click();
};
const lines = (page: Page) => page.getByRole("list", { name: "Lignes du sac" }).getByRole("listitem");
const totals = (page: Page) => section(page).getByTestId("pack-totals");
const add = async (page: Page, name: string, grams = "", basis = "pesé", count = "1") => {
  await section(page).getByLabel("Objet", { exact: true }).fill(name);
  await section(page).getByLabel("Poids d’un objet, en grammes").fill(grams);
  await section(page).getByLabel("Ce poids est").selectOption(basis);
  await section(page).getByLabel("Quantité", { exact: true }).fill(count);
  await section(page).getByRole("button", { name: "Ajouter au sac", exact: true }).first().click();
};
const reopen = async (page: Page) => {
  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
};

test("le pesé et l'estimé restent séparés, une ligne sans poids ne compte pas, et aucun verdict", async ({ page, network }) => {
  await openOuting(page);
  await expect(lines(page)).toHaveCount(0);
  await expect(totals(page)).toHaveCount(0);
  await add(page, "Corde de 60 m", "3100");
  await add(page, "Gourde", "500", "estimé", "2");
  await add(page, "Gants");
  await add(page, "corde de 60 m", "1");
  await expect(lines(page)).toHaveCount(3);
  await expect(totals(page)).toHaveText("Pesé : 3,1 kg · estimé : 1,0 kg · 1 ligne sans poids, non comptée");
  await expect(lines(page).nth(1)).toContainText("1,0 kg estimé (2 × 500 g)");
  await expect(lines(page).nth(2)).toContainText("poids non renseigné");

  await section(page).getByLabel("Quantité de Gourde").fill("3");
  await expect(totals(page)).toContainText("estimé : 1,5 kg");
  await section(page).getByRole("button", { name: "Retirer Gants" }).click();
  await expect(totals(page)).toHaveText("Pesé : 3,1 kg · estimé : 1,5 kg");
  await expect(section(page)).toContainText("AlpiSafe n’estime aucun poids");
  await expect(section(page)).not.toContainText(/sac complet|trop lourd :|léger|prêt/i);
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
});

test("un poids refusé est expliqué et n'ajoute rien", async ({ page }) => {
  await openOuting(page);
  await section(page).getByLabel("Objet", { exact: true }).fill("Piolet");
  const grams = section(page).getByLabel("Poids d’un objet, en grammes");
  for (const bad of ["1,5", "12 kg", "0", "60000"]) {
    await grams.fill(bad);
    await expect(section(page).getByText("Écris des grammes entiers")).toBeVisible();
    await expect(section(page).getByRole("button", { name: "Ajouter au sac", exact: true })).toBeDisabled();
  }
  await grams.fill("450");
  await expect(section(page).getByText("Écris des grammes entiers")).toHaveCount(0);
  await expect(section(page).getByRole("button", { name: "Ajouter au sac", exact: true })).toBeEnabled();
});

test("mon matériel : gardé sur demande, retrouvé après rechargement, ajouté au sac, puis oublié", async ({ page }) => {
  await openOuting(page);
  await unfold(page);
  await expect(section(page).getByText("Aucun objet gardé")).toBeVisible();
  await add(page, "Piolet", "450", "pesé", "2");
  await section(page).getByRole("button", { name: "Garder Piolet dans mon matériel" }).click();

  await reopen(page);
  await page.getByRole("tab", { name: "Sortie" }).click();
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Équipe");
  await expect(lines(page)).toHaveCount(0);
  await expect(section(page).getByText("Mon matériel (1)")).toBeVisible();
  await unfold(page);
  const gear = section(page).getByLabel("Objet de mon matériel");
  await expect(gear.locator("option")).toHaveText(["Choisir", "Piolet · 450 g pesé"]);
  await gear.selectOption("Piolet");
  await section(page).getByRole("button", { name: "Ajouter au sac", exact: true }).last().click();
  await expect(lines(page)).toHaveCount(1);
  await expect(totals(page)).toHaveText("Pesé : 450 g");

  await section(page).getByRole("button", { name: "Oublier cet objet" }).click();
  await section(page).getByRole("button", { name: "Confirmer l’oubli" }).click();
  await expect(section(page).getByText("Aucun objet gardé")).toBeVisible();
  await expect(lines(page)).toHaveCount(1);
});

test("le sac suit la sortie enregistrée et figure dans la fiche", async ({ page }) => {
  await openOuting(page);
  await add(page, "Corde", "3100");
  await add(page, "Gourde", "500", "estimé");
  await add(page, "Gants");
  await goToStep(page, "Fiche");
  await page.getByLabel("Nom de la sortie").fill("Sortie au sac");
  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();

  await reopen(page);
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: "Ouvrir Sortie au sac" }).click();
  await goToStep(page, "Équipe");
  await expect(lines(page)).toHaveCount(3);
  await expect(totals(page)).toHaveText("Pesé : 3,1 kg · estimé : 500 g · 1 ligne sans poids, non comptée");

  await goToStep(page, "Fiche");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Télécharger la fiche" }).click()]);
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  const sheet = Buffer.concat(chunks).toString("utf8");
  expect(sheet).toContain("<h2>Sac et poids</h2>");
  expect(sheet).toContain("Pesé : 3,1 kg · estimé : 500 g");
});

test("stockage refusé : l'objet ne passe pas pour gardé", async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.includes("materiel")) throw new DOMException("plein", "QuotaExceededError");
      write.call(this, key, value);
    };
  });
  await openOuting(page);
  await add(page, "Piolet", "450");
  await section(page).getByRole("button", { name: "Garder Piolet dans mon matériel" }).click();
  await expect(section(page).getByRole("alert")).toContainText("n’a pas pu être gardé");
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`accessibilité du sac (${colorScheme === "light" ? "clair" : "sombre"})`, () => {
    test.use({ colorScheme });
    test("rempli", async ({ page }) => {
      await openOuting(page);
      await add(page, "Un objet au nom très long sans aucune coupure ".repeat(2), "250", "estimé", "4");
      await add(page, "Gants");
      await section(page).getByRole("button", { name: /^Garder Gants/ }).click();
      await settled(page);
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
      expect(await shift(page)).toEqual({ explorer: 0, extra: 0, window: 0 });
    });
  });
}
