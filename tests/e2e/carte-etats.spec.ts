import type { Page } from "@playwright/test";
import { choose, expect, expectSameFraming, explorer, goToStep, importTrack, openLayers, openMap, readCenter, test, openExplorer } from "./support";

const panelWidth = async (page: Page) => (await page.locator(".panel").boundingBox())?.width ?? 0;
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Paires visibles dont l'une est une commande de taille de la carte et dont les cadres se chevauchent de plus d'un pixel. */
const overlaps = (page: Page, selectors: string[], mine = selectors) =>
  page.evaluate(({ list, mine }) => {
    const boxes = list.flatMap((selector) => {
      const element = document.querySelector(selector);
      if (!element) return [];
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return right > left && bottom > top ? [{ selector, left, top, right, bottom }] : [];
    });
    return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => (mine.includes(a.selector) || mine.includes(b.selector)) && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1).map((b) => `${a.selector} × ${b.selector}`));
  }, { list: selectors, mine });

const openOuting = async (page: Page) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await expect(page.getByTestId("stat-distance")).toBeVisible();
  await page.getByRole("tab", { name: "Organisation" }).click();
  // Le panneau d'organisation se charge à la demande : on attend qu'il remplace « Chargement… ».
  await expect(page.locator(".stepbar")).toBeVisible();
};

test("trois états : même centre, zoom, mode et trace après agrandir, masquer et rouvrir", async ({ page }) => {
  // Carte 3D et deux attentes de cadrage : environ 50 s quand huit parcours tournent ensemble, au-delà de 60 s dans la suite complète.
  test.slow();
  await openOuting(page);
  await choose(page, "Vue en deux ou trois dimensions", "3D");
  await expect(explorer(page)).toHaveAttribute("data-mode", "3d");
  await expect(explorer(page)).toHaveAttribute("data-map", "side");
  await expect(explorer(page)).toHaveAttribute("data-reading", "");
  // Le même élément de carte tout du long : elle n'est jamais démontée.
  await page.locator(".map-area canvas").first().evaluate((canvas) => ((canvas as HTMLElement & { marque?: string }).marque = "meme"));
  await page.waitForTimeout(2500);
  const before = await readCenter(page);
  const prefs = await page.evaluate(() => localStorage.getItem("alpisafe:carte"));

  await button(page, "Agrandir la carte").click();
  await expect(explorer(page)).toHaveAttribute("data-map", "large");
  await expect(explorer(page)).toHaveAttribute("data-panel", "closed");
  await expect(page.locator(".panel")).toBeHidden();
  await expect(button(page, "Revenir à la préparation")).toBeFocused();
  await expectSameFraming(page, before);

  await button(page, "Revenir à la préparation").click();
  await expect(explorer(page)).toHaveAttribute("data-map", "side");
  await expect(page.locator(".panel")).toBeVisible();
  await expect(button(page, "Agrandir la carte")).toBeFocused();

  await button(page, "Masquer la carte").click();
  await expect(explorer(page)).toHaveAttribute("data-map", "hidden");
  await expect(button(page, "Rouvrir la carte")).toBeFocused();
  expect(await page.locator(".map-area").evaluate((element) => (element as HTMLElement).inert)).toBe(true);
  expect(Math.round(await panelWidth(page))).toBe(1280);

  await button(page, "Rouvrir la carte").click();
  await expect(explorer(page)).toHaveAttribute("data-map", "side");
  await expect(button(page, "Masquer la carte")).toBeFocused();
  expect(await page.locator(".map-area").evaluate((element) => (element as HTMLElement).inert)).toBe(false);

  await expectSameFraming(page, before);
  await expect(explorer(page)).toHaveAttribute("data-mode", "3d");
  expect(await page.evaluate(() => localStorage.getItem("alpisafe:carte"))).toBe(prefs);
  expect(await page.locator(".map-area canvas").first().evaluate((canvas) => (canvas as HTMLElement & { marque?: string }).marque)).toBe("meme");
  await page.getByRole("tab", { name: "Sortie" }).click();
  await expect(page.getByTestId("stat-distance")).toBeVisible();
});

