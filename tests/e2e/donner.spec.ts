import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, test } from "./support";
import { clearOutings, day, outing, seed, stored } from "./carnet-support";

const more = (page: Page, title: string) => page.getByRole("button", { name: `Plus : ${title}` });
const downloaded = async (page: Page, click: () => Promise<void>) => {
  const [download] = await Promise.all([page.waitForEvent("download"), click()]);
  return { name: download.suggestedFilename(), path: await download.path() };
};
const unfolded = (path: string) => readFileSync(path, "utf8").replace(/\r\n /g, "");

test("donner une préparation puis la reprendre : ni prénom ni note, rangée dans « Un jour »", async ({ page }) => {
  const full = outing({ id: "a", title: "Sortie fictive", date: day(5) });
  await seed(page, [{ ...full, details: { ...full.details, participants: ["Prénom fictif"] }, prep: { ...full.prep, access: "Car jusqu’au pont" } }]);
  await more(page, "Sortie fictive").click();
  const file = await downloaded(page, () => page.getByRole("button", { name: "Donner la préparation : Sortie fictive" }).click());
  expect(file.name).toBe("alpisafe-preparation-sortie-fictive.json");
  expect(readFileSync(file.path, "utf8")).not.toContain("Prénom fictif");
  await clearOutings(page);
  await page.reload();
  await page.getByLabel("Reprendre une copie").setInputFiles({ name: file.name, mimeType: "application/json", buffer: readFileSync(file.path) });
  await expect(page.getByRole("region", { name: "Un jour" })).toContainText("Sortie fictive");
  await expect(page.getByRole("main").getByText("AlpiSafe ne l’a pas vérifiée")).toBeVisible();
  const [kept] = await stored(page);
  expect(kept).toMatchObject({ details: { date: "", participants: [] }, prep: { access: "Car jusqu’au pont" } });
  expect(kept.id).not.toBe("a");
});

test("la sortie dans l'agenda, avec un rappel réglable et ses limites dites", async ({ page }) => {
  await seed(page, [{ ...outing({ id: "a", title: "Sortie fictive", date: day(5) }), timing: { start: "07:00", pause: "0", pace: { flatKmH: "4", ascentMH: "300", descentMH: "500" } } }]);
  await more(page, "Sortie fictive").click();
  await page.getByText("Ajouter à mon agenda").click();
  await expect(page.getByText("C’est un rappel, pas une alerte : il ne sait pas si la météo ou le bulletin ont changé.")).toBeVisible();
  // Les deux rappels sont facultatifs : aucun n'est coché d'avance.
  await page.getByLabel("Me le rappeler la veille").check();
  await page.getByLabel("Me le rappeler le matin du départ").check();
  await expect(page.getByLabel("Heure du rappel du matin")).toHaveValue("06:00");
  await page.getByLabel("Heure du rappel de la veille").fill("19:00");
  const file = await downloaded(page, () => page.getByRole("button", { name: "Créer le fichier d’agenda" }).click());
  expect(file.name).toBe("alpisafe-sortie-fictive.ics");
  const text = unfolded(file.path);
  expect(text).toContain(`DTSTART:${day(5).replaceAll("-", "")}T070000`);
  expect(text).toContain("T190000");
  expect(text).toContain(`DTSTART:${day(5).replaceAll("-", "")}T060000`);
  expect(text.match(/TRIGGER:PT0S/g)).toHaveLength(2);
  expect(text).toContain("/fr/preparer/meteo?sortie=a");
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations).toEqual([]);
  await page.getByLabel("Me le rappeler la veille").uncheck();
  await page.getByLabel("Me le rappeler le matin du départ").uncheck();
  expect(unfolded((await downloaded(page, () => page.getByRole("button", { name: "Créer le fichier d’agenda" }).click())).path)).not.toContain("VALARM");
});

test("« Relire » donne la préparation et l'agenda", async ({ page }) => {
  await seed(page, [outing({ id: "a", title: "Sortie fictive", date: day(5) })]);
  await page.goto("/fr/preparer/relire?sortie=a");
  await expect(page.getByRole("button", { name: "Donner la préparation : Sortie fictive" })).toBeVisible();
  await expect(page.getByText("Ajouter à mon agenda")).toBeVisible();
});

test("sur un programme reçu, l'agenda ne porte ni le lien du programme ni le contact, même sans réseau", async ({ page, context }) => {
  const data = { v: 1, at: 1_800_000_000_000, t: "Sortie fictive", d: day(5), h: "07:00", c: { n: "Contact fictif", t: "0600000000" }, g: ["Prénom fictif"] };
  await page.goto(`/fr/programme#${Buffer.from(JSON.stringify(data)).toString("base64url")}`);
  await page.getByText("Ajouter à mon agenda").click();
  await context.setOffline(true);
  const file = await downloaded(page, () => page.getByRole("button", { name: "Créer le fichier d’agenda" }).click());
  const text = unfolded(file.path);
  expect(text).toContain("SUMMARY:Sortie fictive");
  expect(text).not.toMatch(/Contact fictif|Prénom fictif|0600000000|\/fr\/programme|#/);
});

test("un rappel déjà passé n'est pas proposé, et c'est dit", async ({ page }) => {
  await seed(page, [{ ...outing({ id: "a", title: "Sortie fictive", date: day(0) }), timing: { start: "00:05", pause: "0", pace: { flatKmH: "4", ascentMH: "300", descentMH: "500" } } }]);
  await more(page, "Sortie fictive").click();
  await page.getByText("Ajouter à mon agenda").click();
  await expect(page.getByText("Le rappel de la veille est déjà passé : il n’est pas proposé.")).toBeVisible();
  await expect(page.getByText("Le rappel du matin est déjà passé : il n’est pas proposé.")).toBeVisible();
  await expect(page.getByLabel("Me le rappeler la veille")).toHaveCount(0);
});

test("une heure de rappel vidée bloque le fichier et le dit", async ({ page }) => {
  await seed(page, [outing({ id: "a", title: "Sortie fictive", date: day(5) })]);
  await more(page, "Sortie fictive").click();
  await page.getByText("Ajouter à mon agenda").click();
  await page.getByLabel("Me le rappeler la veille").check();
  await page.getByLabel("Heure du rappel de la veille").fill("");
  let downloads = 0;
  page.on("download", () => { downloads += 1; });
  await page.getByRole("button", { name: "Créer le fichier d’agenda" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Note une heure pour chaque rappel coché" })).toBeVisible();
  expect(downloads).toBe(0);
});
