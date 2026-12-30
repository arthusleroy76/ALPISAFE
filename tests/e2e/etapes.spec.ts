import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, explorer, goToStep, importTrack, info, openMap, settled, test, openExplorer } from "./support";

const openOuting = async (page: Page) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
};
const bar = (page: Page) => page.getByRole("navigation", { name: "Étapes de la préparation" });

test("cinq étapes dans l'ordre d'un guide, la première ouverte, avec ce qu'il reste à renseigner", async ({ page }) => {
  await openOuting(page);
  await expect(bar(page).getByRole("button")).toHaveText([/^Objectif/, /^Conditions/, /^Itinéraire/, /^Équipe/, /^Fiche/]);
  await expect(bar(page).getByRole("button", { name: /^Objectif/ })).toHaveAttribute("aria-current", "step");
  const gaps = page.getByTestId("step-gaps");
  await expect(gaps).toContainText("Activité non précisée");
  await expect(gaps).toContainText("Date de départ non précisée");
  await expect(page.getByRole("region", { name: "Ta sortie" })).toBeVisible();
  // Le reste n'est pas à l'écran : une étape à la fois.
  await expect(page.getByRole("region", { name: "Checklist" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Enregistrer sur cet appareil" })).toHaveCount(0);
  await expect(page).toHaveURL(/etape=objectif/);
});

test("suivant et précédent parcourent les étapes, et les manques se mettent à jour", async ({ page }) => {
  await openOuting(page);
  await page.getByRole("button", { name: "Suivant : Conditions" }).click();
  await expect(page.getByRole("heading", { name: "Conditions" })).toBeVisible();
  await page.getByRole("button", { name: "Suivant : Itinéraire" }).click();
  await page.getByRole("button", { name: "Suivant : Équipe" }).click();
  await expect(page.getByTestId("step-gaps")).toContainText("Aucun participant noté");
  await expect(bar(page).getByRole("button", { name: /^Équipe/ })).toContainText("à renseigner");
  await page.getByLabel("Ajouter une personne").fill("Sam Fictif");
  await page.getByLabel("Ajouter une personne").press("Enter");
  await expect(page.getByTestId("step-gaps")).not.toContainText("Aucun participant noté");
  await expect(page.getByTestId("step-gaps")).toContainText("DVA non renseigné pour 1 personne");
  await page.getByRole("button", { name: "Suivant : Fiche" }).click();
  await expect(page.getByRole("button", { name: /Suivant/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Télécharger la fiche" })).toBeVisible();
  await page.getByRole("button", { name: "Précédent : Équipe" }).click();
  await expect(page.getByRole("region", { name: "Checklist" })).toBeVisible();
});

test("l'étape reste la même quand on change d'onglet, et après un rechargement de l'adresse", async ({ page }) => {
  await openOuting(page);
  await goToStep(page, "Itinéraire");
  await openExplorer(page);
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(bar(page).getByRole("button", { name: /^Itinéraire/ })).toHaveAttribute("aria-current", "step");
  await expect(page).toHaveURL(/onglet=sortie.*etape=itineraire|etape=itineraire.*onglet=sortie/);
  const url = page.url();
  await page.goto(url);
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Sortie" }).click();
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(bar(page).getByRole("button")).toHaveCount(5);
});

test("jamais de verdict : ni « prêt », ni « sûr », ni « complet », et une étape sans manque le dit", async ({ page }) => {
  await openOuting(page);
  for (const step of ["Objectif", "Conditions", "Itinéraire", "Équipe", "Fiche"]) {
    await goToStep(page, step);
    await expect(page.locator(".outing")).not.toContainText(/\bprêt|sûre?\b|complet|\bOK\b|tout est bon|feu vert/i);
  }
  await goToStep(page, "Fiche");
  await expect(page.getByTestId("step-gaps")).toHaveCount(0);
  await goToStep(page, "Conditions");
  await expect(page.getByText("AlpiSafe ne sait pas si tu as lu la météo", { exact: false })).toBeVisible();
});

test("la météo et le bulletin se demandent dans l'étape Conditions, et rien ne part sans un geste", async ({ page, network }) => {
  await openOuting(page);
  await goToStep(page, "Conditions");
  const asked = () => network.requests.filter((r) => r.url.includes("api.open-meteo.com") || r.url.includes("/api/avalanche"));
  await expect(page.getByText("AlpiSafe ne sait pas si tu as lu la météo", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await info(page).first().click();
  await expect(page.getByText("ces coordonnées partent chez Open-Meteo", { exact: false })).toBeVisible();
  await page.waitForTimeout(800);
  expect(asked()).toEqual([]);
  // Le repère du point est sur la carte tant qu'on est dans cette étape.
  await expect(page.getByRole("img", { name: "Repère : Point météo" })).toBeVisible();
  await page.getByRole("button", { name: "Demander la prévision" }).click();
  await page.locator("summary", { hasText: "Voir le détail heure par heure" }).click();
  await expect(page.getByRole("table", { name: /Prévision heure par heure/ })).toBeVisible();
  // Le point choisi ici est aussi celui de l'onglet Météo.
  await page.getByRole("tab", { name: "Conditions" }).click();
  await expect(page.getByTestId("weather-point")).toHaveText(/^\d+\.\d{4}, \d+\.\d{4}$/);
});

test("la prévision se lit aux heures de passage : sans date elle le dit, avec date elle montre chaque point", async ({ page }) => {
  await openOuting(page);
  await goToStep(page, "Conditions");
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await page.getByRole("button", { name: "Demander la prévision" }).click();
  const passage = page.getByTestId("passage-weather");
  await expect(passage).toContainText("Pas de date de départ");
  await expect(passage).toContainText("Une seule prévision, celle du point choisi");
  await goToStep(page, "Objectif");
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("Date de départ").fill(tomorrow);
  await goToStep(page, "Itinéraire");
  await page.getByLabel("Heure de départ").fill("07:00");
  await goToStep(page, "Conditions");
  const table = passage.getByRole("table", { name: /Prévision du point choisi, à l’heure estimée/ });
  await expect(table).toBeVisible();
  await expect(table.getByRole("row", { name: /^Départ/ })).toContainText("vers");
  await expect(passage).not.toContainText(/\bprêt|sûre?\b|complet|\bOK\b|tout est bon|feu vert/i);
});

test("sur plusieurs jours, on choisit où dormir et la trace se coupe en journées, jusque dans la fiche", async ({ page }) => {
  await openOuting(page);
  await goToStep(page, "Itinéraire");
  await expect(page.getByRole("region", { name: "Étapes par jour" })).toHaveCount(0);
  await goToStep(page, "Objectif");
  await page.getByLabel("Nombre de jours").fill("2");
  await goToStep(page, "Itinéraire");
  const stages = page.getByRole("region", { name: "Étapes par jour" });
  const table = stages.getByRole("table", { name: /Une journée après l’autre/ });
  await expect(table.getByRole("row")).toHaveCount(2); // en-tête + une étape : aucune nuit choisie
  await expect(stages).toContainText("Tu as noté 2 jours et choisi 0 nuit : 1 étape sont calculées");
  await stages.getByRole("checkbox", { name: /Col fictif/ }).check();
  await expect(table.getByRole("row")).toHaveCount(3);
  await expect(table.getByRole("row").nth(1)).toContainText("De Départ à Col fictif");
  await expect(table.getByRole("row").nth(2)).toContainText("De Col fictif à Arrivée");
  await expect(stages).not.toContainText("Tu as noté");
  await expect(stages).not.toContainText(/\bprêt|sûre?\b|complet|\bOK\b|tout est bon|feu vert/i);
  await goToStep(page, "Fiche");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Télécharger la fiche" }).click()]);
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  const html = Buffer.concat(chunks).toString("utf8");
  expect(html).toContain("<h2>Étapes par jour</h2>");
  expect(html).toContain("Col fictif");
});

test("hors de l'étape Conditions, toucher la carte ne choisit aucun point météo", async ({ page }) => {
  await openOuting(page);
  await goToStep(page, "Itinéraire");
  await expect(page.getByRole("img", { name: "Repère : Point météo" })).toHaveCount(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`accessibilité des étapes (${colorScheme === "light" ? "clair" : "sombre"})`, () => {
    test.use({ colorScheme });
    test("chaque étape", async ({ page }) => {
      await openOuting(page);
      for (const step of ["Objectif", "Conditions", "Itinéraire", "Équipe", "Fiche"]) {
        await goToStep(page, step);
        await settled(page);
        const result = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(result.violations.map((v) => `${step} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
      }
    });
  });
}

test.describe("mouvement", () => {
  const animationOf = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).animationName);

  test.describe("avec les animations permises", () => {
    test.use({ reducedMotion: "no-preference" });
    test("les blocs d'une étape montent, les choix se remplissent sur la courbe Glacier, sans ressort", async ({ page }) => {
      await openOuting(page);
      expect(await animationOf(page, ".outing > section")).toBe("rise");
      await goToStep(page, "Équipe");
      await page.getByLabel("Ajouter une personne").fill("Sam Fictif");
      await page.getByLabel("Ajouter une personne").press("Enter");
      const group = page.getByRole("group", { name: "Contrôle du DVA effectué : Sam Fictif" });
      await group.getByLabel("Déclaré").check();
      await expect(group.locator("label[data-on='true']")).toHaveCount(1);
      const choice = await page.locator(".party-choices label[data-on='true']").first().evaluate((el) => { const css = getComputedStyle(el); return { animation: css.animationName, ease: css.transitionTimingFunction }; });
      expect(choice.animation).toBe("none");
      expect(choice.ease).toContain("cubic-bezier(0.19, 1, 0.22, 1)");
    });
  });

  test.describe("avec « réduire les animations »", () => {
    test.use({ reducedMotion: "reduce" });
    test("rien ne bouge : aucune animation sur les blocs ni sur les choix", async ({ page }) => {
      await openOuting(page);
      expect(await animationOf(page, ".outing > section")).toBe("none");
      await goToStep(page, "Équipe");
      await page.getByLabel("Ajouter une personne").fill("Sam Fictif");
      await page.getByLabel("Ajouter une personne").press("Enter");
      await page.getByRole("group", { name: "Contrôle du DVA effectué : Sam Fictif" }).getByLabel("Déclaré").check();
      expect(await animationOf(page, ".party-choices label[data-on='true']")).toBe("none");
    });
  });
});

test("une heure de départ par jour donne l'arrivée du jour, sans rien deviner, et se retrouve dans la fiche", async ({ page }) => {
  await openOuting(page);
  await goToStep(page, "Objectif");
  await page.getByLabel("Nombre de jours").fill("2");
  await goToStep(page, "Itinéraire");
  const stages = page.getByRole("region", { name: "Étapes par jour" });
  await stages.getByRole("checkbox", { name: /Col fictif/ }).check();
  const rows = stages.getByRole("list", { name: "Heure de départ de chaque jour" }).getByRole("listitem");
  await expect(rows.nth(0)).toContainText("départ non noté");
  await stages.getByLabel("Heure de départ du jour 1").fill("07:30");
  await expect(rows.nth(0)).toContainText(/\d{1,2} h \d{2}/);
  await expect(rows.nth(0)).not.toContainText("départ non noté");
  await expect(rows.nth(1)).toContainText("départ non noté");
  await stages.getByLabel("Heure de départ du jour 2").fill("06:00");
  await expect(rows.nth(1)).not.toContainText("départ non noté");
  await expect(stages).toContainText("ce n’est pas une heure à tenir");
  await expect(stages).not.toContainText(/\bprêt|sûre?\b|complet|\bOK\b|tout est bon|feu vert/i);

  await goToStep(page, "Fiche");
  await page.getByLabel("Nom de la sortie").fill("Deux jours à heures");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();
  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: "Ouvrir Deux jours à heures" }).click();
  await goToStep(page, "Itinéraire");
  await expect(stages.getByLabel("Heure de départ du jour 1")).toHaveValue("07:30");
  await expect(stages.getByLabel("Heure de départ du jour 2")).toHaveValue("06:00");

  await goToStep(page, "Fiche");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Télécharger la fiche" }).click()]);
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  const html = Buffer.concat(chunks).toString("utf8");
  expect(html).toContain("Départ noté");
  expect(html).toMatch(/7 h 30/);
  expect(html).toMatch(/6 h 00/);
});

const titles = (page: Page) => page.locator(".outing h2").allTextContents();

test("Itinéraire : horaire, passages, puis demi-tour avant les refuges et la variante", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Itinéraire");
  const order = (await titles(page)).filter((title) => title !== "À renseigner ici" && !title.startsWith("Synthèse de la sortie"));
  expect(order).toEqual(["Horaire estimé", "Jour et nuit", "Points de passage", "Plan B", "Refuges et abris notés", "Variante"]);
});

test("Équipe et Fiche : carte masquée, deux colonnes ; carte affichée à côté, une colonne dans le panneau de travail", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  const columns = () => page.locator(".step-columns").evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length);
  // La carte est là d'office : c'est en la masquant que le panneau prend toute la largeur.
  await page.getByRole("button", { name: "Masquer la carte" }).click();
  for (const step of ["Équipe", "Fiche"] as const) {
    await goToStep(page, step);
    await expect.poll(columns, { message: step }).toBe(2);
  }
  // Ce qui reste à vérifier se lit avant ce qui a changé.
  await expect(page.getByTestId("briefing").getByRole("heading", { level: 3 }).first()).toHaveText("À vérifier");
  await page.getByRole("button", { name: "Afficher la carte" }).click();
  await expect(page.locator(".explorer")).toHaveAttribute("data-map", "side");
  await expect.poll(columns).toBe(1);
  expect(await page.evaluate(() => document.querySelector(".panel")!.scrollWidth - document.querySelector(".panel")!.clientWidth)).toBe(0);
});
