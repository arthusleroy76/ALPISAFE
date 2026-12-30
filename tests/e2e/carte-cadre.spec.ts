import type { Locator, Page } from "@playwright/test";
import { expect, explorer, importTrack, isUncovered, openMap, test } from "./support";

/** Le cadre commun des cartes (30/12/2026) : affichées d'office, agrandies, masquées, et le menu « Options de carte ». */

// La 3D est lente à dessiner sans carte graphique : mouvements de caméra instantanés, petite fenêtre, délais longs.
test.use({ reducedMotion: "reduce", viewport: { width: 1000, height: 700 } });
test.describe.configure({ timeout: 180_000 });

const settledMap = (map: Locator) => expect(map).toHaveAttribute("data-status", "ready", { timeout: 90_000 });
const button = (scope: Page | Locator, name: string) => scope.getByRole("button", { name, exact: true });
const options = (page: Page) => page.getByRole("group", { name: "Options de carte" });
const openOptions = (scope: Page | Locator) => button(scope, "Options de carte").click();

/** Centre, zoom, orientation, inclinaison et mode, tels que la carte les annonce. */
const camera = async (map: Locator) => Object.fromEntries(await Promise.all(
  ["data-center", "data-zoom", "data-bearing", "data-pitch", "data-mode"].map(async (name) => [name, await map.getAttribute(name)]),
));

/** Tourne, incline et zoome depuis le menu, puis attend que la carte se soit posée. */
async function move(page: Page, map: Locator) {
  await openOptions(map);
  await options(page).getByRole("radio", { name: "3D" }).check();
  await expect(map).toHaveAttribute("data-pitch", "62");
  await button(options(page), "Tourner vers la droite").click();
  await expect(map).toHaveAttribute("data-bearing", "30");
  const zoom = await map.getAttribute("data-zoom");
  await button(options(page), "Zoomer").click();
  await expect(map).not.toHaveAttribute("data-zoom", zoom!);
  await page.keyboard.press("Escape");
  await expect(options(page)).toHaveCount(0);
  await page.waitForTimeout(800);
}

/** Masquer puis afficher rend la même vue, sur la même carte. */
async function hideAndShow(page: Page, map: Locator) {
  await map.locator("canvas").first().evaluate((canvas) => ((canvas as HTMLElement & { mark?: boolean }).mark = true));
  const before = await camera(map);
  await button(map, "Masquer la carte").click();
  await expect(map.locator("canvas").first()).toBeHidden();
  await button(map, "Afficher la carte").click();
  await expect(map.locator("canvas").first()).toBeVisible();
  await page.waitForTimeout(500);
  expect(await camera(map)).toEqual(before);
  expect(await map.locator("canvas").first().evaluate((canvas) => (canvas as HTMLElement & { mark?: boolean }).mark)).toBe(true);
}

