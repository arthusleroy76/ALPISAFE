import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { drawCalls, openHome, scene, threadDrawn, threadGap, turn, watchDraws, withoutWebgl } from "./home-support";
import { expect, openMap, test } from "./support";

const ENTRIES = ["Explorer les Alpes", "Préparer une sortie", "Acheter ou vendre du matériel"];
const progress = async (page: Page) => Number(await scene(page).getAttribute("data-progress"));
const scrollTop = (page: Page) => page.evaluate(() => window.scrollY);

test("le relief 3D s'affiche avec sa source, sa mise en garde et les trois entrées", async ({ page }) => {
  await openHome(page);
  await expect(page.locator(".scene-3d canvas")).toBeVisible();
  const credit = page.locator(".hero-credit");
  await expect(credit).toBeInViewport();
  await expect(credit).toContainText("pas un itinéraire");
  await expect(credit.getByRole("link", { name: /Mapterhorn/ })).toHaveAttribute("href", "https://mapterhorn.com/attribution");
  for (const name of ENTRIES) await expect(page.getByRole("heading", { name })).toBeInViewport();
});

test("la molette fait défiler la page, la caméra avance et le fil suit la lecture", async ({ page }) => {
  await openHome(page);
  expect(await progress(page)).toBe(0);
  expect(await threadDrawn(page)).toBe(0);
  await page.mouse.move(640, 400);
  await page.mouse.wheel(0, 400);
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(300);
  await expect.poll(() => progress(page)).toBeGreaterThan(0.2);

  await page.getByRole("heading", { name: "Partager avec tes proches" }).scrollIntoViewIfNeeded();
  await expect.poll(() => threadDrawn(page)).toBeGreaterThan(0.3);
  const halfway = await threadDrawn(page);
  expect(halfway).toBeLessThan(1);

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => threadDrawn(page)).toBe(1);
  expect(await progress(page)).toBe(1);

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => threadDrawn(page)).toBe(0);
  await expect.poll(() => progress(page)).toBe(0);
});

test("la tête du fil reste à l'écran pendant la lecture", async ({ page }) => {
  await openHome(page);
  await page.getByRole("heading", { name: "Préparer avec ta trace" }).scrollIntoViewIfNeeded();
  await expect.poll(() => threadDrawn(page)).toBeGreaterThan(0.05);
  await expect(page.locator(".fil-tete")).toBeInViewport();
});

test("le relief se tourne au clavier et en glissant, sans faire défiler", async ({ page }) => {
  await openHome(page);
  const right = page.getByRole("button", { name: "Tourner le relief vers la droite" });
  const left = page.getByRole("button", { name: "Tourner le relief vers la gauche" });
  await right.focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => turn(page)).toBeGreaterThan(0);
  await left.press("Enter");
  await left.press("Enter");
  await expect.poll(() => turn(page)).toBeLessThan(0);

  const before = await turn(page);
  await page.mouse.move(1150, 160);
  await page.mouse.down();
  await page.mouse.move(850, 170, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => turn(page)).not.toBe(before);
  expect(await scrollTop(page)).toBe(0);
});

test("le rendu s'arrête hors écran et dans un onglet masqué", async ({ page }) => {
  await watchDraws(page);
  await openHome(page);
  await expect(scene(page)).toHaveAttribute("data-rendering", "active");
  const start = await drawCalls(page);
  await expect.poll(() => drawCalls(page)).toBeGreaterThan(start);

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(scene(page)).toHaveAttribute("data-rendering", "paused");
  const offscreen = await drawCalls(page);
  await page.waitForTimeout(600);
  expect(await drawCalls(page)).toBe(offscreen);

  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(scene(page)).toHaveAttribute("data-rendering", "active");
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(scene(page)).toHaveAttribute("data-rendering", "paused");
  const hidden = await drawCalls(page);
  await page.waitForTimeout(600);
  expect(await drawCalls(page)).toBe(hidden);
});

