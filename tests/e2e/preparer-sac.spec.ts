import type { Page } from "@playwright/test";
import { expect, test } from "./support";

const place = { kind: "lieu", name: "Col Fictif", where: "", lat: 45.38, lng: 6.83, zoom: 11, source: "ign", url: null };
const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="45.0458" lon="6.405"><ele>1500</ele></trkpt><trkpt lat="45.05" lon="6.41"><ele>1600</ele></trkpt></trkseg></trk></gpx>`;
const model = { name: "Modèle fictif", activity: "", season: "toute", duration: "", labels: ["Lampe fictive", "Gourde fictive"] };

/** Une sortie posée dans la base de l'appareil, puis ouverte à l'étape Organisation. */
async function seed(page: Page, extra: Record<string, unknown> = {}) {
  await page.goto("/fr/preparer");
  await expect(page.getByText("Aucun lieu choisi.")).toBeVisible();
  await page.evaluate((outing) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
    request.onsuccess = () => {
      const transaction = request.result.transaction("sorties", "readwrite");
      transaction.objectStore("sorties").put(outing);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  }), { version: 1, id: "posee", savedAt: "2026-11-02T10:00:00.000Z", title: "Sortie fictive", prep: { place }, ...extra });
  await page.goto("/fr/preparer/organisation?sortie=posee");
}

const kit = (page: Page) => page.locator(".prep-kit");
const openKit = (page: Page) => page.locator(".prep-kit > summary").click();
const fold = (page: Page, title: string) => kit(page).locator("details.prep-sub", { has: page.locator("summary", { hasText: title }) });
const openFold = (page: Page, title: string) => fold(page, title).locator("> summary").click();
const addPerson = async (page: Page, name: string) => {
  await page.getByLabel("Prénom").fill(name);
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
};
const piece = (page: Page, label: string, person: string) => kit(page).getByRole("group", { name: `${label} : ${person}` });
const checklist = (page: Page) => kit(page).getByRole("list", { name: "Lignes de la checklist" }).getByRole("listitem");
const saved = (page: Page) => expect(page.getByText(/^Gardée sur cet appareil/).first()).toBeVisible();
const weigh = async (page: Page, name: string, grams: string) => {
  const pack = fold(page, "Sac et poids");
  await pack.getByLabel("Objet", { exact: true }).fill(name);
  await pack.getByLabel("Poids d’un objet, en grammes").fill(grams);
  await pack.getByRole("button", { name: "Ajouter au sac", exact: true }).first().click();
};

test("matériel replié, puis modèle, poids et déclaration gardés après rechargement", async ({ page, network }) => {
  await page.addInitScript((value) => localStorage.setItem("alpisafe.modeles-checklist", value), JSON.stringify([model]));
  await seed(page);
  await expect(kit(page).locator("> summary")).toContainText("aucune ligne");
  await expect(kit(page).getByRole("button", { name: "Ajouter une ligne" })).toBeHidden();

  await addPerson(page, "Sam Fictif");
  await openKit(page);
  await kit(page).getByText("Mes modèles (1)").click();
  await kit(page).getByLabel("Modèle à reprendre").selectOption("Modèle fictif");
  await kit(page).getByRole("button", { name: "Reprendre ce modèle" }).click();
  await expect(checklist(page)).toHaveCount(2);
  await checklist(page).filter({ hasText: "Lampe fictive" }).getByRole("checkbox").check();
  await expect(kit(page).locator("> summary")).toContainText("1 coché sur 2");

  await expect(fold(page, "Sac et poids")).not.toHaveAttribute("open", "");
  await openFold(page, "Sac et poids");
  await weigh(page, "Corde fictive", "3100");
  await expect(kit(page).getByTestId("pack-totals")).toHaveText("Pesé : 3,1 kg");

  await openFold(page, "DVA, pelle, sonde");
  await expect(piece(page, "Contrôle du DVA effectué", "Sam Fictif").getByLabel("Non renseigné")).toBeChecked();
  await piece(page, "Contrôle du DVA effectué", "Sam Fictif").getByLabel("Déclaré").check();
  await expect(fold(page, "DVA, pelle, sonde")).toContainText("AlpiSafe ne contrôle ni les DVA ni le matériel");
  await expect(kit(page)).not.toContainText(/équipe complète|tout est bon|feu vert/i);
  await saved(page);

  await page.reload();
  await openKit(page);
  await expect(checklist(page)).toHaveCount(2);
  await openFold(page, "Sac et poids");
  await expect(kit(page).getByTestId("pack-totals")).toHaveText("Pesé : 3,1 kg");
  await openFold(page, "DVA, pelle, sonde");
  await expect(piece(page, "Contrôle du DVA effectué", "Sam Fictif").getByLabel("Déclaré")).toBeChecked();

  // Retirer puis réajouter une personne ne ressuscite pas sa déclaration.
  await page.getByRole("button", { name: "Retirer Sam Fictif" }).click();
  await expect(fold(page, "DVA, pelle, sonde")).toContainText("Ajoute les prénoms dans « Le groupe »");
  await addPerson(page, "Sam Fictif");
  await expect(piece(page, "Contrôle du DVA effectué", "Sam Fictif").getByLabel("Non renseigné")).toBeChecked();
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
});

test("le rappel s'ajoute à la même liste", async ({ page }) => {
  await seed(page);
  await openKit(page);
  await openFold(page, "Rappel par activité et saison");
  await fold(page, "Rappel par activité et saison").getByRole("button", { name: "Ajouter à ma checklist" }).click();
  await expect(checklist(page).first()).toBeVisible();
});

const old = {
  prep: null,
  main: { fileName: "fictive.gpx", demo: false, text: gpx },
  details: { area: "Secteur fictif", date: "2026-12-31", days: "1", participants: ["Alix Fictif"], checks: { "Alix Fictif": { sonde: "non-fait" } } },
  checklist: [{ label: "Frontale fictive", done: true }],
  pack: [{ name: "Gourde fictive", weight: { grams: 500, basis: "estime" }, count: 2 }],
};

test("une sortie enregistrée depuis l'ancienne carte s'ouvre avec son matériel", async ({ page }) => {
  await seed(page, old);
  await openKit(page);
  await expect(checklist(page)).toHaveCount(1);
  await expect(checklist(page).getByRole("checkbox")).toBeChecked();
  await openFold(page, "Sac et poids");
  await expect(kit(page).getByTestId("pack-totals")).toHaveText("estimé : 1,0 kg");
  await openFold(page, "DVA, pelle, sonde");
  await expect(piece(page, "Sonde emportée", "Alix Fictif").getByLabel("Non fait")).toBeChecked();
});

test("la fiche des sorties hors ligne reprend ce qui est saisi dans Préparer", async ({ page }) => {
  await seed(page, old);
  await openKit(page);
  await openFold(page, "Sac et poids");
  await weigh(page, "Corde fictive", "3100");
  await openFold(page, "DVA, pelle, sonde");
  await piece(page, "Pelle emportée", "Alix Fictif").getByLabel("Déclaré").check();
  await saved(page);
  await page.goto("/fr/hors-ligne");
  await page.getByRole("button", { name: "Voir la fiche" }).click();
  const sheet = page.frameLocator("iframe");
  await expect(sheet.locator("body")).toContainText("Frontale fictive");
  await expect(sheet.locator("body")).toContainText("Corde fictive");
  await expect(sheet.locator("body")).toContainText("pelle : déclarée");
  await expect(sheet.locator("body")).not.toContainText("Alix Fictif");
});
