import { openHome, turn } from "./home-support";
import { expect, test } from "./support";

test("sur téléphone : trois entrées, aucune barre horizontale, commandes assez grandes", async ({ page }) => {
  await openHome(page);
  for (const name of ["Explorer les Alpes", "Préparer une sortie", "Acheter ou vendre du matériel"]) {
    await expect(page.getByRole("heading", { name })).toBeVisible();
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
  const swipe = (gesture: { x: number; y: number; xDistance?: number; yDistance?: number }) =>
    session.send("Input.synthesizeScrollGesture", { ...gesture, gestureSourceType: "touch", speed: 900 });

  await swipe({ x: 330, y: 180, xDistance: -220 });
  await expect.poll(() => turn(page)).not.toBe(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // Relevé joint à l'échec : sur la machine de la CI, le défilement n'a pas lieu et il faut en voir la raison.
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { gestes: seen });
    for (const type of ["touchstart", "touchmove", "touchend", "touchcancel", "pointercancel", "scroll"]) {
      window.addEventListener(type, (event) => seen.push(`${type}${event.defaultPrevented ? " (bloqué)" : ""}`), { passive: true });
    }
  });
  const report = () =>
    page.evaluate(() => {
      const seen = (window as unknown as { gestes: string[] }).gestes;
      const hit = document.elementFromPoint(200, 520);
      return {
        y: window.scrollY,
        aDefiler: document.documentElement.scrollHeight - window.innerHeight,
        cible: `${hit?.tagName} ${hit?.getAttribute("class")}`,
        gestes: Object.entries(seen.reduce<Record<string, number>>((count, type) => ({ ...count, [type]: (count[type] ?? 0) + 1 }), {})),
      };
    });

  // Sous Linux sans carte graphique, un balayage de synthèse peut ne défiler qu'en partie : on le répète.
  await expect(async () => {
    await swipe({ x: 200, y: 520, yDistance: -320 });
    const state = await report();
    expect(state.y, JSON.stringify(state)).toBeGreaterThan(150);
  }).toPass({ timeout: 30_000 });
});
