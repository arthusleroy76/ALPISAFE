import type { Locator, Page } from "@playwright/test";
import { chooseSource, expect, importTrack, info, openExplorer, openFold, openMap, openSearch, searchZone, test } from "./support";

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

test("Sortie : l'essentiel en quelques lignes, les explications repliées", async ({ page }) => {
  await openMap(page);
  // Le suivi GPS ajoute un bouton essentiel (« Enregistrer ma trace ») : ses limites restent repliées.
  expect(await words(page)).toBeLessThanOrEqual(80);
  const limits = page.getByText("ton navigateur peut arrêter la mesure sans te prévenir", { exact: false });
  await expect(limits).toBeHidden();
  // Les limites se lisent avant de démarrer : elles sont au-dessus du bouton, sans repli de plus.
  await openFold(page, "Enregistrer avec le GPS");
  await expect(limits).toBeVisible();
  await expect(page.getByText("Ton fichier reste sur ton appareil.", { exact: false })).toBeVisible();
  // La liste de la zone n'existe qu'après la demande ; son avertissement est alors visible, ce qui part replié.
  await searchZone(page);
  const routes = region(page, "Itinéraires en ligne");
  await expect(routes.getByText("Écrits par des contributeurs, non vérifiés par AlpiSafe.")).toBeVisible();
  await folded(routes, "un rectangle autour du centre part chez camptocamp et OpenStreetMap");
});

test("onglet Explorer : ce qui part à l'IGN et à refuges.info est replié", async ({ page }) => {
  await openMap(page);
  await openSearch(page, "Refuges et cabanes");
  await expect(page.getByText("Alpes, Pyrénées et Corse, en France.", { exact: false })).toBeVisible();
  await folded(page.getByRole("search"), "le texte tapé est envoyé à l’IGN");
  await folded(region(page, "Refuges et cabanes"), "un rectangle autour de la zone part chez refuges.info");
});

test("onglet Météo : le bulletin de Météo-France demande le massif, ce qui part est replié", async ({ page }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await chooseSource(page, "france");
  const bra = region(page, "Bulletin d’avalanche");
  await expect(bra.getByText("Massif proposé d’après ton lieu", { exact: false })).toBeVisible();
  await folded(bra, "seul le numéro du massif part");
});

/** Texte des éléments affichés : ni les options d'une liste fermée, ni le texte réservé aux lecteurs d'écran, ni le (i) fermé. */
const seen = (page: Page) =>
  page.locator(".panel").evaluate((root) => {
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

test("mots lus sans clic dans chaque onglet, trace fictive importée : plafonds après la refonte du 22/12/2026", async ({ page }) => {
  // Avant (même mesure, 410218b) : Trace 144, Préparer 182, Explorer 60, Météo 138.
  // Trace : 115, la barre « Rechercher un sommet, un lieu ou un itinéraire » ajoutée en tête le 22/12/2026 compte une dizaine de mots ; 120 avec la ligne « Orientations et altitudes citées par le bulletin » du lot 12 (#34).
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await expect(page.getByTestId("stat-distance")).toBeVisible();
  // Le 22/12/2026 (configurateur) : Trace devient Sortie, Préparer Organisation, Météo Conditions ; Explorer sort du parcours (« Lieux et couches »).
  // Organisation : 135 avec les états écrits du rail (« Trace chargée », « 3 points à renseigner »…), demandés par le configurateur ; plafond 140.
  // Lieux et couches : 63, le rail reste affiché (ses états) et la vue a son titre et « Revenir à la sortie » ; plafond 64.
  // Lieux et couches, le 27/12/2026 : le repli « Tes observations » (carnet) ajoute deux mots ; plafond relevé de 64 à 66, à confirmer par la personne.
  const budgets: Array<[string, number]> = [["Sortie", 120], ["Organisation", 140], ["Lieux et couches", 66], ["Conditions", 95]];
  for (const [tab, max] of budgets) {
    if (tab === "Lieux et couches") await openExplorer(page);
    else await page.getByRole("tab", { name: tab }).click();
    await page.waitForTimeout(600);
    const count = await seen(page);
    expect(count, `${tab} : ${count} mots, plafond ${max}`).toBeLessThanOrEqual(max);
  }
});

test("onglet Météo avec une prévision affichée : au moins 30 % de mots en moins qu'avant le lot du bulletin unique", async ({ page }) => {
  // Avant (même mesure, 1440×900, centre par défaut, 3 blocs de bulletin) : 492 mots. Après : 293 (France choisie) à 294 ; cible du lot : 344 ou moins ; plafond tenu à 310.
  // Le 27/12/2026 : 307 avant l'entrée « Écart entre les scénarios » de « À approfondir », 311 avec elle ; plafond relevé de 310 à 312.
  await page.setViewportSize({ width: 1440, height: 900 });
  await openMap(page);
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await page.getByRole("button", { name: "Demander la prévision" }).click();
  await expect(page.getByTestId("weather-read")).toBeVisible();
  await page.waitForTimeout(800);
  const count = await seen(page);
  expect(count, `Météo avec résultat : ${count} mots, plafond 312`).toBeLessThanOrEqual(312);
});

test("la bulle d'info garde le texte déplacé : l'envoi de la météo se lit dans le (i)", async ({ page }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Conditions" }).click();
  const sent = page.getByText("ces coordonnées partent chez Open-Meteo", { exact: false });
  await expect(sent).toBeHidden();
  await info(page).first().click();
  await expect(sent).toBeVisible();
});