async function enlargeAndReduce(page: Page, map: Locator) {
  const before = (await map.locator("canvas").first().boundingBox())!;
  await button(map, "Agrandir la carte").click();
  await expect(map).toHaveAttribute("data-map-size", "large");
  const viewport = page.viewportSize()!;
  await expect.poll(async () => (await map.boundingBox())!.width).toBe(viewport.width);
  await expect.poll(async () => (await map.boundingBox())!.height).toBe(viewport.height);
  await expect(map.locator(".maplibregl-ctrl-attrib")).toBeVisible();
  // Un seul doigt la déplace : la page ne défile plus autour.
  await expect(map.locator(".maplibregl-cooperative-gesture-screen")).toHaveCount(0);
  // Rien de couvert ne prend le clavier.
  expect(await page.locator(".site-header").evaluate((header) => !!header.closest("[inert]"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(map).toHaveAttribute("data-map-size", "normal");
  expect(await page.locator(".site-header").evaluate((header) => !!header.closest("[inert]"))).toBe(false);
  // MapLibre ne remesure sa toile qu'à l'image suivante : sans carte graphique, après un plein écran, elle tarde.
  await expect.poll(async () => Math.round((await map.locator("canvas").first().boundingBox())!.height), { timeout: 60_000 }).toBe(Math.round(before.height));
}

/** Les cartes que la page porte d'emblée, sans un seul geste. */
const PAGES = [
  { path: "/fr/carte", selector: ".carte-simple" },
  { path: "/fr/refuges", selector: ".catalogue-cadre" },
  { path: "/fr/meteo/cartes", selector: ".meteo-cadre" },
  { path: "/fr/climat/glaciers-suisses", selector: ".glacier-cadre" },
  { path: "/fr/observation#45.000,6.300", selector: ".obs-cadre" },
];

/** La carte de l'observation est à son deuxième écran. */
async function visit(page: Page, path: string) {
  await page.goto(path);
  if (!path.startsWith("/fr/observation")) return;
  const form = page.getByRole("region", { name: "Nouvelle observation" });
  await form.getByText("maintenant", { exact: true }).click();
  await form.getByText("vu de loin", { exact: true }).click();
  await form.getByRole("button", { name: "Suivant" }).click();
}

for (const { path, selector } of PAGES.slice(0, 4)) {
  test(`${path} : carte affichée d'office, masquée puis rendue telle quelle, agrandie puis réduite`, async ({ page }) => {
    await page.goto(path);
    const map = page.locator(selector);
    await map.scrollIntoViewIfNeeded();
    await settledMap(map);
    await move(page, map);
    await hideAndShow(page, map);
    await enlargeAndReduce(page, map);
  });
}

test("le choix 3D se garde, et 2D remet la carte à plat", async ({ page }) => {
  await page.goto("/fr/carte");
  const map = page.locator(".carte-simple");
  await settledMap(map);
  await expect(map).toHaveAttribute("data-mode", "2d");
  await move(page, map);
  await page.reload();
  await settledMap(map);
  await expect(map).toHaveAttribute("data-mode", "3d");
  await expect(map).toHaveAttribute("data-pitch", "62");
  await openOptions(map);
  await options(page).getByRole("radio", { name: "2D" }).check();
  await expect(map).toHaveAttribute("data-pitch", "0");
  await expect(map).toHaveAttribute("data-bearing", "0");
  await expect(button(options(page), "Incliner davantage")).toBeDisabled();
});

test("« Remettre le cadrage à zéro » revient à la vue de départ, nord en haut", async ({ page }) => {
  await page.goto("/fr/carte");
  const map = page.locator(".carte-simple");
  await settledMap(map);
  const start = await camera(map);
  await move(page, map);
  await openOptions(map);
  await button(options(page), "Remettre le cadrage à zéro").click();
  await expect(map).toHaveAttribute("data-center", start["data-center"]!);
  await expect(map).toHaveAttribute("data-zoom", start["data-zoom"]!);
  await expect(map).toHaveAttribute("data-bearing", "0");
  await expect(map).toHaveAttribute("data-pitch", "62");
});

test("au clavier : le menu s'ouvre, Échap le ferme et rend le focus au bouton", async ({ page }) => {
  await page.goto("/fr/carte");
  const map = page.locator(".carte-simple");
  await settledMap(map);
  const trigger = button(map, "Options de carte");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
});

test("Échap ferme le menu même quand le clavier en est sorti", async ({ page }) => {
  await page.goto("/fr/carte");
  const map = page.locator(".carte-simple");
  await settledMap(map);
  const trigger = button(map, "Options de carte");
  await trigger.click();
  await expect(options(page).getByRole("radio", { name: "2D" })).toBeVisible();
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
});

test("carte agrandie : Échap ferme le menu « Options » sans réduire la carte, un second la réduit", async ({ page }) => {
  await page.goto("/fr/carte");
  const map = page.locator(".carte-simple");
  await settledMap(map);
  await button(map, "Agrandir la carte").click();
  await openOptions(map);
  await page.keyboard.press("Escape");
  await expect(options(page)).toHaveCount(0);
  await expect(map).toHaveAttribute("data-map-size", "large");
  await page.keyboard.press("Escape");
  await expect(map).toHaveAttribute("data-map-size", "normal");
});

test("relief en panne : 3D désactivée, la raison écrite dans le menu, la carte reste en 2D", async ({ page, network }) => {
  network.down.add("terrain");
  await page.addInitScript(() => localStorage.setItem("alpisafe:carte", JSON.stringify({ mode: "3d" })));
  await page.goto("/fr/carte");
  const map = page.locator(".carte-simple");
  await settledMap(map);
  await expect(map).toHaveAttribute("data-mode", "2d");
  await openOptions(map);
  await expect(options(page).getByRole("radio", { name: "3D" })).toBeDisabled();
  await expect(options(page)).toContainText("Le relief ne répond pas");
  await expect(map).toHaveAttribute("data-pitch", "0");
});

test("téléphone étroit : le menu reste dans l'écran et ses cibles font 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 800 });
  for (const { path, selector } of PAGES) {
    await visit(page, path);
    const map = page.locator(selector);
    await map.scrollIntoViewIfNeeded();
    await settledMap(map);
    await openOptions(map);
    const box = (await options(page).boundingBox())!;
    expect(box.x, path).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, path).toBeLessThanOrEqual(412);
    for (const target of await map.locator(".map-bar-row button, .map-options button").all()) {
      expect((await target.boundingBox())!.height, path).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(412);
  }
});

test("explorateur : le tracé en cours reste quand la carte est masquée puis affichée", async ({ page }) => {
  await openMap(page);
  await page.getByRole("button", { name: "Tracer à la main" }).click();
  await button(page, "Ajouter le centre de la carte").click();
  await expect(page.getByText("1 point", { exact: false }).first()).toBeVisible();
  await button(page, "Masquer la carte").click();
  await expect(explorer(page)).toHaveAttribute("data-map", "hidden");
  await expect(page.getByText("1 point", { exact: false }).first()).toBeVisible();
  await button(page, "Afficher la carte").click();
  await expect(explorer(page)).toHaveAttribute("data-map", "side");
  await expect(page.getByText("1 point", { exact: false }).first()).toBeVisible();
});

test("explorateur : tracer à la main ou ouvrir une trace réaffiche la carte masquée", async ({ page }) => {
  await openMap(page);
  await button(page, "Masquer la carte").click();
  await expect(explorer(page)).toHaveAttribute("data-map", "hidden");
  await button(page, "Tracer à la main").click();
  await expect(explorer(page)).toHaveAttribute("data-map", "side");
  await openMap(page);
  await button(page, "Masquer la carte").click();
  await importTrack(page, "ligne-fictive.gpx");
  await expect(explorer(page)).toHaveAttribute("data-map", "side");
});

test("explorateur : un seul menu « Options de carte », avec la caméra et la remise à zéro", async ({ page }) => {
  await openMap(page);
  await expect(button(page, "Options de carte")).toHaveCount(1);
  await openOptions(page);
  await expect(button(options(page), "Remettre le cadrage à zéro")).toBeVisible();
  await expect(button(options(page), "Zoomer")).toBeVisible();
  expect(await isUncovered(button(options(page), "Remettre le cadrage à zéro"))).toBe(true);
});

test("parcours : la carte du Lieu et la petite carte sont là d'office, et se masquent sans perdre la vue", async ({ page }) => {
  // Deux cartes 3D à la suite, sans carte graphique : sur la CI, la seconde est arrivée après 32 s.
  test.setTimeout(300_000);
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page).toHaveURL(/\?sortie=/);
  const lieu = page.locator(".prep-map:visible");
  await settledMap(lieu);
  await move(page, lieu);
  await hideAndShow(page, lieu);
  await page.getByRole("button", { name: "Compléter plus tard" }).click();
  const mini = page.locator(".prep-mini-map:visible");
  await settledMap(mini);
  await hideAndShow(page, mini);
  await enlargeAndReduce(page, mini);
});
