import type { Page } from "@playwright/test";
import { expect, explorer, openMap, test } from "./support";

const panelBox = async (page: Page) => (await page.locator(".panel").boundingBox())!;
/** Le premier écran ouvre le panneau en grand (la recherche d'abord) ; ces essais partent de la mi-hauteur. */
async function openHalf(page: Page, tap = true) {
  await openMap(page);
  await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
  const reduce = page.getByRole("button", { name: "Réduire le panneau" });
  await (tap ? reduce.tap() : reduce.click());
  await expect(explorer(page)).toHaveAttribute("data-sheet", "half");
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
    await openHalf(page);
    await expect(page.getByRole("separator", { name: "Largeur du panneau" })).toHaveCount(0);
    const before = (await panelBox(page)).height;
    await swipeHandle(page, -25);
    await expect.poll(async () => Math.round((await panelBox(page)).height - before)).toBe(25);
    await expect(explorer(page)).toHaveAttribute("data-sheet", "half");
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
    await page.getByRole("button", { name: "Réduire le panneau" }).tap();
    await expect(explorer(page)).toHaveAttribute("data-sheet", "half");
    expect(Math.round((await panelBox(page)).height - before)).toBe(25);
    await swipeHandle(page, -500);
    await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
    await page.getByRole("button", { name: "Réduire le panneau" }).tap();
    await expect(explorer(page)).toHaveAttribute("data-sheet", "half");
    expect(Math.round((await panelBox(page)).height - before)).toBe(25);
    await swipeHandle(page, 400);
    await expect(explorer(page)).toHaveAttribute("data-sheet", "peek");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  // Un glissé vif lance un élan dans le navigateur, même sous `touch-action: none`. Sous Linux et Android,
  // l'appui qui arrête cet élan est absorbé : « Réduire » touché juste après ne répondait pas.
  test("un glissé vif de la poignée ne lance aucun élan qui absorberait l'appui suivant", async ({ page, browser }) => {
    await openHalf(page);
    await browser.startTracing(page, { categories: ["input"] });
    await swipeHandle(page, -500);
    const trace = JSON.parse((await browser.stopTracing()).toString()) as { traceEvents: { args?: { type?: string } }[] };
    await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
    expect(trace.traceEvents.filter((event) => event.args?.type === "GestureFlingStart")).toEqual([]);
  });

  test("à la hauteur la plus grande, les commandes de la carte ne se recouvrent pas", async ({ page }) => {
    await openHalf(page);
    await swipeHandle(page, -90);
    const bad = await page.evaluate(() => {
      const boxes = [".overlay-top > :first-child", ".overlay-status .chip", ".overlay-camera", ".maplibregl-ctrl-scale", ".maplibregl-ctrl-attrib", ".overlay-center", ".panel"].flatMap((s) => {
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

test("sur téléphone, un appui qui tremble sur « Agrandir le panneau » reste un appui", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openHalf(page, false);
  const box = (await page.getByRole("button", { name: "Agrandir le panneau" }).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 8);
  await page.mouse.up();
  await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
});
