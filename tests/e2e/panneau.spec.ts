import type { Locator, Page } from "@playwright/test";
import { expect, importTrack, info, openFold, openMap, openSearch, test } from "./support";

/** Mots lus à l'écran dans l'onglet ouvert ; le texte replié d'un <details> fermé n'en fait pas partie. */
const words = (page: Page) => page.getByRole("tabpanel").evaluate((panel) => (panel as HTMLElement).innerText.split(/\s+/).filter(Boolean).length);
const region = (page: Page, name: string) => page.getByRole("region", { name });

/** L'explication de ce qui part est repliée : visible seulement après avoir ouvert « Ce qui part ». */
async function folded(section: Locator, text: string) {
  const explanation = section.getByText(text, { exact: false });
  await expect(explanation).toBeHidden();
  await info(section).click();
  await expect(explanation).toBeVisible();
}

test("onglet Trace : l'essentiel en quelques lignes, les explications repliées", async ({ page }) => {
  await openMap(page);
  // Le suivi GPS ajoute un bouton essentiel (« Enregistrer ma trace ») : ses limites restent repliées.
  expect(await words(page)).toBeLessThanOrEqual(80);
  const limits = page.getByText("ton navigateur peut arrêter la mesure sans te prévenir", { exact: false });
  await expect(limits).toBeHidden();
  // Les limites se lisent avant de démarrer : elles sont au-dessus du bouton, sans repli de plus.
  await openFold(page, "Enregistrer avec le GPS");
  await expect(limits).toBeVisible();
  await openFold(page, "Chercher un itinéraire");
  const routes = region(page, "Itinéraires en ligne");
  await expect(routes.getByText("Écrits par des contributeurs, non vérifiés par AlpiSafe.")).toBeVisible();
  await folded(routes, "un rectangle autour du centre part chez camptocamp et OpenStreetMap");
  await expect(page.getByText("Ton fichier reste sur ton appareil.", { exact: false })).toBeVisible();
});

test("onglet Explorer : ce qui part à l'IGN et à refuges.info est replié", async ({ page }) => {
  await openMap(page);
  await openSearch(page, "Refuges et cabanes");
  await expect(page.getByText("Départements alpins français seulement.", { exact: false })).toBeVisible();
  await folded(page.getByRole("search"), "le texte tapé est envoyé à l’IGN");
  await folded(region(page, "Refuges et cabanes"), "un rectangle autour de la zone part chez refuges.info");
});

test("onglet Météo : le bulletin de Météo-France tient en une ligne avant le choix du massif", async ({ page }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Météo" }).click();
  const bra = region(page, "Bulletin d’avalanche de Météo-France");
  await expect(bra.getByText("Bulletin officiel par massif, de novembre à fin mai.", { exact: false })).toBeVisible();
  await folded(bra, "seul le numéro du massif part");
});

test("mots lus sans clic dans chaque onglet, trace fictive importée : plafonds après la refonte du 22/12/2026", async ({ page }) => {
  // Avant (même mesure, 410218b) : Trace 144, Préparer 182, Explorer 60, Météo 138.
  // Trace : 115, la barre « Chercher un endroit ou un itinéraire » ajoutée en tête le 22/12/2026 compte une dizaine de mots.
  // Texte des éléments affichés : ni les options d'une liste fermée, ni le texte réservé aux lecteurs d'écran, ni le (i) fermé.
  const panel = () => page.locator(".panel").evaluate((root) => {
    const words: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || parent.closest("select, [hidden], [aria-hidden=true]") || !parent.checkVisibility()) continue;
      const box = parent.getBoundingClientRect();
      if (box.width <= 2 || box.height <= 2) continue;
      words.push(...(node.textContent ?? "").split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)));
    }
    return words.length;
  });
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await expect(page.getByTestId("stat-distance")).toBeVisible();
  const budgets: Array<[string, number]> = [["Trace", 115], ["Préparer", 130], ["Explorer", 46], ["Météo", 95]];
  for (const [tab, max] of budgets) {
    await page.getByRole("tab", { name: tab }).click();
    await page.waitForTimeout(600);
    const count = await panel();
    expect(count, `${tab} : ${count} mots, plafond ${max}`).toBeLessThanOrEqual(max);
  }
});

test("la bulle d'info garde le texte déplacé : l'envoi de la météo se lit dans le (i)", async ({ page }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Météo" }).click();
  const sent = page.getByText("ces coordonnées partent chez Open-Meteo", { exact: false });
  await expect(sent).toBeHidden();
  await info(page).first().click();
  await expect(sent).toBeVisible();
});
