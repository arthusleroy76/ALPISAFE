import { expect, explorer, explorerShown, goToStep, importTrack, openExplorer, openMap, test } from "./support";
import type { Page } from "@playwright/test";

const main = (page: Page) => page.getByRole("navigation", { name: "Navigation principale" });
const info = (page: Page) => page.getByRole("navigation", { name: "Informations" });
const current = (page: Page) => page.locator('.site-header [aria-current="page"]');
/** Les liens d'avant la lecture de l'adresse sont remplacés d'un coup : mesurés à ce moment-là, ils sont détachés et font 0 px. */
const settledHeader = (page: Page) => expect(current(page)).toBeVisible();
const tab = (page: Page, name: string) => page.getByRole("tab", { name });

test("les onglets du haut ouvrent leur page et signalent la page courante", async ({ page }) => {
  await page.goto("/fr/sources");
  await expect(main(page).getByRole("link")).toHaveText(["Carte", "Préparer une sortie", "Météo", "Refuges & Abris", "Marketplace"]);
  // Ce qui se lit à l'écran, espace comprise (les libellés s'affichent en majuscules : on compare sans la casse).
  expect((await main(page).getByRole("link").nth(1).evaluate((link: HTMLElement) => link.innerText)).toLowerCase()).toBe("préparer une sortie");
  await expect(info(page).getByRole("link")).toHaveText(["Sources", "Sécurité"]);
  await expect(current(page)).toHaveText("Sources");

  await main(page).getByRole("link", { name: "Météo" }).click();
  await expect(page).toHaveURL(/\/fr\/meteo$/);
  await expect(current(page).filter({ visible: true }).first()).toHaveText("Météo");
});

for (const [address, panel, nav] of [
  ["/fr/carte/outils", "Sortie", "Carte"],
  ["/fr/carte/outils?onglet=sortie", "Organisation", "Préparer une sortie"],
  ["/fr/carte/outils?onglet=meteo", "Conditions", "Carte"],
  ["/fr/carte/outils?onglet=inconnu", "Sortie", "Carte"],
]) {
  test(`${address} s'ouvre directement sur « ${panel} »`, async ({ page }) => {
    await page.goto(address);
    await expect(tab(page, panel)).toHaveAttribute("aria-selected", "true");
    await expect(current(page)).toHaveText(nav);
  });
}

test("passer d'un onglet à l'autre garde la trace, et l'adresse suit le panneau", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "ligne-fictive.gpx");
  await expect(page.getByTestId("stat-distance")).toBeVisible();
  await tab(page, "Organisation").click();
  await expect(tab(page, "Organisation")).toHaveAttribute("aria-selected", "true");
  await goToStep(page, "Itinéraire");
  await expect(page.getByLabel("Comparer avec une variante")).toBeAttached();
  await openExplorer(page);
  await expect(page).toHaveURL(/\?onglet=explorer$/);
  await expect(current(page)).toHaveText("Carte");
  await tab(page, "Sortie").click();
  await expect(page.getByTestId("stat-distance")).toBeVisible();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready");
});

test("« Carte » quitte les outils pour la carte réduite", async ({ page }) => {
  await page.goto("/fr/carte/outils?onglet=meteo");
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await main(page).getByRole("link", { name: "Carte" }).click();
  await expect(page).toHaveURL(/\/fr\/carte$/);
  await expect(current(page)).toHaveText("Carte");
});

test("les onglets du haut se parcourent au clavier", async ({ page }) => {
  await page.goto("/fr/sources");
  await main(page).getByRole("link", { name: "Carte" }).focus();
  for (const name of ["Préparer une sortie", "Météo", "Refuges & Abris", "Marketplace"]) {
    await page.keyboard.press("Tab");
    await expect(main(page).getByRole("link", { name })).toBeFocused();
  }
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/fr\/marketplace$/);
  await expect(current(page)).toHaveText("Marketplace");
});

test("la marketplace dit qu'elle n'est pas ouverte, sans annonce, formulaire ni faux bouton", async ({ page, request }) => {
  await page.goto("/fr/marketplace");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Marketplace : pas encore ouverte");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  const content = page.locator("#contenu");
  await expect(content).toContainText("Ce qui est prévu");
  await expect(content.locator("form, input, select, textarea, button")).toHaveCount(0);
  await expect(content).not.toContainText("€");
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("marketplace");
});

for (const width of [768, 900, 1280]) {
  test(`à ${width} px de large, l'en-tête tient sur une ligne sans rien recouvrir`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/fr/sources");
    await settledHeader(page);
    const boxes = await page.locator(".site-header :is(a, .theme-toggle)").evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().toJSON()));
    expect(boxes).toHaveLength(9);
    for (const [i, box] of boxes.entries()) {
      expect(box.height).toBeGreaterThanOrEqual(26);
      if (i) expect(box.left).toBeGreaterThanOrEqual(boxes[i - 1].right - 1);
    }
    expect(boxes.at(-1)!.right).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("le parcours en quatre cases ; « Lieux et couches » hors du parcours, et les anciennes adresses l'ouvrent", async ({ page }) => {
  await openMap(page);
  await expect(page.getByRole("tab")).toHaveText([/^Sortie/, /^Conditions/, /^Organisation/, /^Récapitulatif/]);
  await openExplorer(page);
  await expect(page.getByRole("heading", { name: "Chercher un lieu" })).toBeVisible();
  await page.getByRole("button", { name: /^Couches · \d+$/ }).click();
  await expect(page.getByRole("heading", { name: "Affichées maintenant" })).toBeVisible();
  for (const old of ["couches", "lieux"]) {
    await page.goto(`/fr/carte/outils?onglet=${old}`);
    await explorerShown(page);
  }
});

for (const width of [768, 900, 1280]) {
  test(`à ${width} px, chaque entrée de l'en-tête tient sur une ligne : le trait ne barre aucun libellé`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/fr/preparer");
    await settledHeader(page);
    const lines = await page.locator(".site-header nav a").evaluateAll((links) => links.map((link) => {
      // Les seuls textes : la boîte d'un `span` fausserait le compte. Ce qui n'est lu que par les lecteurs d'écran mesure 1 px.
      const texts = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
      const tops = new Set<number>();
      for (let node = texts.nextNode(); node; node = texts.nextNode()) {
        if (node.parentElement!.getBoundingClientRect().width <= 1) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) tops.add(Math.round(rect.top));
      }
      return { name: link.textContent, lines: tops.size };
    }));
    for (const { name, lines: count } of lines) expect(count, name ?? "").toBe(1);
  });
}

// 1100 px : le panneau passe tout juste sa largeur minimale, les cases restent serrées.
for (const width of [412, 768, 1100, 1280]) {
  test(`à ${width} px, aucun libellé des quatre cases ne dépasse de la sienne`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/fr/carte?onglet=sortie");
    const cells = page.getByRole("tablist", { name: "Parcours de la sortie" }).getByRole("tab");
    await expect(cells).toHaveCount(4);
    for (const cell of await cells.all()) {
      const over = await cell.evaluate((button) => [...button.children].map((label) => {
        const range = document.createRange();
        range.selectNodeContents(label);
        const box = button.getBoundingClientRect();
        return Math.max(...[...range.getClientRects()].map((rect) => Math.max(rect.right - box.right, box.left - rect.left)));
      }));
      expect(Math.max(...over), (await cell.textContent()) ?? "").toBeLessThanOrEqual(0);
    }
  });
}
