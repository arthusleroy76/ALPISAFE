import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, explorer, test } from "./support";
import { clearOutings, day, outing, seed, stored } from "./carnet-support";

const part = (page: Page, name: string | RegExp) => page.getByRole("region", { name });
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 2, name });
const said = (page: Page) => page.getByRole("main").getByRole("status").first();
const rowNames = (page: Page, name: string | RegExp) => part(page, name).locator(".carnet-name").allInnerTexts();
const more = (page: Page, title: string) => page.getByRole("button", { name: `Plus : ${title}` });
const axe = (page: Page) => new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();

const ALL = () => [
  outing({ id: "prochaine", title: "Col de la prochaine", date: day(3) }),
  outing({ id: "passee", title: "Course passée", date: day(-4) }),
  outing({ id: "juin", title: "Plus lointaine", date: day(40) }),
  outing({ id: "avril", title: "Après la prochaine", date: day(10) }),
  outing({ id: "reve", title: "Un jour peut-être" }),
  outing({ id: "faite", title: "Course faite", status: "faite", date: day(-30), done: { on: day(-30), note: "Neige dure au col." } }),
  outing({ id: "annulee", title: "Course annulée", status: "annulee", date: day(12) }),
];

test("carnet vide : une phrase, un bouton, aucune partie, hors des moteurs de recherche", async ({ page }) => {
  await page.goto("/fr/sorties");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mes sorties");
  await expect(page.getByText("Une sortie sans date ira dans « Un jour ».")).toBeVisible();
  await expect(page.getByRole("link", { name: "Préparer une sortie", exact: true }).and(page.locator(".button"))).toHaveAttribute("href", "/fr/preparer");
  await expect(heading(page, "Garder une copie")).toBeVisible();
  await expect(page.getByRole("button", { name: "Télécharger une copie" })).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator(".site-header").getByRole("link", { name: /^Préparer/ })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("footer").getByRole("link", { name: "Mes sorties" })).toHaveAttribute("href", "/fr/sorties");
  expect((await axe(page)).violations).toEqual([]);
});

test("la prochaine sortie vient d'abord, puis chaque sortie dans sa partie", async ({ page }) => {
  await seed(page, ALL());
  const next = part(page, "Prochaine sortie");
  await expect(next.getByRole("heading", { level: 3 })).toHaveText("Col de la prochaine");
  await expect(next).toContainText("Dans 3 jours");
  await expect(next.getByRole("link", { name: "Continuer la préparation" })).toHaveAttribute("href", "/fr/preparer?sortie=prochaine");
  for (const [name, path] of [["Météo", "meteo"], ["Conditions", "conditions"], ["Relire", "relire"]]) {
    await expect(next.getByRole("link", { name, exact: true })).toHaveAttribute("href", `/fr/preparer/${path}?sortie=prochaine`);
  }
  expect(await page.getByRole("main").getByRole("heading", { level: 2 }).allInnerTexts()).toEqual(["Prochaine sortie", "Date passée", "À venir", "Un jour", "Faites (1)", "Garder une copie"]);
  expect(await rowNames(page, "Date passée")).toEqual(["Course passée"]);
  expect(await rowNames(page, "À venir")).toEqual(["Après la prochaine", "Plus lointaine"]);
  expect(await rowNames(page, "Un jour")).toEqual(["Un jour peut-être"]);
  await expect(part(page, "Faites (1)")).toContainText("Neige dure au col.");
  await expect(part(page, "Faites (1)").getByRole("link", { name: "Course faite" })).toHaveAttribute("href", "/fr/preparer/relire?sortie=faite");
  await expect(page.getByText("Course annulée")).toBeHidden();
  await page.getByText("Annulées (1)").click();
  await expect(page.getByRole("link", { name: "Course annulée" })).toBeVisible();
  expect((await axe(page)).violations).toEqual([]);
  // Rechargée en sombre : un fondu de couleurs en cours fausserait la mesure.
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.reload();
  await expect(next).toBeVisible();
  expect((await axe(page)).violations).toEqual([]);
});

test("aujourd'hui, demain et une sortie de plusieurs jours en cours", async ({ page }) => {
  for (const [date, days, words] of [[day(0), "", "Aujourd’hui"], [day(1), "", "Demain"], [day(-1), "3", "En cours"]] as const) {
    await seed(page, [outing({ id: "a", date, days })]);
    await expect(part(page, "Prochaine sortie").locator(".carnet-date strong")).toHaveText(words);
  }
});

test("une sortie suivie dit ce qui a changé, à côté de la prochaine", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("alpisafe.suivi.v1", JSON.stringify({
    a: { title: "a", followedAt: 1, checkedAt: Date.now(), observation: { bulletins: {}, forecast: null }, lastAlertDay: "2027-01-01", alert: { day: "2027-01-01", at: 1, changes: [{ kind: "bulletin", source: "Source fictive", publishedAt: null }] } },
  })));
  await seed(page, [outing({ id: "a", date: day(2) })]);
  await expect(part(page, "Prochaine sortie").getByTestId("follow-alert")).toContainText("Source fictive");
});

