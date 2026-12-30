import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, explorer, test } from "./support";
import { clearOutings, day, outing, seed, stored } from "./carnet-support";

const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 2, name });
const said = (page: Page) => page.getByRole("main").getByRole("status").first();
const line = (page: Page, id: string) => page.locator(`#sortie-${id}`);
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
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mes préparations");
  await expect(page.getByText("Aucune préparation sur cet appareil.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Préparer une sortie", exact: true }).and(page.locator(".button"))).toHaveAttribute("href", "/fr/preparer");
  await expect(heading(page, "Garder une copie")).toBeVisible();
  await expect(page.getByRole("button", { name: "Télécharger une copie" })).toHaveCount(0);
  await expect(page.getByText("Le fichier contient")).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("heading", { level: 2 })).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator(".site-header").getByRole("link", { name: /^Préparer/ })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("footer").getByRole("link", { name: "Mes préparations" })).toHaveAttribute("href", "/fr/sorties");
  expect((await axe(page)).violations).toEqual([]);
});

test("une seule liste, la dernière modification en tête, avec l'état de chacune", async ({ page }) => {
  const edited = (item: ReturnType<typeof outing>, editedAt: string) => ({ ...item, editedAt });
  const [next, past, far, soon, dream, done, cancelled] = ALL();
  await seed(page, [
    edited(next, "2026-12-07T10:00:00.000Z"),
    edited(past, "2026-12-06T10:00:00.000Z"),
    edited(far, "2026-12-01T10:00:00.000Z"),
    edited(soon, "2026-12-02T10:00:00.000Z"),
    { ...edited(dream, "2026-12-05T10:00:00.000Z"), recordedAt: "2026-12-05T10:00:00.000Z" },
    edited(done, "2026-12-04T10:00:00.000Z"),
    edited(cancelled, "2026-12-03T10:00:00.000Z"),
  ]);
  await expect(page.locator(".carnet-name")).toHaveText(["Col de la prochaine", "Course passée", "Un jour peut-être", "Course faite", "Course annulée", "Après la prochaine", "Plus lointaine"]);
  await expect(line(page, "prochaine")).toContainText("Prochaine sortie · Dans 3 jours");
  await expect(line(page, "prochaine")).toContainText("Brouillon · Massif fictif");
  await expect(line(page, "prochaine")).toContainText(/Modifiée le 7 décembre à \d+\sh\s00/);
  await expect(line(page, "prochaine").getByRole("link", { name: "Rouvrir : Col de la prochaine" })).toHaveAttribute("href", "/fr/preparer?sortie=prochaine");
  await expect(line(page, "reve")).toContainText("Enregistrée");
  await expect(line(page, "annulee")).toContainText("Annulée");
  await expect(line(page, "passee")).toContainText("Date passée");
  await expect(line(page, "faite")).toContainText("Faite");
  await expect(line(page, "faite")).toContainText("Neige dure au col.");
  await expect(line(page, "faite").getByRole("link", { name: "Rouvrir : Course faite" })).toHaveAttribute("href", "/fr/preparer/relire?sortie=faite");
  await line(page, "prochaine").getByText("Où elle en est").click();
  for (const [name, path] of [["Météo", "meteo"], ["Conditions", "conditions"], ["Relire", "relire"]]) {
    await expect(line(page, "prochaine").getByRole("link", { name, exact: true })).toHaveAttribute("href", `/fr/preparer/${path}?sortie=prochaine`);
  }
  expect((await axe(page)).violations).toEqual([]);
  // Rechargée en sombre : un fondu de couleurs en cours fausserait la mesure.
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.reload();
  await expect(line(page, "prochaine")).toBeVisible();
  expect((await axe(page)).violations).toEqual([]);
});

test("« Suivre les changements » arrive après la liste sans déplacer les lignes", async ({ page }) => {
  await page.addInitScript(() => {
    const height = () => document.querySelector<HTMLElement>("#sortie-a")?.offsetHeight;
    new MutationObserver((_, observer) => {
      if (!height()) return;
      observer.disconnect();
      (window as unknown as { first: number }).first = height()!;
    }).observe(document, { childList: true, subtree: true });
  });
  await seed(page, [outing({ id: "a", date: day(5) }), outing({ id: "b", date: day(9) })]);
  await expect(page.getByRole("button", { name: "Suivre les changements : a" })).toBeVisible();
  const [first, now] = await line(page, "a").evaluate((row) => [(window as unknown as { first: number }).first, (row as HTMLElement).offsetHeight]);
  expect(now).toBe(first);
});

