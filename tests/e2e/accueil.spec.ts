import AxeBuilder from "@axe-core/playwright";
import { chromium, type Page } from "@playwright/test";
import { background, drawCalls, openHome, pixels, progress, scene, scrollTo, turn, watchDraws, withoutWebgl } from "./home-support";
import { expect, openMap, test } from "./support";

/** Les quatre lignes numérotées, sous le fil. */
const LINES = ["Explorer les Alpes", "Préparer une sortie", "Météo et avalanche", "Matériel"];
const STEPS = ["Explorer en 2D et en 3D", "Préparer avec ta trace", "Partager avec tes proches", "Vendre et acheter entre pratiquants"];
const scrollTop = (page: Page) => page.evaluate(() => window.scrollY);
const dot = async (page: Page) => ((await scene(page).getAttribute("data-dot")) ?? "").split(",").map(Number);
const force = (page: Page, nth: number) => page.locator("h1 .lettre").nth(nth).evaluate((el) => Number(getComputedStyle(el).getPropertyValue("--f") || 0));

test.describe("fond noir", () => {
  test.use({ colorScheme: "light" });
  test("l'accueil est noir même en thème clair, sans bouton de thème ; la carte garde le sien", async ({ page }) => {
    await page.goto("/fr");
    expect(await background(page, "body")).toBe("rgb(0, 0, 0)");
    await expect(page.locator(".theme-toggle")).toBeHidden();
    await page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: "Carte", exact: true }).click();
    await expect(page).toHaveURL(/\/fr\/carte$/);
    await expect(page.locator(".theme-toggle")).toBeVisible();
    expect(await background(page, "body")).not.toBe("rgb(0, 0, 0)");
  });
});

test("le relief 3D s'affiche en plein écran avec sa source, sa mise en garde, l'accroche et l'accès à la carte", async ({ page }) => {
  await openHome(page);
  const canvas = page.locator(".scene-3d canvas");
  await expect(canvas).toBeVisible();
  expect((await canvas.boundingBox())!.height).toBeGreaterThanOrEqual(799);
  const credit = page.locator(".hero-credit");
  await expect(credit).toBeInViewport();
  await expect(credit).toContainText("pas un itinéraire");
  await expect(credit.getByRole("link", { name: /Mapterhorn/ })).toHaveAttribute("href", "https://mapterhorn.com/attribution");
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  await expect(page.getByRole("link", { name: "Ouvrir la carte" })).toBeInViewport();
});

test("le point rouge avance à chaque cran de molette, du sommet au bout du fil, et reste à l'écran", async ({ page }) => {
  await openHome(page);
  expect(await progress(page)).toBeLessThanOrEqual(0.05);
  await page.mouse.move(900, 400);
  let previous = await progress(page);
  for (let i = 0; i < 6; i += 1) {
    const before = await scrollTop(page);
    await page.mouse.wheel(0, 300);
    await expect.poll(() => scrollTop(page)).toBeGreaterThan(before);
    await expect.poll(() => progress(page)).toBeGreaterThan(previous);
    previous = await progress(page);
  }
  for (const name of STEPS) {
    await page.getByRole("heading", { name }).evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect.poll(async () => {
      const [x, y] = await dot(page);
      return x > 0 && x < 1 && y > 0 && y < 1;
    }, { message: `point visible sur « ${name} »` }).toBe(true);
  }
  await scrollTo(page, "bottom");
  await expect.poll(() => progress(page)).toBe(1);
  await scrollTo(page, "top");
  await expect.poll(() => progress(page)).toBeLessThanOrEqual(0.05);
});

async function expectDrawn(page: Page) {
  await openHome(page);
  await page.waitForTimeout(1500);
  const [x, y] = await dot(page);
  const around = await pixels(page, { x: x * 1280 - 14, y: y * 800 - 14, width: 28, height: 28 });
  expect(around.some(([r, g, b]) => r > 200 && r > g + 30 && r > b + 30)).toBe(true);
  // Une bande du relief, à droite du titre : des pentes éclairées et des courbes, ni aplat noir ni voile uni
  // (en plein jour presque tout est éclairé : c'est l'écart entre ombres et sommets qui prouve le relief).
  const slopes = await pixels(page, { x: 760, y: 260, width: 480, height: 260 });
  const lit = slopes.filter(([r, g, b]) => r + g + b > 45).length / slopes.length;
  expect(lit).toBeGreaterThan(0.15);
  const tones = slopes.map(([r, g, b]) => r + g + b).sort((one, other) => one - other);
  const tone = (share: number) => tones[Math.floor(share * (tones.length - 1))];
  expect(tone(0.95) - tone(0.05)).toBeGreaterThan(100);
}

test("le relief et le point rouge sont réellement dessinés", async ({ page }) => {
  await expectDrawn(page);
});

