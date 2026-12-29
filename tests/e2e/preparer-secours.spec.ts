import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, test } from "./support";
import { day, outing, seed, stored } from "./carnet-support";

/** Prénom et numéro fictifs (plage réservée à la fiction). */
const NAME = "Zébulon";
const PHONE = "06 39 98 00 42";
const gpx = `<gpx version="1.1"><trk><trkseg><trkpt lat="45.38" lon="6.83"><ele>1500</ele></trkpt><trkpt lat="45.39" lon="6.84"><ele>2100</ele></trkpt></trkseg></trk></gpx>`;
const sortie = () => ({
  ...outing({ id: "a", title: "Sortie fictive", date: day(5) }),
  main: { fileName: "a.gpx", text: gpx, demo: false },
});

const fiche = (page: Page) => page.getByRole("region", { name: "Fiche de secours" });
const decision = (page: Page) => page.getByRole("region", { name: "Ta décision" });
const kept = async (page: Page) => (await stored(page))[0] as unknown as { status: string; prep: { rescue?: { name: string; phone: string; worryAt: string; means: string[] }; decision?: { choice: string; change: string } } };
const noContact = (text: string) => {
  expect(text).not.toContain(NAME);
  expect(text).not.toContain(PHONE);
  expect(text).not.toContain(PHONE.replaceAll(" ", ""));
};
const downloaded = async (page: Page, click: () => Promise<void>) => {
  const [download] = await Promise.all([page.waitForEvent("download"), click()]);
  return { name: download.suggestedFilename(), buffer: readFileSync(await download.path()) };
};

async function open(page: Page) {
  await seed(page, [sortie()]);
  await page.goto("/fr/preparer/relire?sortie=a");
  await expect(fiche(page)).toBeVisible();
}

async function note(page: Page) {
  await page.getByLabel("Prénom à prévenir en cas de retard").fill(NAME);
  await page.getByLabel("Numéro à prévenir en cas de retard").fill(PHONE);
  await page.getByLabel("Balise ou messager satellite").check();
  await page.getByLabel("Heure à laquelle il doit s’inquiéter").fill("18:00");
  // L'écriture est différée : attendre le dernier champ saisi, pas seulement le numéro, avant de quitter la page.
  await expect.poll(async () => (await kept(page)).prep.rescue).toMatchObject({ phone: PHONE, means: ["balise"], worryAt: "18:00" });
}

test("la fiche de secours se saisit, se retrouve au rechargement et se lit sans réseau", async ({ page, context }) => {
  const sent: string[] = [];
  page.on("request", (request) => sent.push(`${decodeURIComponent(request.url())} ${request.postData() ?? ""}`));
  await open(page);
  await expect(fiche(page)).toContainText("Partout : 112");
  await expect(fiche(page)).toContainText("France : 112 (le ministère de l’Intérieur cite aussi le 18)");
  await expect(fiche(page).getByRole("link", { name: "La Chamoniarde" }).first()).toBeVisible();
  await expect(fiche(page)).not.toContainText(/\[S\d+\]/);
  await expect(fiche(page)).toContainText("seulement pour les personnes sourdes");
  await expect(fiche(page)).toContainText("45.38000, 6.83000 (latitude, longitude), 1500 m");
  await expect(fiche(page)).toContainText("pas la position de l’accident");
  await fiche(page).getByText("Lire le message à ton proche").click();
  await expect(fiche(page)).toContainText("Je n’ai pas noté d’heure à laquelle t’inquiéter.");
  await note(page);
  await expect(fiche(page)).toContainText("À partir de 18 h 00, si tu n’as pas de nouvelles et que tu n’arrives pas à me joindre, appelle les secours.");
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations).toEqual([]);

  await page.reload();
  await expect(page.getByLabel("Prénom à prévenir en cas de retard")).toHaveValue(NAME);
  await expect(page.getByLabel("Numéro à prévenir en cas de retard")).toHaveValue(PHONE);
  await expect(page.getByLabel("Balise ou messager satellite")).toBeChecked();

  // Le lien du programme ne reprend pas le proche.
  noContact(await page.getByRole("link", { name: "Voir ce qui sera lu" }).or(page.locator(".prep-share-actions a")).first().getAttribute("href").then((href) => Buffer.from(href!.split("#")[1], "base64url").toString("utf8")));
  for (const request of sent) noContact(request);

  await page.goto("/fr/hors-ligne");
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).active);
  await context.setOffline(true);
  try {
    await page.reload();
    await page.getByRole("button", { name: "Relire la préparation" }).click();
    await expect(fiche(page)).toContainText(`${NAME}, ${PHONE}`);
    await expect(fiche(page)).toContainText("France : 112");
    await expect(fiche(page).getByRole("button", { name: "Copier le message" })).toBeVisible();
    await expect(page.getByLabel("Prénom à prévenir en cas de retard")).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
});

test("à l'impression : la fiche et le proche, sans la saisie ni les boutons", async ({ page }) => {
  await open(page);
  await note(page);
  await page.emulateMedia({ media: "print" });
  await expect(fiche(page)).toContainText(`${NAME}, ${PHONE}`);
  await expect(fiche(page)).toContainText("À dire à l’appel");
  await expect(page.getByLabel("Prénom à prévenir en cas de retard")).toBeHidden();
  await expect(fiche(page).getByRole("button", { name: "Copier le message" })).toBeHidden();
  await expect(page.locator(".prep-decision")).toBeHidden();
});