test("pendant qu'on écrit une note, les lignes restent en place", async ({ page }) => {
  const done = (id: string, editedAt: string) => ({ ...outing({ id, status: "faite", date: day(-5), done: { on: day(-5), note: "" } }), editedAt });
  await seed(page, [done("haut", "2026-12-07T10:00:00.000Z"), done("bas", "2026-12-01T10:00:00.000Z")]);
  const names = page.locator(".carnet-name");
  await expect(names).toHaveText(["haut", "bas"]);
  await page.getByRole("button", { name: "Ajouter une note : bas" }).click();
  await page.getByLabel("Ce que tu retiens de bas").fill("Vent au col.");
  await expect.poll(async () => (await stored(page)).find((item) => item.id === "bas")?.done?.note).toBe("Vent au col.");
  await expect(names).toHaveText(["haut", "bas"]);
  await page.reload();
  await expect(names).toHaveText(["bas", "haut"]);
});

test("au retour sur la page, la liste se reclasse, même après un geste", async ({ page }) => {
  const edited = (item: ReturnType<typeof outing>, editedAt: string) => ({ ...item, editedAt });
  await seed(page, [
    edited(outing({ id: "haut", status: "faite", date: day(-5), done: { on: day(-5), note: "" } }), "2026-12-07T10:00:00.000Z"),
    edited(outing({ id: "bas" }), "2026-12-01T10:00:00.000Z"),
  ]);
  const names = page.locator(".carnet-name");
  await expect(names).toHaveText(["haut", "bas"]);
  await more(page, "haut").click();
  await page.getByRole("button", { name: "Pas faite, finalement : haut" }).click();
  await expect(page.getByRole("link", { name: "haut", exact: true })).toBeFocused();
  // Le lien client garde le carnet en mémoire : un rechargement le reclasserait de toute façon.
  await line(page, "bas").getByRole("link", { name: "Rouvrir : bas" }).click();
  await expect(page).toHaveURL(/\/fr\/preparer\?sortie=bas/);
  await page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: /^Repli/ }).click();
  await page.getByRole("textbox", { name: "Ce qui ferait changer le plan" }).fill("Orage annoncé");
  await expect.poll(async () => (await stored(page) as unknown as { editedAt: string }[]).every(({ editedAt }) => editedAt >= "2026-12-07")).toBe(true);
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\/fr\/sorties$/);
  await expect(names).toHaveText(["bas", "haut"]);
});

test("aujourd'hui, demain et une sortie de plusieurs jours en cours", async ({ page }) => {
  for (const [date, days, words] of [[day(0), "", "Aujourd’hui"], [day(1), "", "Demain"], [day(-1), "3", "En cours"]] as const) {
    await seed(page, [outing({ id: "a", date, days })]);
    await expect(line(page, "a").locator(".carnet-soon")).toHaveText(`Prochaine sortie · ${words}`);
  }
});

test("une sortie suivie dit ce qui a changé, à côté de la prochaine", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("alpisafe.suivi.v1", JSON.stringify({
    a: { title: "a", followedAt: 1, checkedAt: Date.now(), observation: { bulletins: {}, forecast: null }, lastAlertDay: "2027-01-01", alert: { day: "2027-01-01", at: 1, changes: [{ kind: "bulletin", source: "Source fictive", publishedAt: null }] } },
  })));
  await seed(page, [outing({ id: "a", date: day(2) })]);
  await expect(line(page, "a").getByTestId("follow-alert")).toContainText("Source fictive");
});

