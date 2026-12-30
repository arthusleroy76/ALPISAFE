import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./support";
import { day, outing, seed, stored } from "./carnet-support";

/** Trace fictive : un aller-retour de 8 km et 600 m de montée. */
const point = (lat: number, ele: number) => `<trkpt lat="${lat}" lon="6"><ele>${ele}</ele></trkpt>`;
const TRACK = `<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${[
  point(45, 1000), point(45.009, 1150), point(45.018, 1300), point(45.027, 1450), point(45.036, 1600),
  point(45.027, 1450), point(45.018, 1300), point(45.009, 1150), point(45, 1000),
].join("")}</trkseg></trk></gpx>`;

const made = () => ({
  ...outing({ id: "faite", title: "Pointe fictive", status: "faite", date: day(-10), done: { on: day(-10), note: "Neige dure au col." } }),
  main: { fileName: "fictive.gpx", text: TRACK, demo: false },
  checkpoints: [{ id: "c1", index: 2, name: "Col fictif", origin: "ajout" }],
});

const next = (page: Page) => page.locator("#sortie-a");
const unfold = (page: Page) => next(page).getByText("Où elle en est").click();
const form = (page: Page) => page.getByRole("group", { name: "Compte rendu de Pointe fictive" });
const report = async (page: Page) => ((await stored(page)).find((item) => item.id === "faite")?.done as { report?: Record<string, unknown> } | null)?.report;
const axe = (page: Page) => new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
const widest = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("un compte rendu se saisit, se compare à l'estimation et reste après rechargement", async ({ page }) => {
  await seed(page, [made()]);
  await page.getByRole("button", { name: "Compte rendu : Pointe fictive" }).click();
  const group = form(page);
  await expect(group.getByLabel("Départ réel")).toBeFocused();
  await expect(group.getByText("Note ton heure de départ réelle pour voir l’écart avec l’estimation.")).toBeVisible();
  await expect(group.getByText(/Estimé depuis/)).toHaveCount(0);

  await group.getByLabel("Départ réel").fill("07:00");
  await group.getByLabel("Retour", { exact: true }).fill("20:00");
  await expect(group.getByText(/après la durée estimée\./)).toBeVisible();
  await group.getByLabel("Passage : Col fictif", { exact: true }).fill("06:00");
  await expect(group.getByText("Avant ton départ : coche « Le lendemain » si c’est le cas.")).toBeVisible();
  await group.getByLabel("Passage : Col fictif", { exact: true }).fill("07:30");
  await group.getByLabel("Neige trouvée").fill("Regel en surface.");
  await expect(group.getByText("Ne nomme pas d’autres personnes.")).toBeVisible();
  await expect(group.getByRole("link", { name: "SERAC sur camptocamp" })).toHaveAttribute("href", "https://www.camptocamp.org/articles/697210/fr");
  await group.getByLabel("Décidé en route").selectOption("demi-tour");
  await expect(group.getByText(/Demi-tour noté/)).toHaveCount(2);
  await group.getByLabel("Ce que je retiens pour la prochaine fois").fill("Partir plus tôt.");
  await expect.poll(() => report(page)).toEqual({
    start: "07:00", times: { retour: { clock: "20:00" }, [Object.keys((await report(page))!.times as object).find((key) => key.endsWith(":2"))!]: { clock: "07:30", name: "Col fictif" } },
    snow: "Regel en surface.", decided: "demi-tour", remember: "Partir plus tôt.",
  });
  expect((await axe(page)).violations).toEqual([]);
  await group.getByRole("button", { name: "Terminé" }).click();
  await expect(page.getByRole("button", { name: "Modifier le compte rendu : Pointe fictive" })).toBeFocused();

  await page.reload();
  await expect(page.getByText("Neige dure au col.")).toBeVisible();
  await page.getByRole("button", { name: "Modifier le compte rendu : Pointe fictive" }).click();
  await expect(form(page).getByLabel("Départ réel")).toHaveValue("07:00");
  await expect(form(page).getByLabel("Ce que je retiens pour la prochaine fois")).toHaveValue("Partir plus tôt.");
});

test("une ancienne sortie avec une note seule s'ouvre, note intacte", async ({ page }) => {
  await seed(page, [outing({ id: "faite", title: "Pointe fictive", status: "faite", date: day(-200), done: { on: day(-200), note: "Ancienne note." } })]);
  await expect(page.getByText("Ancienne note.")).toBeVisible();
  await page.getByRole("button", { name: "Compte rendu : Pointe fictive" }).click();
  await expect(form(page).getByText("Pas de trace : rien n’est comparé.")).toBeVisible();
  await form(page).getByRole("button", { name: "Terminé" }).click();
  expect((await stored(page))[0].done).toEqual({ on: day(-200), note: "Ancienne note." });
});