test("panneau à gauche, carte à droite, alignés sous l'en-tête, à toutes les largeurs d'ordinateur", async ({ page }) => {
  await openMap(page);
  for (const [width, height] of [[1280, 800], [1024, 768], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    const panel = (await page.locator(".panel").boundingBox())!;
    const map = (await page.locator(".map-area").boundingBox())!;
    expect(Math.abs(panel.y - map.y), `${width}`).toBeLessThanOrEqual(1);
    expect(Math.abs(map.x - (panel.x + panel.width)), `${width}`).toBeLessThanOrEqual(1);
    expect(panel.width).toBeGreaterThanOrEqual(Math.min(360, width * 0.5));
    expect(panel.width).toBeLessThanOrEqual(600);
    expect(map.x + map.width).toBeLessThanOrEqual(width + 1);
    expect(map.y + map.height).toBeLessThanOrEqual(height + 1);
  }
});

test("les paragraphes d'un panneau large gardent une longueur de ligne lisible", async ({ page }) => {
  await openOuting(page);
  const widest = await page.locator(".panel-content p").evaluateAll((list) => Math.max(...list.map((p) => p.getBoundingClientRect().width / parseFloat(getComputedStyle(p).fontSize))));
  expect(widest).toBeLessThanOrEqual(76);
});

test("Équipe et Fiche masquent la carte par défaut ; la rouvrir vaut pour toutes les étapes", async ({ page }) => {
  await openOuting(page);
  await expect(explorer(page)).toHaveAttribute("data-map", "side");
  await goToStep(page, "Équipe");
  await expect(explorer(page)).toHaveAttribute("data-map", "hidden");
  await expect(button(page, "Rouvrir la carte")).toBeVisible();
  await button(page, "Rouvrir la carte").click();
  await expect(explorer(page)).toHaveAttribute("data-map", "side");
  await goToStep(page, "Fiche");
  await expect(explorer(page)).toHaveAttribute("data-map", "side");
  await expect(button(page, "Masquer la carte")).toBeVisible();
});

test("à la Fiche sans choix, la carte est masquée puis se rouvre au clavier", async ({ page }) => {
  await openOuting(page);
  await goToStep(page, "Fiche");
  await expect(explorer(page)).toHaveAttribute("data-map", "hidden");
  await button(page, "Rouvrir la carte").focus();
  await page.keyboard.press("Enter");
  await expect(explorer(page)).toHaveAttribute("data-map", "side");
  await expect(button(page, "Masquer la carte")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(explorer(page)).toHaveAttribute("data-map", "hidden");
  await expect(button(page, "Rouvrir la carte")).toBeFocused();
});

test("la position de lecture est rendue au retour de la carte agrandie et à l'onglet", async ({ page }) => {
  await openOuting(page);
  await goToStep(page, "Itinéraire");
  const content = page.locator(".panel-content");
  const room = await content.evaluate((element) => element.scrollHeight - element.clientHeight);
  expect(room).toBeGreaterThan(120);
  await content.evaluate((element) => { element.scrollTop = 120; });
  await expect.poll(() => content.evaluate((element) => element.scrollTop)).toBe(120);
  await page.waitForTimeout(150);
  await button(page, "Agrandir la carte").click();
  await button(page, "Revenir à la préparation").click();
  await expect.poll(() => content.evaluate((element) => Math.round(element.scrollTop))).toBe(120);
  // Une autre vue commence en haut, et la première garde sa place.
  await openExplorer(page);
  expect(await content.evaluate((element) => element.scrollTop)).toBe(0);
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect.poll(() => content.evaluate((element) => Math.round(element.scrollTop))).toBe(120);
  await goToStep(page, "Conditions");
  expect(await content.evaluate((element) => element.scrollTop)).toBe(0);
});

for (const [width, height] of [[1280, 800], [1024, 768], [768, 1024]]) {
  test(`aucun chevauchement des commandes de la carte à ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openMap(page);
    await openLayers(page, "Météo animée");
    await page.getByRole("radio", { name: /Pluie sur 1 h/ }).check();
    await page.getByRole("tab", { name: "Organisation" }).click();
    await expect(page.getByRole("group", { name: "Barre de temps" })).toBeVisible();
    const selectors = [".overlay-panel-toggle", '[data-map-control="hide"]', ".map-window-grip", ".map-window-resize", ".overlay-center", ".maplibregl-ctrl-scale", ".maplibregl-ctrl-attrib", ".weather-time-bar", ".overlay-camera"];
    await expect.poll(() => overlaps(page, selectors)).toEqual([]);
    // Tout reste dans la fenêtre.
    expect(await page.evaluate((list) => {
      const win = document.querySelector(".map-area")!.getBoundingClientRect();
      return list.filter((selector) => {
        const box = document.querySelector(selector)?.getBoundingClientRect();
        return box && box.width > 0 && (box.left < win.left - 1 || box.right > win.right + 1 || box.top < win.top - 1 || box.bottom > win.bottom + 1);
      });
    }, selectors)).toEqual([]);
    for (const selector of [".overlay-panel-toggle", '[data-map-control="hide"]']) expect((await page.locator(selector).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await button(page, "Agrandir la carte").click();
    await expect.poll(() => overlaps(page, selectors, [".overlay-panel-toggle", '[data-map-control="hide"]'])).toEqual([]);
  });
}

test.describe("mouvement réduit", () => {
  test.use({ reducedMotion: "reduce" });
  test("les états changent sans aucune animation de largeur", async ({ page }) => {
    await openOuting(page);
    await button(page, "Masquer la carte").click();
    await expect.poll(async () => Math.round(await panelWidth(page))).toBe(1280);
    // Les animations ramenées à 0,01 ms peuvent encore figurer dans la liste un instant : seules comptent celles qui durent.
    expect(await page.evaluate(() => document.getAnimations().filter((a) => Number(a.effect?.getComputedTiming().duration) > 1).length)).toBe(0);
    await button(page, "Rouvrir la carte").click();
    // Carte rouverte à côté : le panneau de travail reprend 40 % de la largeur, d'un coup.
    await expect.poll(async () => Math.round(await panelWidth(page))).toBe(512);
    await button(page, "Agrandir la carte").click();
    await expect(page.locator(".panel")).toBeHidden();
    // La règle « réduire les animations » ramène toute transition à 0,01 ms : rien ne glisse ni ne s'élargit.
    const moving = await page.evaluate(() => document.getAnimations().filter((a) => Number(a.effect?.getComputedTiming().duration) > 1).map((a) => String((a as CSSTransition).transitionProperty ?? a.id)));
    expect(moving).toEqual([]);
  });
});

test("carte agrandie : l'alerte de la sortie reste lisible, et « Voir le détail » ramène à elle", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Objectif");
  await page.getByLabel("Date de départ").fill("2031-01-12");
  await goToStep(page, "Conditions");
  const strip = page.getByRole("group", { name: "Alertes de la sortie" });
  await page.getByRole("button", { name: "Agrandir la carte" }).click();
  // Rien n'a été demandé : le bandeau ne prétend rien.
  await expect(strip).toHaveCount(0);
  await page.getByRole("button", { name: "Revenir à la préparation" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await page.getByRole("button", { name: "Demander la prévision" }).click();
  await expect(page.getByTestId("weather-alerts")).toContainText("hors de la prévision");
  await page.getByRole("button", { name: "Agrandir la carte" }).click();
  await expect(strip).toContainText("hors de la prévision");
  await strip.getByRole("button", { name: "Voir le détail" }).click();
  await expect(page.getByTestId("weather-alerts")).toBeFocused();
  await expect(page.getByTestId("weather-alerts")).toBeInViewport();
});