test("une date passée se dit faite ; la note reste après rechargement", async ({ page }) => {
  await seed(page, ALL());
  await page.getByRole("button", { name: "Faite : Course passée" }).click();
  await expect(said(page)).toHaveText("Course passée : notée comme faite.");
  await expect(line(page, "passee")).toContainText("Faite");
  await expect(line(page, "passee")).not.toContainText("Date passée");
  await expect(page.getByRole("link", { name: "Course passée", exact: true })).toBeFocused();
  expect((await stored(page)).find((item) => item.id === "passee")).toMatchObject({ status: "faite", done: { on: day(-4), note: "" } });

  await page.getByRole("button", { name: "Ajouter une note : Course passée" }).click();
  await page.getByLabel("Ce que tu retiens de Course passée").fill("Partir plus tôt.\nVent au col.");
  await expect.poll(async () => (await stored(page)).find((item) => item.id === "passee")?.done?.note).toBe("Partir plus tôt.\nVent au col.");
  await page.getByRole("button", { name: "Terminé" }).click();
  await expect(page.getByRole("button", { name: "Modifier la note : Course passée" })).toBeFocused();
  await page.reload();
  await expect(page.getByText("Partir plus tôt.")).toBeVisible();

  await more(page, "Course passée").click();
  await page.getByRole("button", { name: "Pas faite, finalement : Course passée" }).click();
  await expect(line(page, "passee")).toContainText("Date passée");
  await page.getByRole("button", { name: "Faite : Course passée" }).click();
  await expect(page.getByText("Partir plus tôt.")).toBeVisible();
});

