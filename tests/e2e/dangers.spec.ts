import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./support";

const block = (page: Page) => page.getByRole("region", { name: "Dangers à regarder" });
const card = (page: Page, name: string) => block(page).locator("details").filter({ has: page.getByRole("heading", { name, exact: true }) });
const names = (page: Page) => block(page).getByRole("heading", { level: 3 });
const FORBIDDEN = /(?<![\p{L}])sûre?s?(?![\p{L}])|sans danger|pas de risque|feu vert|(?<![\p{L}])prêt|complet|\bOK\b|pas de glacier|conditions favorables|rien à signaler/iu;

async function start(page: Page, date: string, activity: string) {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page).toHaveURL(/\?sortie=/);
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.getByLabel("Jour de la sortie").fill(date);
  if (activity) await page.getByLabel("Activité (facultative)").selectOption({ label: activity });
}
const openConditions = async (page: Page) => {
  await page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: /^Conditions/ }).click();
  await expect(block(page)).toBeVisible();
};

test("ski en hiver : les fiches d'hiver, repliées, avec leurs sources et une note gardée", async ({ page }) => {
  await start(page, "2027-01-16", "Ski de randonnée");
  await openConditions(page);
  await expect(block(page)).toContainText("Liste non complète. Un danger non affiché peut exister.");
  await expect(names(page).filter({ hasText: "Avalanche de plaque" })).toBeVisible();
  await expect(names(page).filter({ hasText: "Orage et foudre" })).toHaveCount(0);
  await expect(block(page)).not.toContainText("Activité non précisée");

  const slab = card(page, "Avalanche de plaque");
  await expect(slab.getByText("Si ça arrive")).toBeHidden();
  await slab.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(slab.getByText("Si ça arrive")).toBeVisible();
  await expect(slab).toContainText("Aucun bulletin d’avalanche gardé pour ce lieu.");
  await expect(slab.getByRole("link", { name: "Lire le bulletin plus haut" })).toHaveAttribute("href", "#bulletin");
  await expect(slab.getByRole("link", { name: "D’après SLF et partenaires" })).toHaveAttribute("href", /slf\.ch/);
  await expect(slab).toContainText("Sources lues le 28/12/2026.");
  await expect(card(page, "Corniche")).toContainText("AlpiSafe ne les repère pas.");
  await slab.getByLabel("Ta note (facultatif) : Avalanche de plaque").fill("Versant nord chargé, note fictive");
  await expect(block(page)).not.toContainText(FORBIDDEN);
  for (const summary of await block(page).locator("summary").all()) expect((await summary.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await block(page).locator("details").evaluateAll((all) => all.forEach((one) => ((one as HTMLDetailsElement).open = true)));
  await expect(block(page)).not.toContainText(FORBIDDEN);
  expect((await new AxeBuilder({ page }).include("#dangers").analyze()).violations).toEqual([]);

  await expect(page.getByText(/Gardée sur cet appareil à/).filter({ visible: true })).toBeVisible();
  await page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: /^Relire/ }).click();
  const listed = page.getByRole("region", { name: "Dangers à regarder" });
  await expect(listed).toContainText("Avalanche de plaque");
  await expect(listed).toContainText("Versant nord chargé, note fictive");
  await listed.getByRole("link", { name: "Lire les fiches à l’étape Conditions" }).click();
  await expect(page).toHaveURL(/conditions\?sortie=.*#dangers$/);
  await expect(block(page).getByRole("heading", { level: 2 })).toBeInViewport();
  await page.reload();
  await card(page, "Avalanche de plaque").locator("summary").click();
  await expect(page.getByLabel("Ta note (facultatif) : Avalanche de plaque")).toHaveValue("Versant nord chargé, note fictive");
});

test("alpinisme en juillet : avalanche, orage et pierres ; un lien mène à l'étape qui manque", async ({ page }) => {
  await start(page, "2027-07-10", "Alpinisme");
  await openConditions(page);
  for (const name of ["Avalanche de plaque", "Orage et foudre", "Chute de pierres", "Sérac", "Crevasse"]) await expect(names(page).filter({ hasText: name })).toHaveCount(1);
  const storm = card(page, "Orage et foudre");
  await storm.locator("summary").click();
  await expect(storm).toContainText("Aucune prévision gardée pour ton lieu et ta date.");
  await storm.getByRole("link", { name: "Noter à l’étape Organisation" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Comment s’organise la sortie ?");
});

test("sans activité : les quatorze fiches, et pourquoi", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await openConditions(page);
  await expect(names(page)).toHaveCount(14);
  await expect(block(page)).toContainText("Activité non précisée : les dangers de toutes les pratiques sont montrés.");
  await expect(block(page)).toContainText("Date pas fixée : les dangers de toutes les saisons sont montrés.");
  await block(page).getByRole("link", { name: "Choisir l’activité" }).click();
  await expect(page.getByLabel("Activité (facultative)")).toBeVisible();
});

test("une ancienne sortie sans le champ s'ouvre, et le changement d'activité nomme le référentiel retiré", async ({ page }) => {
  await page.goto("/fr/preparer");
  await expect(page.getByText("Aucun lieu choisi.")).toBeVisible();
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
    request.onsuccess = () => {
      const transaction = request.result.transaction("sorties", "readwrite");
      transaction.objectStore("sorties").put({
        version: 1, id: "ancienne", savedAt: "2026-11-02T10:00:00.000Z", title: "Course fictive",
        rating: { activity: "alpinisme", scale: "cas-montagne", grade: "PD", source: "Topo fictif", year: "2020" },
        prep: { place: { kind: "massif", name: "Vanoise", where: "France", lat: 45.4, lng: 6.8, zoom: 10, source: "alpisafe", url: null }, step: "lieu" },
      });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  }));
  await page.goto("/fr/preparer/conditions?sortie=ancienne");
  await expect(block(page)).toBeVisible();
  await page.goto("/fr/preparer?sortie=ancienne");
  const activity = page.getByLabel("Activité (facultative)");
  await expect(activity).toHaveValue("alpinisme");
  await activity.selectOption({ label: "Ski de randonnée" });
  await expect(page.getByRole("status").filter({ hasText: "Référentiel" })).toContainText("Ta cotation « PD » reste.");
});