test("« réduire les animations » : scène fixe et fil complet", async ({ page }) => {
  await watchDraws(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/fr");
  await expect(scene(page)).toHaveAttribute("data-scene", "static", { timeout: 30_000 });
  await expect.poll(() => threadDrawn(page)).toBe(1);
  await expect(page.getByRole("button", { name: /Tourner le relief/ })).toHaveCount(0);
  await expect.poll(() => drawCalls(page)).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  const drawn = await drawCalls(page);

  await page.mouse.move(640, 400);
  await page.mouse.wheel(0, 500);
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(300);
  await page.waitForTimeout(600);
  expect(await progress(page)).toBe(0);
  expect(await drawCalls(page)).toBe(drawn);
});

test("sans WebGL : courbes de niveau, fil fixe et tout le contenu", async ({ page }) => {
  await withoutWebgl(page);
  await page.goto("/fr");
  await expect(scene(page)).toHaveAttribute("data-scene", "fallback");
  await expect(page.locator(".hero-art")).toBeVisible();
  await expect(page.locator(".hero-thread")).toBeVisible();
  await expect(page.locator(".scene-3d canvas")).toHaveCount(0);
  await expect.poll(() => threadDrawn(page)).toBe(1);
  await expect(page.getByRole("button", { name: /Tourner le relief/ })).toHaveCount(0);
  for (const name of ENTRIES) await expect(page.getByRole("heading", { name })).toBeInViewport();
  // Un seul fil : celui de la page reprend là où s'arrête celui des courbes de niveau.
  await expect.poll(() => threadGap(page)).toBeLessThan(3);
});

test("si le contexte graphique est perdu, les courbes de niveau reviennent", async ({ page }) => {
  await openHome(page);
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(".scene-3d canvas")!;
    canvas.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext();
  });
  await expect(scene(page)).toHaveAttribute("data-scene", "fallback");
  await expect(page.locator(".hero-art")).toBeVisible();
});

test.describe("sans JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("texte, étapes, trois entrées et fil fixe", async ({ page }) => {
    await page.goto("/fr");
    for (const name of [...ENTRIES, "Explorer en 2D et en 3D", "Préparer avec ta trace", "Partager avec tes proches", "Vendre et acheter entre pratiquants", "Ce qu’AlpiSafe ne fait pas"]) {
      await expect(page.getByRole("heading", { name })).toBeVisible();
    }
    await expect(page.locator(".hero-thread")).toBeVisible();
    await expect(page.locator(".hero-credit")).toContainText("pas un itinéraire");
    expect(await page.locator(".recit").evaluate((el) => getComputedStyle(el, "::before").content)).not.toBe("none");
  });
});

test("les étapes disent ce qui existe, sans faux bouton", async ({ page }) => {
  await page.goto("/fr");
  for (const [name, status] of [["Explorer en 2D et en 3D", "Disponible"], ["Préparer avec ta trace", "En partie disponible"], ["Partager avec tes proches", "En préparation"], ["Vendre et acheter entre pratiquants", "En préparation"]]) {
    const step = page.locator(".etape", { has: page.getByRole("heading", { name }) });
    await expect(step.locator(".statut")).toHaveText(status);
    await expect(step.getByRole("button")).toHaveCount(0);
    await expect(step.getByRole("link")).toHaveCount(status === "En préparation" ? 0 : 1);
  }
});

test("Three.js n'est téléchargé que sur l'accueil", async ({ page }) => {
  const scripts: Promise<string>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") scripts.push(response.text().catch(() => ""));
  });
  const hasThree = async () => (await Promise.all(scripts)).some((body) => body.includes("__THREE_DEVTOOLS__"));
  await openMap(page);
  expect(await hasThree()).toBe(false);
  await openHome(page);
  expect(await hasThree()).toBe(true);
});

test("revenir sur l'accueil après la carte relance la scène", async ({ page }) => {
  await openHome(page);
  await page.getByRole("link", { name: "Ouvrir la carte" }).click();
  await expect(page).toHaveURL(/\/fr\/carte$/);
  await page.getByRole("link", { name: "AlpiSafe" }).click();
  await expect(scene(page)).toHaveAttribute("data-scene", "ready", { timeout: 30_000 });
  await expect(page.locator(".scene-3d canvas")).toHaveCount(1);
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`accessibilité du relief (${colorScheme === "light" ? "clair" : "sombre"})`, () => {
    test.use({ colorScheme });
    test("en haut et en bas de page", async ({ page }) => {
      await openHome(page);
      for (const position of ["top", "bottom"]) {
        if (position === "bottom") await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
      }
    });
  });
}
