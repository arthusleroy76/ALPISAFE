import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { c2cTrace, expect, test } from "./support";
import { day, outing, seed, stored } from "./carnet-support";

/** Prénoms et valeurs fictifs. */
const NAMES = ["Zébulon", "Pénélope"];
const gpx = `<gpx version="1.1"><trk><trkseg><trkpt lat="45.38" lon="6.83"><ele>1500</ele></trkpt><trkpt lat="45.39" lon="6.84"><ele>2900</ele></trkpt></trkseg></trk></gpx>`;
const sortie = () => {
  const base = outing({ id: "a", title: "Sortie fictive", date: day(5) });
  return { ...base, details: { ...base.details, participants: NAMES }, rating: { activity: "alpinisme", scale: "cas-montagne", grade: "PD", source: "", year: "" }, main: { fileName: "a.gpx", text: gpx, demo: false } };
};

type Kept = { details: { participants: string[] }; prep: { group?: Record<string, object> } };
const kept = async (page: Page) => (await stored(page))[0] as unknown as Kept;
const block = (page: Page) => page.locator("details.prep-group");
const openBlock = async (page: Page) => block(page).locator("> summary").click();
/** La fiche d'une personne, ouverte : les mêmes libellés se répètent d'une personne à l'autre. */
const person = async (page: Page, name: string) => {
  const sheet = block(page).locator("li > details", { has: page.locator("summary", { hasText: name }) });
  await sheet.locator("summary").click();
  return sheet;
};
const facingTitle = (page: Page) => block(page).getByRole("heading", { name: "Face à la course", exact: true });

async function open(page: Page) {
  await seed(page, [sortie()]);
  await page.goto("/fr/preparer/organisation?sortie=a");
  await expect(block(page)).toBeVisible();
}

test("replié par défaut, noté par personne, retrouvé au rechargement, sans verdict", async ({ page }) => {
  await open(page);
  await expect(facingTitle(page)).toHaveCount(0);
  await openBlock(page);
  await expect(block(page)).toContainText("Course : 1 400 m D+");
  await expect(block(page)).toContainText("2 sur 2 sans rien de noté sur le plus grand dénivelé.");
  await expect(block(page)).toContainText("Personne n’est noté pour la trace hors ligne.");
  await expect(block(page)).toContainText("Terrain sous la trace pas lu");

  const first = await person(page, NAMES[0]);
  await first.getByLabel("Plus grand dénivelé positif en une journée, 3 derniers mois (m)").fill("900");
  await first.getByLabel("Plus haute cotation déjà faite").fill("AD");
  await first.getByLabel("Terrain exposé").selectOption("fait");
  await first.getByLabel("La trace hors ligne").check();
  await expect(block(page)).toContainText(`${NAMES[0]} : 900 m`);
  await expect(block(page)).toContainText("1 sur 2 sans rien de noté sur le plus grand dénivelé.");
  await expect(block(page)).toContainText(`La trace hors ligne : ${NAMES[0]}`);
  await expect(block(page)).toContainText("AlpiSafe ne demande ni santé ni fatigue du jour.");
  await expect(block(page)).toContainText("Mise en regard non complète");
  await expect(block(page)).not.toContainText(/sûr|suffisant|adapté|feu vert|\bprêt\b/i);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations).toEqual([]);

  await expect.poll(async () => (await kept(page)).prep.group?.[NAMES[0]]).toMatchObject({ climbM: 900, grade: "AD", exposed: "fait", roles: ["trace"] });
  await page.reload();
  await openBlock(page);
  await expect((await person(page, NAMES[0])).getByLabel("Plus grand dénivelé positif en une journée, 3 derniers mois (m)")).toHaveValue("900");
});

test("« Relire » donne des nombres sans prénom, la copie des sorties ne porte aucune réponse, un prénom retiré les efface", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (request) => sent.push(`${decodeURIComponent(request.url())} ${request.postData() ?? ""}`));
  await open(page);
  await openBlock(page);
  await (await person(page, NAMES[0])).getByLabel("Altitude maximale atteinte (m)").fill("4321");
  await expect.poll(async () => (await kept(page)).prep.group).toEqual({ [NAMES[0]]: { altitudeM: 4321 } });

  await page.goto("/fr/preparer/relire?sortie=a");
  const line = page.getByRole("region", { name: /À vérifier/ }).locator("li", { hasText: "Le groupe face à la course" });
  await expect(line).toContainText("l’altitude atteinte (1 sur 2)");
  await expect(line).not.toContainText(new RegExp(`${NAMES.join("|")}|4.?321`));

  await page.goto("/fr/sorties");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Télécharger une copie" }).click()]);
  const copy = readFileSync(await download.path(), "utf8");
  expect(copy).toContain("Sortie fictive");
  expect(copy).not.toMatch(/4321|altitudeM|"group"/);

  // La copie reprise ne porte rien : ce que l'appareil garde reste.
  await page.getByLabel("Reprendre une copie").setInputFiles({ name: "copie.json", mimeType: "application/json", buffer: Buffer.from(copy) });
  await expect(page.getByRole("status").filter({ hasText: /déjà/ })).toBeVisible();
  expect((await kept(page)).prep.group).toEqual({ [NAMES[0]]: { altitudeM: 4321 } });
  expect(sent.join("\n")).not.toMatch(/4321|altitudeM/);

  await page.goto("/fr/preparer/organisation?sortie=a");
  await page.getByRole("button", { name: `Retirer ${NAMES[0]}` }).click();
  await expect.poll(async () => (await kept(page)).prep.group).toBeUndefined();
  await page.getByLabel("Prénom").fill(NAMES[0]);
  await page.getByRole("button", { name: "Ajouter" }).click();
  await openBlock(page);
  await expect((await person(page, NAMES[0])).getByLabel("Altitude maximale atteinte (m)")).toHaveValue("");
});

test("cotations camptocamp montrées avec leur échelle ; rien de noté reste hors de « À vérifier »", async ({ page }) => {
  const base = sortie();
  await seed(page, [{ ...base, rating: { activity: "ski", scale: "", grade: "", source: "", year: "" }, main: c2cTrace([]) }]);
  await page.goto("/fr/preparer/organisation?sortie=a");
  await openBlock(page);
  await expect(block(page)).toContainText("Cotations lues sur camptocamp, à vérifier : PD (Cotation globale).");
  await expect(block(page)).not.toContainText("aucune cotation");
  await expect(block(page)).toContainText("le SLF et ses partenaires comptent DVA, pelle et sonde");
  await expect(block(page)).toContainText("2 prénoms dans la liste du groupe.");

  await page.goto("/fr/preparer/relire?sortie=a");
  await expect(page.getByRole("region", { name: "Pas évalué" })).toContainText("Rien de noté, facultatif.");
  await expect(page.getByRole("region", { name: /À vérifier/ })).not.toContainText("Le groupe face à la course");
});