test("sans date ou avant sa date, le jour de la course est demandé, au plus tard aujourd'hui", async ({ page }) => {
  await seed(page, [outing({ id: "reve", title: "Sans date" }), outing({ id: "demain", title: "Plus tard", date: day(1) })]);
  for (const title of ["Sans date", "Plus tard"]) {
    await more(page, title).click();
    await page.getByRole("button", { name: `Je l’ai faite : ${title}` }).click();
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
  await expect(line(page, "a")).toContainText("Reportée");
  await expect(page.getByRole("link", { name: "Première", exact: true })).toBeFocused();
  await page.getByRole("button", { name: "Annulée : Seconde" }).click();
  await expect(said(page)).toHaveText("Seconde : annulée.");
  await expect(page.getByRole("link", { name: "Seconde", exact: true })).toBeFocused();
  await expect(line(page, "b")).toContainText("Annulée");
  expect((await stored(page)).map((item) => [item.status, item.details.date])).toEqual([["reportee", ""], ["annulee", day(-3)]]);
});

test("repartir d'une sortie en crée une sans date, et laisse l'ancienne", async ({ page }) => {
  await seed(page, ALL());
  await more(page, "Course faite").click();
  await page.getByRole("button", { name: "Repartir de cette sortie : Course faite" }).click();
  await expect(said(page)).toHaveText("Nouvelle préparation de Course faite, sans date.");
  await expect(page.locator(".carnet-row a:focus")).toHaveText("Course faite");
  await expect(page.locator(".carnet-row").first()).toContainText("Brouillon");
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
  await expect(page.getByText(/Safari peut les effacer après sept jours d’utilisation sans que tu te serves/)).toBeVisible();
  await expect(page.getByText("Le fichier contient tes traces et les prénoms notés.")).toBeVisible();
  const app = page.getByText("L’application ajoutée à l’écran d’accueil n’est pas concernée");
  await expect(app).toBeHidden();
  await page.getByRole("button", { name: "Application sur l’écran d’accueil : plus d’infos" }).click();
  await expect(app).toBeVisible();
  await page.keyboard.press("Escape");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Télécharger une copie" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(`alpisafe-sorties-${day(0)}.json`);
  const text = readFileSync(await file.path(), "utf8");
  const give = (content: string) => page.getByLabel("Reprendre une copie").setInputFiles({ name: "copie.json", mimeType: "application/json", buffer: Buffer.from(content) });

  await clearOutings(page);
  await page.reload();
  await give(text);
  await expect(page.getByText("7 ajoutées.")).toBeVisible();
  await expect(line(page, "faite")).toContainText("Neige dure au col.");

  const changed = JSON.parse(text);
  changed.outings.find((item: { id: string }) => item.id === "reve").title = "Renommée dans le fichier";
  changed.outings.push({ id: "abimee" });
  // Enregistrée depuis la copie, sans autre changement : ce n'est pas une autre version.
  await seed(page, (await stored(page)).map((item) => (item.id === "avril" ? { ...item, recordedAt: "2026-12-05T10:00:00.000Z" } : item)));
  await give(JSON.stringify(changed));
  await expect(page.getByText("6 déjà là, 1 illisible.")).toBeVisible();
  expect((await stored(page)).find((item) => item.id === "reve")?.title).toBe("Un jour peut-être");
  await page.getByRole("button", { name: "Laisser : Renommée dans le fichier" }).click();
  await expect(page.getByText("Gardées ici dans une autre version")).toHaveCount(0);
  await give(JSON.stringify(changed));
  await page.getByRole("button", { name: "Prendre la version du fichier : Renommée dans le fichier" }).click();
  await expect(page.getByRole("link", { name: "Renommée dans le fichier", exact: true })).toBeVisible();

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
  await expect(page.getByText("Aucune préparation sur cet appareil.")).toHaveCount(0);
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
  await page.getByRole("button", { name: `Je l’ai faite : ${title}` }).click();
  await page.getByLabel("Jour de la sortie").fill(day(-1));
  await page.getByRole("button", { name: "Noter comme faite" }).click();
  await page.getByRole("button", { name: `Ajouter une note : ${title}` }).click();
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
  await page.getByRole("link", { name: "Mes préparations" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mes préparations");
});

test("la préparation d'une sortie faite le dit, et « Relire » mène au carnet", async ({ page }) => {
  await seed(page, [outing({ id: "a", status: "faite", date: day(-5), done: { on: day(-5), note: "" } })]);
  await page.goto("/fr/preparer/relire?sortie=a");
  await expect(page.getByRole("main")).toContainText("Sortie faite.");
  await expect(page.getByRole("main")).not.toContainText("Date passée : le");
  await page.getByRole("link", { name: "Voir mes préparations" }).click();
  await expect(page).toHaveURL(/\/fr\/sorties$/);
});

test("supprimer la prochaine sortie ne laisse aucune confirmation ouverte sur la suivante", async ({ page }) => {
  await seed(page, [outing({ id: "a", title: "Première", date: day(1) }), outing({ id: "b", title: "Suivante", date: day(5) })]);
  await more(page, "Première").click();
  await page.getByRole("button", { name: "Supprimer : Première" }).click();
  await page.getByRole("button", { name: "Confirmer la suppression : Première" }).click();
  await expect(line(page, "b")).toContainText("Prochaine sortie");
  await expect(page.getByRole("button", { name: /^Confirmer la suppression/ })).toHaveCount(0);
  await expect(more(page, "Suivante")).toHaveAttribute("aria-expanded", "false");
});

test("une période n'a pas de compte à rebours", async ({ page }) => {
  await seed(page, [outing({ id: "a", period: { from: day(-10), to: day(40) } })]);
  const next = line(page, "a");
  await expect(next).toContainText(/Entre le .+ et le .+/);
  await expect(next.getByText("En cours")).toHaveCount(0);
});

test("une note qui ne s'écrit pas reste dans le champ, et le dit", async ({ page }) => {
  await seed(page, [outing({ id: "a", status: "faite", date: day(-3), done: { on: day(-3), note: "" } })]);
  await page.getByRole("button", { name: "Ajouter une note : a" }).click();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    (window as unknown as { heal: () => void }).heal = () => { IDBObjectStore.prototype.put = put; };
    IDBObjectStore.prototype.put = () => { throw new DOMException("plein", "QuotaExceededError"); };
  });
  const field = page.getByLabel("Ce que tu retiens de a");
  await field.fill("Texte à ne pas perdre");
  await page.getByRole("button", { name: "Terminé" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "La note n’est pas gardée." })).toBeVisible();
  await expect(field).toHaveValue("Texte à ne pas perdre");
  // La place ne revient qu'au second appui : une écriture du premier encore en route ne doit pas fermer le champ avant.
  await page.evaluate(() => addEventListener("pointerdown", (window as unknown as { heal: () => void }).heal, { once: true, capture: true }));
  await page.getByRole("button", { name: "Terminé" }).click();
  await expect(field).toHaveCount(0);
  expect((await stored(page))[0].done?.note).toBe("Texte à ne pas perdre");
});