test("une date passée se dit faite ; la note reste après rechargement", async ({ page }) => {
  await seed(page, ALL());
  await page.getByRole("button", { name: "Faite : Course passée" }).click();
  await expect(said(page)).toHaveText("Course passée : notée comme faite.");
  await expect(heading(page, "Faites (2)")).toBeVisible();
  await expect(heading(page, "Date passée")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Course passée" })).toBeFocused();
  expect((await stored(page)).find((item) => item.id === "passee")).toMatchObject({ status: "faite", done: { on: day(-4), note: "" } });

  await page.getByRole("button", { name: "Noter : Course passée" }).click();
  await page.getByLabel("Ce que tu retiens de Course passée").fill("Partir plus tôt.\nVent au col.");
  await expect.poll(async () => (await stored(page)).find((item) => item.id === "passee")?.done?.note).toBe("Partir plus tôt.\nVent au col.");
  await page.getByRole("button", { name: "Terminé" }).click();
  await expect(page.getByRole("button", { name: "Modifier la note : Course passée" })).toBeFocused();
  await page.reload();
  await expect(page.getByText("Partir plus tôt.")).toBeVisible();

  await more(page, "Course passée").click();
  await page.getByRole("button", { name: "Pas faite, finalement" }).click();
  await expect(heading(page, "Date passée")).toBeVisible();
  await page.getByRole("button", { name: "Faite : Course passée" }).click();
  await expect(page.getByText("Partir plus tôt.")).toBeVisible();
});

test("sans date ou avant sa date, le jour de la course est demandé, au plus tard aujourd'hui", async ({ page }) => {
  await seed(page, [outing({ id: "reve", title: "Sans date" }), outing({ id: "demain", title: "Plus tard", date: day(1) })]);
  for (const title of ["Sans date", "Plus tard"]) {
    await more(page, title).click();
    await page.getByRole("button", { name: "Je l’ai faite" }).filter({ visible: true }).click();
    const field = page.getByLabel("Jour de la sortie");
    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute("max", day(0));
    await field.fill(day(1));
    await expect(page.getByRole("button", { name: "Noter comme faite" })).toBeDisabled();
    await field.fill(day(-2));
    await page.getByRole("button", { name: "Noter comme faite" }).click();
    await expect(said(page)).toHaveText(`${title} : notée comme faite.`);
  }
  expect((await stored(page)).map((item) => item.done?.on)).toEqual([day(-2), day(-2)]);
});

test("une date passée se reporte ou s'annule", async ({ page }) => {
  await seed(page, [outing({ id: "a", title: "Première", date: day(-2) }), outing({ id: "b", title: "Seconde", date: day(-3) })]);
  await page.getByRole("button", { name: "Reportée : Première" }).click();
  await expect(part(page, "Un jour")).toContainText("Reportée");
  await expect(page.getByRole("link", { name: "Première" })).toBeFocused();
  await page.getByRole("button", { name: "Annulée : Seconde" }).click();
  await expect(said(page)).toHaveText("Seconde : annulée.");
  await expect(said(page)).toBeFocused();
  await expect(page.getByText("Annulées (1)")).toBeVisible();
  expect((await stored(page)).map((item) => [item.status, item.details.date])).toEqual([["reportee", ""], ["annulee", day(-3)]]);
});

test("repartir d'une sortie en crée une sans date, et laisse l'ancienne", async ({ page }) => {
  await seed(page, ALL());
  await more(page, "Course faite").click();
  await page.getByRole("button", { name: "Repartir de cette sortie" }).filter({ visible: true }).click();
  await expect(said(page)).toHaveText("Nouvelle préparation de Course faite, sans date, dans « Un jour ».");
  await expect(part(page, "Un jour").getByRole("link", { name: "Course faite" })).toBeFocused();
  const both = (await stored(page)).filter((item) => item.title === "Course faite");
  expect(both.map((item) => [item.status, item.details.date, item.done?.note ?? null]).sort()).toEqual(
    [["faite", day(-30), "Neige dure au col."], ["preparation", "", null]].sort(),
  );
});

test("la suppression se confirme, puis s'annonce", async ({ page }) => {
  await seed(page, [outing({ id: "a", title: "À retirer" })]);
  await more(page, "À retirer").click();
  await page.getByRole("button", { name: "Supprimer : À retirer" }).click();
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(more(page, "À retirer")).toBeFocused();
  await page.getByRole("button", { name: "Supprimer : À retirer" }).click();
  await page.getByRole("button", { name: "Confirmer la suppression : À retirer" }).click();
  await expect(said(page)).toHaveText("À retirer : supprimée.");
  await expect(said(page)).toBeFocused();
  expect(await stored(page)).toEqual([]);
});

test("une copie se télécharge puis se reprend, sans rien remplacer sans le demander", async ({ page }) => {
  await seed(page, ALL());
  await expect(page.getByText(/Safari peut les effacer après sept jours/)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Télécharger une copie" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(`alpisafe-sorties-${day(0)}.json`);
  const text = readFileSync(await file.path(), "utf8");
  const give = (content: string) => page.getByLabel("Reprendre une copie").setInputFiles({ name: "copie.json", mimeType: "application/json", buffer: Buffer.from(content) });

  await clearOutings(page);
  await page.reload();
  await give(text);
  await expect(page.getByText("7 ajoutées, 0 déjà là, 0 illisible.")).toBeVisible();
  await expect(part(page, "Faites (1)")).toContainText("Neige dure au col.");

  const changed = JSON.parse(text);
  changed.outings.find((item: { id: string }) => item.id === "reve").title = "Renommée dans le fichier";
  changed.outings.push({ id: "abimee" });
  await give(JSON.stringify(changed));
  await expect(page.getByText("0 ajoutée, 6 déjà là, 1 illisible.")).toBeVisible();
  expect((await stored(page)).find((item) => item.id === "reve")?.title).toBe("Un jour peut-être");
  await page.getByRole("button", { name: "Laisser : Renommée dans le fichier" }).click();
  await expect(page.getByText("Gardées ici dans une autre version")).toHaveCount(0);
  await give(JSON.stringify(changed));
  await page.getByRole("button", { name: "Prendre la version du fichier : Renommée dans le fichier" }).click();
  await expect(part(page, "Un jour").getByRole("link", { name: "Renommée dans le fichier" })).toBeVisible();

  for (const [content, message] of [["{ abîmé", "Ce fichier est abîmé."], ['{"autre":1}', "n’est pas une copie de sorties AlpiSafe."]]) {
    await give(content);
    await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
  }
  expect(await stored(page)).toHaveLength(7);
});

test("un stockage illisible le dit, sans page vide trompeuse", async ({ page }) => {
  await page.addInitScript(() => {
    indexedDB.open = () => { throw new Error("refusé"); };
  });
  await page.goto("/fr/sorties");
  await expect(page.getByRole("alert").filter({ hasText: "ne peuvent pas être lues" })).toBeVisible();
  await expect(page.getByText("Aucune sortie sur cet appareil.")).toHaveCount(0);
});

test("un enregistrement depuis la carte garde le jour fait et la note", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/montee-fictive.gpx");
  await expect(page).toHaveURL(/\?sortie=/);
  await expect.poll(async () => (await stored(page)).length).toBe(1);
  const [{ title }] = await stored(page);
  await page.goto("/fr/sorties");
  await more(page, title).click();
  await page.getByRole("button", { name: "Je l’ai faite" }).click();
  await page.getByLabel("Jour de la sortie").fill(day(-1));
  await page.getByRole("button", { name: "Noter comme faite" }).click();
  await page.getByRole("button", { name: `Noter : ${title}` }).click();
  await page.getByLabel(`Ce que tu retiens de ${title}`).fill("Gardée par la carte");
  await expect.poll(async () => (await stored(page))[0].done?.note).toBe("Gardée par la carte");

  await page.goto("/fr/carte/outils?onglet=sortie");
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("button", { name: `Ouvrir ${title}` }).click();
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(page.locator(".outing-header .pill")).toHaveText("Faite");
  await page.getByLabel("Secteur", { exact: true }).fill("Secteur ajouté sur la carte");
  await page.getByRole("button", { name: "Enregistrer la préparation" }).click();
  await expect(page.locator(".outing-header-state")).toHaveText(/^Enregistrée sur cet appareil/);
  expect((await stored(page))[0]).toMatchObject({ status: "faite", done: { on: day(-1), note: "Gardée par la carte" }, details: { area: "Secteur ajouté sur la carte" } });
});

test("« Préparer » reprend les trois dernières sorties ni faites ni annulées", async ({ page }) => {
  await seed(page, [...ALL(), outing({ id: "extra", title: "Encore une" })]);
  await page.goto("/fr/preparer");
  await expect(page.getByRole("link", { name: /^Reprendre :/ })).toHaveCount(3);
  await expect(page.getByRole("link", { name: /Course faite|Course annulée/ })).toHaveCount(0);
  await page.getByRole("link", { name: "Toutes mes sorties" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mes sorties");
});

test("la préparation d'une sortie faite le dit, et « Relire » mène au carnet", async ({ page }) => {
  await seed(page, [outing({ id: "a", status: "faite", date: day(-5), done: { on: day(-5), note: "" } })]);
  await page.goto("/fr/preparer/relire?sortie=a");
  await expect(page.getByRole("main")).toContainText("Sortie faite.");
  await expect(page.getByRole("main")).not.toContainText("Date passée : le");
  await page.getByRole("link", { name: "Voir mes sorties" }).click();
  await expect(page).toHaveURL(/\/fr\/sorties$/);
});
