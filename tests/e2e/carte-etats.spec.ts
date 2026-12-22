import type { Page } from "@playwright/test";
import { choose, expect, expectSameFraming, explorer, goToStep, importTrack, openLayers, openMap, readCenter, test } from "./support";

const panelWidth = async (page: Page) => (await page.locator(".panel").boundingBox())?.width ?? 0;
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const windowBox = (page: Page) => page.locator(".map-area").boundingBox();
const grip = (page: Page) => page.getByRole("button", { name: "Déplacer la carte" });
const resizer = (page: Page) => page.getByRole("button", { name: "Redimensionner la carte" });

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
  await page.getByRole("tab", { name: "Préparer" }).click();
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
  await page.getByRole("tab", { name: "Trace" }).click();
  await expect(page.getByTestId("stat-distance")).toBeVisible();
});

test("le panneau prend toute la largeur ; la carte est une fenêtre en bas à droite, au-dessus", async ({ page }) => {
  await openMap(page);
  await expect(explorer(page)).not.toHaveAttribute("data-reading", "");
  for (const tab of ["Trace", "Préparer", "Explorer", "Météo"]) {
    await page.getByRole("tab", { name: tab }).click();
    expect(Math.round(await panelWidth(page)), tab).toBe(1280);
  }
  const box = (await windowBox(page))!;
  expect(box.width).toBeGreaterThanOrEqual(280);
  expect(Math.abs(box.width - 384)).toBeLessThanOrEqual(2);
  expect(Math.abs(box.x + box.width - 1264)).toBeLessThanOrEqual(2);
  expect(Math.abs(box.y + box.height - 784)).toBeLessThanOrEqual(2);
  // Au-dessus du panneau : le point du centre de la fenêtre lui appartient.
  expect(await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest(".map-area"), { x: box.x + box.width / 2, y: box.y + box.height / 2 })).toBe(true);
  await expect(page.locator(".map-window-bar")).toContainText("Carte");
  for (const [width, height] of [[1024, 768], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    expect(Math.round(await panelWidth(page))).toBe(width);
    await expect.poll(async () => { const b = (await windowBox(page))!; return b.x + b.width; }).toBeLessThanOrEqual(width + 1);
    const small = (await windowBox(page))!;
    expect(small.width).toBeGreaterThanOrEqual(280);
    expect(small.height).toBeGreaterThanOrEqual(220);
    expect(small.x + small.width).toBeLessThanOrEqual(width + 1);
    expect(small.y + small.height).toBeLessThanOrEqual(height + 1);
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
  await page.getByRole("tab", { name: "Explorer" }).click();
  expect(await content.evaluate((element) => element.scrollTop)).toBe(0);
  await page.getByRole("tab", { name: "Préparer" }).click();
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
    await page.getByRole("tab", { name: "Préparer" }).click();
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
    await expect.poll(async () => Math.round(await panelWidth(page))).toBe(1280);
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
  await page.getByRole("tab", { name: "Préparer" }).click();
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

test.describe("fenêtre de carte", () => {
  const near = (value: number, expected: number, tolerance = 3) => expect(Math.abs(value - expected), `${value} ≈ ${expected}`).toBeLessThanOrEqual(tolerance);

  test("la barre se glisse à la souris ; la carte reste la même, centre et zoom gardés", async ({ page }) => {
    await openMap(page);
    await page.locator(".map-area canvas").first().evaluate((canvas) => ((canvas as HTMLElement & { marque?: string }).marque = "meme"));
    const before = await readCenter(page);
    const start = (await windowBox(page))!;
    const bar = (await grip(page).boundingBox())!;
    expect(bar.height).toBeGreaterThanOrEqual(44);
    await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2);
    await page.mouse.down();
    await page.mouse.move(bar.x + bar.width / 2 - 300, bar.y + bar.height / 2 - 200, { steps: 8 });
    await page.mouse.up();
    const moved = (await windowBox(page))!;
    near(moved.x, start.x - 300);
    near(moved.y, start.y - 200);
    near(moved.width, start.width, 1);
    await expectSameFraming(page, before);
    expect(await page.locator(".map-area canvas").first().evaluate((canvas) => (canvas as HTMLElement & { marque?: string }).marque)).toBe("meme");
    // Jusqu'au bord de l'écran, jamais au-delà.
    await page.mouse.move(moved.x + 100, moved.y + 20);
    await page.mouse.down();
    await page.mouse.move(-500, -500, { steps: 6 });
    await page.mouse.up();
    const corner = (await windowBox(page))!;
    expect(corner.x).toBeGreaterThanOrEqual(0);
    expect(corner.y).toBeGreaterThanOrEqual(await page.locator(".site-header").evaluate((header) => header.getBoundingClientRect().bottom) - 1);
  });

  test("au clavier : flèches de 24 px, Maj de 96 px, redimensionnement par la poignée du coin", async ({ page }) => {
    await openMap(page);
    const before = await readCenter(page);
    const start = (await windowBox(page))!;
    await grip(page).focus();
    await page.keyboard.press("ArrowLeft");
    await expect.poll(async () => Math.round((await windowBox(page))!.x)).toBe(Math.round(start.x - 24));
    await page.keyboard.press("Shift+ArrowUp");
    await expect.poll(async () => Math.round((await windowBox(page))!.y)).toBe(Math.round(start.y - 96));
    await expect(grip(page)).toBeFocused();
    // Elle ne sort jamais : à droite, elle est déjà près du bord.
    for (let i = 0; i < 4; i += 1) await page.keyboard.press("Shift+ArrowRight");
    near((await windowBox(page))!.x + (await windowBox(page))!.width, 1280, 1);

    const sized = (await windowBox(page))!;
    expect((await resizer(page).boundingBox())!.width).toBeGreaterThanOrEqual(44);
    await resizer(page).focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowUp");
    await expect.poll(async () => Math.round((await windowBox(page))!.width)).toBe(Math.round(sized.width + 24));
    near((await windowBox(page))!.height, sized.height + 24, 1);
    for (let i = 0; i < 40; i += 1) await page.keyboard.press("ArrowRight");
    await expect.poll(async () => Math.round((await windowBox(page))!.width)).toBe(280);
    await expect(resizer(page)).toBeFocused();
    await expectSameFraming(page, before);
  });

  test("la fenêtre reste dans l'écran quand la fenêtre du navigateur rétrécit", async ({ page }) => {
    await openMap(page);
    await page.setViewportSize({ width: 1000, height: 700 });
    await grip(page).focus();
    for (let i = 0; i < 6; i += 1) await page.keyboard.press("Shift+ArrowLeft");
    await page.setViewportSize({ width: 800, height: 600 });
    await page.setViewportSize({ width: 768, height: 560 });
    await expect.poll(async () => { const b = (await windowBox(page))!; return b.y + b.height; }).toBeLessThanOrEqual(561);
    const box = (await windowBox(page))!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(768 + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(560 + 1);
    expect(box.width).toBeGreaterThanOrEqual(280);
  });

  test("position et taille gardées après rechargement", async ({ page }) => {
    await openMap(page);
    await grip(page).focus();
    await page.keyboard.press("Shift+ArrowLeft");
    await page.keyboard.press("Shift+ArrowUp");
    await resizer(page).focus();
    await page.keyboard.press("ArrowLeft");
    const saved = (await windowBox(page))!;
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("alpisafe:carte")!).float)).toBeTruthy();
    await page.reload();
    await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
    const after = (await windowBox(page))!;
    for (const key of ["x", "y", "width", "height"] as const) near(after[key], saved[key], 2);
  });

  test("réduire les animations : la fenêtre se déplace sans transition", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openMap(page);
    await grip(page).focus();
    await page.keyboard.press("ArrowLeft");
    expect(await page.evaluate(() => document.getAnimations().filter((a) => Number(a.effect?.getComputedTiming().duration) > 1).length)).toBe(0);
  });
});
