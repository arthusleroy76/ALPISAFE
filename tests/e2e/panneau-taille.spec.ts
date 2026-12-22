import type { Page } from "@playwright/test";
import { expect, explorer, importTrack, openLayers, openMap, test } from "./support";

const panelBox = async (page: Page) => (await page.locator(".panel").boundingBox())!;
const panelWidth = async (page: Page) => Math.round((await panelBox(page)).width);
const separator = (page: Page) => page.getByRole("separator", { name: "Largeur du panneau" });

async function dragSeparator(page: Page, toX: number) {
  const box = (await separator(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(toX, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
}

/** Les paires d'éléments posés sur la carte qui se recouvrent, ou qui passent sous le panneau. */
const overlaps = (page: Page) =>
  page.evaluate(() => {
    const selectors = [".overlay-top > :first-child", ".overlay-top > :last-child", ".overlay-status .chip", ".overlay-camera", ".overlay-map-controls", ".overlay-center", ".weather-time-bar", ".maplibregl-ctrl-scale", ".maplibregl-ctrl-attrib"];
    const found = selectors.flatMap((selector) => {
      const element = document.querySelector(selector);
      const box = element?.getBoundingClientRect();
      return box && box.width && box.height ? [{ selector, box }] : [];
    });
    const edge = document.querySelector(".panel")!.getBoundingClientRect().right;
    const bad = found.filter(({ box }) => box.left < edge - 1 || box.right > innerWidth + 1).map(({ selector }) => `${selector} hors de la carte`);
    for (let i = 0; i < found.length; i += 1) for (let j = i + 1; j < found.length; j += 1) {
      const [a, b] = [found[i].box, found[j].box];
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) bad.push(`${found[i].selector} / ${found[j].selector}`);
    }
    return bad;
  });

test("par défaut, le panneau et la carte se partagent l'écran, sur tous les onglets", async ({ page }) => {
  await openMap(page);
  for (const tab of ["Trace", "Préparer", "Explorer", "Météo"]) {
    await page.getByRole("tab", { name: tab }).click();
    expect(await panelWidth(page), tab).toBe(640);
  }
  await expect(separator(page)).toHaveAttribute("aria-orientation", "vertical");
  await expect(separator(page)).toHaveAttribute("aria-valuenow", "640");
  await expect(separator(page)).toHaveAttribute("aria-valuemin", "360");
  await expect(separator(page)).toHaveAttribute("aria-valuemax", "912");
  await expect(separator(page)).toHaveCSS("cursor", "col-resize");
});

test("glisser, flèches et double-clic ; la carte reste la même, la largeur survit au rechargement", async ({ page }) => {
  await openMap(page);
  await page.locator(".map-area canvas").first().evaluate((canvas) => ((canvas as HTMLElement & { marque?: string }).marque = "meme"));
  await dragSeparator(page, 500);
  expect(Math.abs((await panelWidth(page)) - 500)).toBeLessThanOrEqual(3);
  expect(await page.evaluate(() => String(getSelection()))).toBe("");
  await dragSeparator(page, 40);
  expect(await panelWidth(page)).toBe(360);
  await dragSeparator(page, 1270);
  expect(await panelWidth(page)).toBe(912);
  await separator(page).focus();
  await page.keyboard.press("ArrowLeft");
  expect(await panelWidth(page)).toBe(880);
  await page.keyboard.press("ArrowRight");
  expect(await panelWidth(page)).toBe(912);
  await page.keyboard.press("Home");
  expect(await panelWidth(page)).toBe(360);
  await page.keyboard.press("ArrowRight");
  await expect(separator(page)).toHaveAttribute("aria-valuenow", "392");
  expect(await page.locator(".map-area canvas").first().evaluate((canvas) => (canvas as HTMLElement & { marque?: string }).marque)).toBe("meme");

  await page.reload({ waitUntil: "domcontentloaded" });
  // Dès le premier affichage, avant que l'application ne soit hydratée : aucun saut.
  expect(await panelWidth(page)).toBe(392);
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await separator(page).dblclick();
  expect(await panelWidth(page)).toBe(640);
  await page.reload();
  expect(await panelWidth(page)).toBe(640);
});

test("« Agrandir », « Masquer » et « Rouvrir » restent ; la largeur choisie revient", async ({ page }) => {
  await openMap(page);
  await dragSeparator(page, 500);
  const chosen = await panelWidth(page);
  await page.getByRole("button", { name: "Agrandir la carte" }).click();
  await expect(separator(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Revenir à la trace" }).click();
  expect(await panelWidth(page)).toBe(chosen);
  await page.getByRole("tab", { name: "Préparer" }).click();
  await page.getByRole("button", { name: "Masquer la carte" }).click();
  expect(await panelWidth(page)).toBe(1280);
  await expect(separator(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Rouvrir la carte" }).click();
  expect(await panelWidth(page)).toBe(chosen);
});

for (const [width, height] of [[1280, 800], [768, 1024]]) {
  test(`carte au plus étroit à ${width} pixels : rien ne se recouvre`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openMap(page);
    await importTrack(page, "montee-fictive.gpx");
    await openLayers(page, "Météo animée");
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await separator(page).focus();
    await page.keyboard.press("End");
    expect(width - (await panelWidth(page))).toBe(368);
    await expect(page.getByRole("group", { name: "Barre de temps" })).toBeVisible();
    await expect.poll(() => overlaps(page)).toEqual([]);
  });
}

test.describe("téléphone", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  /** Un vrai glissé au doigt : `touch-action` compte, ce que la souris ne vérifie pas. */
  async function swipeHandle(page: Page, dy: number) {
    const handle = (await page.locator(".sheet-handle").boundingBox())!;
    const [x, y] = [handle.x + handle.width / 2, handle.y + handle.height / 2];
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= 8; i += 1) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + (dy * i) / 8 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }

  test("la poignée se glisse pour régler la hauteur, gardée au rechargement ; les boutons restent", async ({ page }) => {
    await openMap(page);
    await expect(separator(page)).toHaveCount(0);
    const before = (await panelBox(page)).height;
    await swipeHandle(page, -50);
    await expect.poll(async () => Math.round((await panelBox(page)).height - before)).toBe(50);
    await expect(explorer(page)).toHaveAttribute("data-sheet", "half");
    await page.reload({ waitUntil: "domcontentloaded" });
    expect(Math.round((await panelBox(page)).height - before)).toBe(50);
    await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
    await swipeHandle(page, -500);
    await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
    await page.getByRole("button", { name: "Réduire le panneau" }).tap();
    await expect(explorer(page)).toHaveAttribute("data-sheet", "half");
    expect(Math.round((await panelBox(page)).height - before)).toBe(50);
    await swipeHandle(page, 400);
    await expect(explorer(page)).toHaveAttribute("data-sheet", "peek");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  // Un glissé vif lance un élan dans le navigateur, même sous `touch-action: none`. Sous Linux et Android,
  // l'appui qui arrête cet élan est absorbé : « Réduire » touché juste après ne répondait pas.
  test("un glissé vif de la poignée ne lance aucun élan qui absorberait l'appui suivant", async ({ page, browser }) => {
    await openMap(page);
    await browser.startTracing(page, { categories: ["input"] });
    await swipeHandle(page, -500);
    const trace = JSON.parse((await browser.stopTracing()).toString()) as { traceEvents: { args?: { type?: string } }[] };
    await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
    expect(trace.traceEvents.filter((event) => event.args?.type === "GestureFlingStart")).toEqual([]);
  });

  test("à la hauteur la plus grande, les commandes de la carte ne se recouvrent pas", async ({ page }) => {
    await openMap(page);
    await swipeHandle(page, -90);
    const bad = await page.evaluate(() => {
      const boxes = [".overlay-top > :first-child", ".overlay-top > :last-child", ".overlay-status .chip", ".overlay-camera", ".maplibregl-ctrl-scale", ".maplibregl-ctrl-attrib", ".overlay-center", ".panel"].flatMap((s) => {
        const b = document.querySelector(s)?.getBoundingClientRect();
        return b && b.width && b.height ? [{ s, b }] : [];
      });
      const out: string[] = [];
      for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) {
        const [a, c] = [boxes[i].b, boxes[j].b];
        if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1) out.push(`${boxes[i].s} / ${boxes[j].s}`);
      }
      return out;
    });
    expect(bad).toEqual([]);
  });
});

test("un simple clic sur la séparation garde le partage en proportion", async ({ page }) => {
  await openMap(page);
  await separator(page).click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(() => panelWidth(page)).toBe(720);
});

test("sur téléphone, un appui qui tremble sur « Agrandir le panneau » reste un appui", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openMap(page);
  await expect(explorer(page)).toHaveAttribute("data-sheet", "half");
  const box = (await page.getByRole("button", { name: "Agrandir le panneau" }).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 8);
  await page.mouse.up();
  await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
});