test("ni le fichier donné ni la copie n'emportent le proche, et la reprise ne l'efface pas", async ({ page }) => {
  await open(page);
  await note(page);
  const given = await downloaded(page, () => page.getByRole("button", { name: "Donner la préparation : Sortie fictive" }).click());
  noContact(given.buffer.toString("utf8"));

  await page.goto("/fr/sorties");
  const copy = await downloaded(page, () => page.getByRole("button", { name: "Télécharger une copie" }).click());
  noContact(copy.buffer.toString("utf8"));
  expect(copy.buffer.toString("utf8")).toContain("18:00");

  const choose = () => page.getByLabel("Reprendre une copie").setInputFiles({ name: copy.name, mimeType: "application/json", buffer: copy.buffer });
  await choose();
  await expect(page.getByText(/déjà/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Prendre la version du fichier/ })).toHaveCount(0);
  expect((await kept(page)).prep.rescue).toMatchObject({ name: NAME, phone: PHONE });

  // Une autre version dans le fichier, reprise à la demande : le proche de l'appareil reste.
  const other = JSON.parse(copy.buffer.toString("utf8"));
  other.outings[0].title = "Version du fichier";
  copy.buffer = Buffer.from(JSON.stringify(other));
  await choose();
  await page.locator("[data-conflict='a'] button").first().click();
  await expect.poll(async () => (await kept(page)).prep.rescue).toMatchObject({ name: NAME, phone: PHONE });
});

test("la décision finale : quatre choix, rien de fermé, puis un changement de date", async ({ page }) => {
  await open(page);
  const toCheck = page.getByRole("region", { name: /À vérifier/ });
  const before = await toCheck.locator("li").count();
  expect(before).toBeGreaterThan(0);
  await expect(decision(page)).toContainText("AlpiSafe ne la valide pas");
  const choices = decision(page).getByRole("group", { name: "Que fais-tu de cette sortie ?" }).getByRole("button");
  await expect(choices).toHaveText(["Je la maintiens", "Je l’adapte", "Je la reporte", "Je l’annule"]);
  for (let i = 0; i < 4; i++) await expect(choices.nth(i)).toHaveAttribute("aria-pressed", "false");
  const looks = () => choices.evaluateAll((buttons) => buttons.map((button) => { const style = getComputedStyle(button); return `${style.backgroundColor} ${style.color} ${Math.round(button.getBoundingClientRect().width)}`; }));
  expect(new Set(await looks()).size).toBe(1);

  await choices.nth(0).click();
  await expect(choices.nth(0)).toHaveAttribute("aria-pressed", "true");
  await expect(toCheck.locator("li")).toHaveCount(before);
  await expect(page.getByRole("main")).not.toContainText(/bravo|félicitation|feu vert|validé/i);

  await choices.nth(1).click();
  await page.getByLabel("Ce que je change").fill("Partir plus tôt");
  await page.getByLabel("Étape à reprendre").selectOption("meteo");
  await expect(page.getByRole("link", { name: "Reprendre : Météo" }).first()).toBeVisible();
  await expect.poll(async () => (await kept(page)).prep.decision?.change).toBe("Partir plus tôt");
  expect((await kept(page)).status).toBe("preparation");

  await page.goto("/fr/preparer?sortie=a");
  await page.getByLabel("Jour de la sortie").fill(day(8));
  await expect(page.getByText(/Gardée sur cet appareil à/).filter({ visible: true })).toBeVisible();
  await page.goto("/fr/preparer/relire?sortie=a");
  await expect(decision(page)).toContainText("Décision prise avant ce changement");
  await expect(page.getByLabel("Ce que je change")).toHaveValue("Partir plus tôt");

  await choices.nth(2).click();
  await decision(page).getByRole("button", { name: "Reporter sans date" }).click();
  await expect(choices.nth(2)).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await kept(page)).status).toBe("reportee");
  expect((await kept(page)).prep.decision).toMatchObject({ choice: null, change: "Partir plus tôt" });
  await expect(decision(page)).toContainText("Tu avais noté sous « Ce que je change » : Partir plus tôt");
  await choices.nth(2).click();
  await decision(page).getByRole("button", { name: "Ne rien changer" }).click();
  await expect(choices.nth(2)).toBeFocused();

  await choices.nth(3).click();
  await expect(decision(page)).toHaveCount(0);
  await expect(fiche(page)).toHaveCount(0);
  await expect.poll(async () => (await kept(page)).status).toBe("annulee");
});

test("sortie annulée : le proche se relit et s'efface", async ({ page }) => {
  await open(page);
  await note(page);
  await decision(page).getByRole("button", { name: "Je l’annule" }).click();
  const contact = page.getByRole("region", { name: "Proche à prévenir" });
  await expect(contact).toContainText(`${NAME}, ${PHONE}`);
  await contact.getByRole("button", { name: "Effacer le proche" }).click();
  await expect(contact).toHaveCount(0);
  await expect.poll(async () => (await kept(page)).prep.rescue?.phone ?? "").toBe("");
});
