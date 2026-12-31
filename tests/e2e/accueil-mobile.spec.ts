import { ACTIONS, openHome, turn } from "./home-support";
import { expect, test } from "./support";

test("sur téléphone : toutes les fonctions, aucune barre horizontale, commandes assez grandes", async ({ page }) => {
  await openHome(page);
  for (const [name] of ACTIONS) {
    const link = page.locator(".actions").getByRole("link", { name, exact: true });
    await expect(link).toBeVisible();
    expect((await link.boundingBox())!.height, name).toBeGreaterThanOrEqual(44);
  }
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  await expect(page.locator(".hero-credit")).toBeInViewport();
  // Un décor qui dépasse élargirait toute la page sur téléphone et pousserait la source hors de l'écran.
  expect(await page.evaluate(() => window.innerWidth)).toBe(page.viewportSize()!.width);
  for (const button of await page.getByRole("button", { name: /Tourner le relief/ }).all()) {
    const size = (await button.boundingBox())!;
    expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("au doigt : le balayage vertical fait défiler, le balayage horizontal tourne le relief", async ({ page }) => {
  await openHome(page);
  const session = await page.context().newCDPSession(page);
  /**
   * Doigt posé, déplacé pas à pas puis levé. Chaque pas attend le précédent : sur une machine sans carte
   * graphique, le geste de synthèse de Chromium (`synthesizeScrollGesture`) se réduisait à un simple appui.
   */
  const swipe = async (from: { x: number; y: number }, move: { x?: number; y?: number }, steps = 12) => {
    const send = (type: "touchStart" | "touchMove" | "touchEnd", point?: { x: number; y: number }) =>
      session.send("Input.dispatchTouchEvent", { type, touchPoints: point ? [point] : [] });
    await send("touchStart", from);
    for (let i = 1; i <= steps; i += 1) {
      await send("touchMove", { x: from.x + ((move.x ?? 0) * i) / steps, y: from.y + ((move.y ?? 0) * i) / steps });
    }
    await send("touchEnd");
  };

  await swipe({ x: 330, y: 220 }, { x: -220 });
  await expect.poll(() => turn(page)).not.toBe(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await swipe({ x: 200, y: 520 }, { y: -320 });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(150);
});

test("sur téléphone couché, la source du relief ne recouvre ni l'accroche ni sa traduction", async ({ page }) => {
  await page.setViewportSize({ width: 812, height: 375 });
  await openHome(page);
  const credit = (await page.locator(".hero-credit").boundingBox())!;
  for (const selector of ["h1", ".traduction"]) {
    const box = (await page.locator(selector).boundingBox())!;
    expect(box.y + box.height, selector).toBeLessThanOrEqual(credit.y);
  }
});