test("la saisie part quand la page est cachée, et reste dans le champ quand l'écriture échoue", async ({ page }) => {
  await seed(page, [made()]);
  await page.getByRole("button", { name: "Compte rendu : Pointe fictive" }).click();
  await form(page).getByLabel("Terrain trouvé").fill("Sentier humide.");
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect.poll(async () => (await report(page))?.terrain).toBe("Sentier humide.");

  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => { throw new Error("écriture refusée pour le test"); };
  });
  await form(page).getByLabel("Météo trouvée").fill("Vent au col.");
  await form(page).getByRole("button", { name: "Terminé" }).click();
  await expect(form(page).getByRole("alert")).toHaveText("Le compte rendu n’est pas gardé. Ta saisie reste dans les champs.");
  await expect(form(page).getByLabel("Météo trouvée")).toHaveValue("Vent au col.");
});

test("en repartant de la sortie, « Relire » rappelle ce qui a été retenu, daté, une seule fois", async ({ page }) => {
  await seed(page, [made()]);
  await page.getByRole("button", { name: "Plus : Pointe fictive" }).click();
  await page.getByRole("button", { name: "Repartir de cette sortie : Pointe fictive" }).click();
  await expect(page.locator(".carnet-row")).toHaveCount(2);
  const fresh = (await stored(page)).find((item) => item.id !== "faite")!;
  await page.goto(`/fr/preparer/relire?sortie=${fresh.id}`);
  const recall = page.getByRole("region", { name: "Ce que tu avais retenu" });
  await expect(recall).toContainText("Neige dure au col.");
  await expect(recall).toContainText("Pointe fictive");
  await expect(recall).toContainText(String(new Date(`${day(-10)}T12:00:00`).getFullYear()));
  await expect(recall).toContainText("pas une donnée d’AlpiSafe ni l’état actuel du terrain");
  await expect(page.getByText("Neige dure au col.")).toHaveCount(1);
  // La fiche imprimée part chez un proche : ces souvenirs n'y sont pas.
  await page.emulateMedia({ media: "print" });
  await expect(recall).toBeHidden();
  await page.emulateMedia({ media: "screen" });
});

test("la prochaine sortie dit ce qui reste à voir, sans compte ni verdict", async ({ page }) => {
  const soon = outing({ id: "a", title: "Col fictif", date: day(3) });
  await seed(page, [soon, outing({ id: "b", title: "Plus tard", date: day(20) })]);
  const card = next(page);
  await unfold(page);
  await expect(card.getByRole("heading", { name: "Reste à voir" })).toBeVisible();
  await expect(card.getByRole("list", { name: "Reste à voir" }).getByRole("link")).toHaveText([/^Météo /, /^Conditions /, /^Organisation /, /^Repli /]);
  await expect(card.getByRole("list", { name: "Reste à voir" }).getByRole("link", { name: /^Météo / })).toHaveAttribute("href", "/fr/preparer/meteo?sortie=a");
  await expect(card).toContainText("Aucune prévision ni bulletin gardés.");
  await expect(card).not.toContainText(/prêt|\d+\/\d+|%/);
  await expect(page.locator("#sortie-b")).toContainText("Reste à voir : Météo, Conditions, Organisation, Repli.");

  const read = Date.now() - 3 * 3_600_000;
  const full = {
    ...soon,
    timing: { start: "07:00", pause: "", pace: { flatKmH: "4", ascentMH: "300", descentMH: "500" } },
    prep: {
      ...soon.prep,
      weather: { read: { askedAt: read, day: day(3), copy: null }, note: "" },
      terrain: [{ id: "t", kind: "perso", text: "Note fictive" }],
      triggers: "Vent fort",
      decision: { choice: "maintenue", at: read, change: "", step: null, seen: "ancienne" },
    },
  };
  await seed(page, [full]);
  await unfold(page);
  await expect(card.getByRole("heading", { name: "Reste à voir" })).toHaveCount(0);
  await expect(card).toContainText(/Prévision lue le .+, il y a 3 h\./);
  await expect(card).toContainText("Je la maintiens. Choisi le");
  await expect(card).toContainText("Décision prise avant ce changement.");
  await expect(card).toContainText("Ce n’est pas une validation de la sortie.");
});

test("aux trois largeurs, clair et sombre, rien ne dépasse et le contraste tient", async ({ page }, info) => {
  await seed(page, [made(), outing({ id: "a", title: "Col fictif", date: day(3) }), outing({ id: "b", title: "Plus tard", date: day(20) })]);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    for (const width of [412, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.reload();
      await unfold(page);
      await expect(next(page).getByRole("heading", { name: "Reste à voir" })).toBeVisible();
      await page.getByRole("button", { name: "Compte rendu : Pointe fictive" }).click();
      await form(page).getByLabel("Départ réel").fill("07:00");
      await expect(form(page).getByText(/Estimé depuis/).first()).toBeVisible();
      expect(await widest(page)).toBe(0);
      expect((await axe(page)).violations).toEqual([]);
      await page.screenshot({ path: info.outputPath(`carnet-${width}-${scheme}.png`), fullPage: true });
    }
  }
});