test("la note s'écrit quand la page est cachée, sans attendre", async ({ page }) => {
  await page.clock.install();
  await seed(page, [outing({ id: "a", status: "faite", date: day(-3), done: { on: day(-3), note: "" } })]);
  await page.getByRole("button", { name: "Ajouter une note : a" }).click();
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.getByLabel("Ce que tu retiens de a").fill("Avant de fermer");
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(async () => (await stored(page))[0].done?.note).toBe("Avant de fermer");
});

test("un geste qui échoue laisse le clavier où il est", async ({ page }) => {
  await seed(page, [outing({ id: "a", title: "Passée", date: day(-2) })]);
  await page.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException("plein", "QuotaExceededError"); }; });
  const button = page.getByRole("button", { name: "Faite : Passée" });
  await button.click();
  await expect(page.getByRole("alert").filter({ hasText: "Rien n’a changé." })).toBeVisible();
  await expect(button).toBeFocused();
});

test("une sortie supprimée ailleurs quitte la liste", async ({ page }) => {
  await seed(page, [outing({ id: "a", title: "Partie ailleurs", date: day(-2) })]);
  await expect(page.getByRole("link", { name: "Partie ailleurs", exact: true })).toBeVisible();
  await clearOutings(page);
  await page.getByRole("button", { name: "Faite : Partie ailleurs" }).click();
  await expect(said(page)).toHaveText("Cette sortie a été supprimée ailleurs.");
  await expect(page.getByRole("link", { name: "Partie ailleurs", exact: true })).toHaveCount(0);
});

test("un conflit de copie donne les deux dates, et le clavier passe au suivant", async ({ page }) => {
  await seed(page, [outing({ id: "a", title: "Nom d'ici" }), outing({ id: "b", title: "Seconde" })]);
  const later = (id: string, title: string) => ({ ...outing({ id, title }), savedAt: "2027-01-15T09:30:00.000Z" });
  const file = { app: "alpisafe", format: 1, madeAt: "2027-01-16T00:00:00.000Z", outings: [later("a", "Nom du fichier"), { ...later("b", "Seconde"), details: { area: "Autre", date: "", days: "", participants: [], checks: {} } }] };
  await page.getByLabel("Reprendre une copie").setInputFiles({ name: "copie.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(file)) });
  const conflicts = page.locator(".carnet-conflicts li");
  // Les deux versions l'une sous l'autre, à l'heure écrite comme partout sur le site.
  // `all()` n'attend pas : la liste doit être là avant d'en prendre les lignes.
  await expect(conflicts).toHaveCount(2);
  const [inFile, here] = await conflicts.first().locator("p").all();
  await expect(inFile).toHaveText(/^Dans le fichier : enregistrée le 15\/01\/2027 à \d\d h 30\.$/);
  await expect(here).toContainText(/^Ici : enregistrée le 01\/12\/2026 à \d\d h 00/);
  await expect(conflicts.first()).toContainText("sous le nom « Nom d'ici »");
  await expect(conflicts.nth(1)).not.toContainText("sous le nom");
  await page.getByRole("button", { name: "Laisser : Nom du fichier" }).click();
  await expect(page.getByRole("button", { name: "Prendre la version du fichier : Seconde" })).toBeFocused();
  await page.getByRole("button", { name: "Prendre la version du fichier : Seconde" }).click();
  await expect(page.getByRole("heading", { name: "Garder une copie" })).toBeFocused();
});

test("au clavier, « Plus » et son panneau viennent avant la note", async ({ page }) => {
  await seed(page, [outing({ id: "a", status: "faite", date: day(-3), done: { on: day(-3), note: "Une note." } })]);
  await page.getByRole("link", { name: "a", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Rouvrir : a" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(more(page, "a")).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Pas faite, finalement : a" })).toBeFocused();
  const panel = (await page.getByRole("button", { name: "Pas faite, finalement : a" }).boundingBox())!;
  const note = (await page.getByText("Une note.").boundingBox())!;
  expect(panel.y).toBeLessThan(note.y);
});

test("la carte ne propose pas de reporter une sortie faite, et la page hors ligne dit l'état", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/montee-fictive.gpx");
  await expect.poll(async () => (await stored(page)).length).toBe(1);
  const [{ title }] = await stored(page);
  await page.goto("/fr/sorties");
  await more(page, title).click();
  await page.getByRole("button", { name: `Je l’ai faite : ${title}` }).click();
  await page.getByLabel("Jour de la sortie").fill(day(-1));
  await page.getByRole("button", { name: "Noter comme faite" }).click();
  await expect(page.locator(".carnet-state")).toHaveText("Faite");

  await page.goto("/fr/hors-ligne");
  await expect(page.getByRole("list", { name: "Sorties gardées sur cet appareil" }).locator(".pill")).toHaveText("Faite");

  await page.goto("/fr/carte/outils?onglet=sortie");
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("button", { name: `Ouvrir ${title}` }).click();
  await expect(page.locator(".outing-header .pill")).toHaveText("Faite");
  await expect(page.getByRole("button", { name: "Reporter ou annuler" })).toHaveCount(0);
});