test("sur la puce graphique d'un Mac, le relief se dessine aussi", async ({ baseURL }) => {
  // Le rendu logiciel tolère des calculs qu'une vraie puce refuse (écran entièrement noir).
  test.skip(process.platform !== "darwin", "puce graphique réelle : vérifiée sur Mac");
  const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
  try {
    await expectDrawn(await browser.newPage({ baseURL, viewport: { width: 1280, height: 800 }, locale: "fr-FR" }));
  } finally {
    await browser.close();
  }
});

test("les lettres du titre répondent à la souris, puis se reposent", async ({ page }) => {
  await openHome(page);
  const letter = page.locator("h1 .lettre").nth(1);
  await expect(page.locator("h1 .kinetic-mot").first()).toBeVisible();
  await page.waitForTimeout(1500);
  const box = (await letter.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
  await expect.poll(() => force(page, 1)).toBeGreaterThan(0.5);
  expect(await force(page, 25)).toBeLessThan(0.05);
  await page.mouse.move(1200, 780, { steps: 4 });
  await expect.poll(() => force(page, 1)).toBeLessThan(0.05);
});

test("les étapes apparaissent quand on les lit", async ({ page }) => {
  await openHome(page);
  const card = page.locator(".etape").nth(2).locator(".carte");
  await expect(card).not.toHaveAttribute("data-vu");
  await card.scrollIntoViewIfNeeded();
  await expect(card).toHaveAttribute("data-vu", "");
  await expect(card).toHaveCSS("opacity", "1");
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
  // Au milieu du relief, entre la phrase d'appui (en haut à droite) et le titre (en bas).
  await page.mouse.move(820, 330);
  await page.mouse.down();
  await page.mouse.move(520, 340, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => turn(page)).not.toBe(before);
  expect(await scrollTop(page)).toBe(0);
});

test("le rendu s'arrête dans un onglet masqué", async ({ page }) => {
  await watchDraws(page);
  await openHome(page);
  await expect(scene(page)).toHaveAttribute("data-rendering", "active");
  const start = await drawCalls(page);
  await expect.poll(() => drawCalls(page)).toBeGreaterThan(start);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(scene(page)).toHaveAttribute("data-rendering", "paused");
  const hidden = await drawCalls(page);
  await page.waitForTimeout(600);
  expect(await drawCalls(page)).toBe(hidden);
});

test("« réduire les animations » : scène fixe, fil complet, aucune lettre animée", async ({ page }) => {
  await watchDraws(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/fr");
  await expect(scene(page)).toHaveAttribute("data-scene", "static", { timeout: 30_000 });
  await expect.poll(() => progress(page)).toBe(1);
  await expect(scene(page)).not.toHaveAttribute("data-anime");
  await expect(page.getByRole("button", { name: /Tourner le relief/ })).toHaveCount(0);
  await expect.poll(() => drawCalls(page)).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  const drawn = await drawCalls(page);

  const box = (await page.locator("h1 .lettre").nth(1).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
  await page.mouse.wheel(0, 900);
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(600);
  await page.waitForTimeout(600);
  expect(await force(page, 1)).toBe(0);
  expect(await drawCalls(page)).toBe(drawn);
  await expect(page.locator(".etape").nth(1).locator(".carte")).toHaveCSS("opacity", "1");
});

test("sans WebGL : courbes de niveau, fil fixe et tout le contenu", async ({ page }) => {
  await withoutWebgl(page);
  await page.goto("/fr");
  await expect(scene(page)).toHaveAttribute("data-scene", "fallback");
  await expect(page.locator(".hero-art")).toBeVisible();
  await expect(page.locator(".hero-thread")).toBeVisible();
  await expect(page.locator(".scene-3d canvas")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Tourner le relief/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  await expect(page.getByRole("link", { name: "Ouvrir la carte" })).toBeInViewport();
  for (const name of LINES) await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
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
  test("texte, étapes, quatre lignes et fil fixe, tout visible", async ({ page }) => {
    await page.goto("/fr");
    for (const name of [...LINES, ...STEPS, "Une carte ne dit pas si tu peux y aller."]) {
      await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    }
    await expect(page.locator(".hero-thread")).toBeVisible();
    await expect(page.locator(".hero-credit")).toContainText("pas un itinéraire");
    await expect(page.locator(".etape .carte").first()).toHaveCSS("opacity", "1");
    expect(await background(page, "body")).toBe("rgb(0, 0, 0)");
  });
});

test("les étapes disent ce qui existe, sans faux bouton", async ({ page }) => {
  await page.goto("/fr");
  for (const [i, status] of ["Disponible", "En partie disponible", "En préparation", "En préparation"].entries()) {
    const step = page.locator(".etape", { has: page.getByRole("heading", { name: STEPS[i] }) });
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
      for (const where of ["top", "bottom"] as const) {
        await scrollTo(page, where);
        await page.waitForTimeout(1800);
        const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
      }
    });
  });
}