test("supprimer dit ce qui part, et le clavier attend sur « Annuler »", async ({ page }) => {
  await seed(page, [outing({ id: "a", title: "Gardée" })]);
  await more(page, "Gardée").click();
  await page.getByRole("button", { name: "Supprimer : Gardée" }).click();
  const keep = page.getByRole("button", { name: "Annuler" });
  await expect(keep).toBeFocused();
  await expect(keep).toHaveAccessibleDescription("La trace et les notes partent avec la sortie. C’est définitif.");
  const warning = (await page.getByText("C’est définitif.").boundingBox())!;
  expect(warning.y).toBeLessThan((await page.getByRole("button", { name: "Confirmer la suppression : Gardée" }).boundingBox())!.y);
  // Entrée deux fois de suite ne supprime rien.
  await page.keyboard.press("Enter");
  await expect(more(page, "Gardée")).toBeFocused();
  expect(await stored(page)).toHaveLength(1);
});

test("la question du jour remplace les gestes rares, qui reviennent si on renonce", async ({ page }) => {
  await seed(page, [outing({ id: "a", title: "Sans date" })]);
  await more(page, "Sans date").click();
  const did = page.getByRole("button", { name: "Je l’ai faite : Sans date" });
  await did.click();
  await expect(page.getByLabel("Jour de la sortie")).toBeFocused();
  await expect(did).toBeHidden();
  await expect(page.getByRole("button", { name: "Supprimer : Sans date" })).toBeHidden();
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(did).toBeVisible();
  await expect(more(page, "Sans date")).toBeFocused();
});

test("au clavier, une date passée se lit dans l'ordre : nom, « Plus », puis les réponses", async ({ page }) => {
  await seed(page, [outing({ id: "a", title: "Passée", date: day(-2) })]);
  await page.getByRole("link", { name: "Passée", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Rouvrir : Passée" })).toBeFocused();
  for (const name of ["Plus : Passée", "Faite : Passée", "Reportée : Passée", "Annulée : Passée"]) {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name })).toBeFocused();
  }
});

test("la réponse à une copie reprise arrive à l'écran", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 800 });
  await seed(page, ALL());
  const give = async (content: string) => {
    await page.getByText("Reprendre une copie").evaluate((node) => node.scrollIntoView({ block: "end" }));
    await page.getByLabel("Reprendre une copie").setInputFiles({ name: "copie.json", mimeType: "application/json", buffer: Buffer.from(content) });
  };
  await give("{ abîmé");
  await expect(page.getByRole("alert").filter({ hasText: "Ce fichier est abîmé." })).toBeInViewport({ ratio: 1 });
  await give(JSON.stringify({ app: "alpisafe", format: 1, madeAt: "2027-01-16T00:00:00.000Z", outings: [{ ...outing({ id: "reve", title: "Autre nom" }), savedAt: "2027-01-15T09:30:00.000Z" }] }));
  await expect(page.getByRole("button", { name: "Prendre la version du fichier : Autre nom" })).toBeInViewport({ ratio: 1 });
});

test("sans sortie à reprendre, « Préparer » ne titre pas une liste vide", async ({ page }) => {
  await seed(page, [outing({ id: "a", status: "faite", date: day(-5), done: { on: day(-5), note: "" } }), outing({ id: "b", status: "annulee" })]);
  await page.goto("/fr/preparer");
  await expect(page.getByRole("link", { name: "Mes préparations" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Reprendre" })).toHaveCount(0);
});
