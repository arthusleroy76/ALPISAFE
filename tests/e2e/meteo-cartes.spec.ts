import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, isUncovered, test, type Network } from "./support";

const PATH = "/fr/meteo/cartes";
const WEATHER_HOSTS = ["maps.dwd.de", "view.eumetsat.int", "gibs.earthdata.nasa.gov", "api.rainviewer.com", "tilecache.rainviewer.com"];

const sent = (network: Network, host: string) => network.requests.filter((r) => r.url.includes(host));
const weatherImages = (network: Network) => network.requests.filter((r) => WEATHER_HOSTS.some((host) => r.url.includes(host)));

const map = (page: Page) => page.locator(".meteo-carte");
const bar = (page: Page) => page.getByRole("group", { name: "Barre de temps" });
const choice = (page: Page) => page.getByLabel("Carte à montrer");
const validity = (page: Page) => page.getByTestId("weather-time-validity");

async function open(page: Page) {
  await page.goto(PATH);
  await expect(map(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
}

async function pickMassif(page: Page, name: string) {
  await page.getByLabel("Ou un massif").selectOption({ label: name });
  await expect(page.getByRole("heading", { name: `Lieu : ${name}` })).toBeVisible();
}

test("rien ne part vers un fournisseur d'images météo avant le choix, et la page dit à qui ce sera demandé", async ({ page, network }) => {
  await open(page);
  await expect(page.getByRole("heading", { level: 1, name: "Cartes météo" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Catégories météo" }).getByRole("link", { name: "Cartes" })).toHaveAttribute("aria-current", "page");
  await expect(choice(page)).toHaveValue("none");
  await expect(bar(page)).toHaveCount(0);
  for (const name of ["RainViewer", "Deutscher Wetterdienst", "EUMETSAT", "NASA", "OpenFreeMap"]) await expect(page.getByRole("main")).toContainText(name);
  await page.waitForTimeout(1500);
  expect(weatherImages(network)).toEqual([]);
});

test("sans lieu : vue des Alpes, et la page marche", async ({ page, network }) => {
  await open(page);
  await expect(map(page)).toHaveAttribute("data-center", "46.0000, 9.6000");
  await choice(page).selectOption({ label: "Pluie prévue" });
  await expect.poll(() => sent(network, "maps.dwd.de").length).toBeGreaterThan(0);
});

test("lieu choisi : la carte se centre dessus, et changer de lieu la recentre en gardant la couche", async ({ page }) => {
  await open(page);
  await pickMassif(page, "Mont-Blanc");
  await expect(map(page)).not.toHaveAttribute("data-center", "46.0000, 9.6000");
  const first = await map(page).getAttribute("data-center");
  await choice(page).selectOption({ label: "Pluie prévue" });
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await pickMassif(page, "Vanoise");
  await expect.poll(() => map(page).getAttribute("data-center")).not.toBe(first);
  await expect(choice(page)).toHaveValue("rain");
  await expect(bar(page)).toBeVisible();
});

test("radar : liste puis tuiles, observation datée, légende, limites et crédit", async ({ page, network }) => {
  await open(page);
  await choice(page).selectOption({ label: "Radar de pluie" });
  await expect.poll(() => sent(network, "api.rainviewer.com").length).toBeGreaterThan(0);
  await expect.poll(() => sent(network, "tilecache.rainviewer.com").length).toBeGreaterThan(0);
  await expect(validity(page)).toContainText("observation radar");
  await expect(validity(page)).toContainText("(heure de ton appareil)");
  await expect(bar(page).getByRole("link", { name: "Weather data by RainViewer" })).toBeVisible();
  await bar(page).getByRole("button", { name: "Légende" }).click();
  await expect(bar(page)).toContainText("Observation passée, pas une prévision");
  await expect(bar(page)).toContainText("Palette RainViewer");
  await expect(bar(page)).toContainText("Une fenêtre météo n’est pas un feu vert.");
  await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText("RainViewer");
  for (const provider of ["maps.dwd.de", "view.eumetsat.int", "gibs.earthdata.nasa.gov"]) expect(sent(network, provider)).toEqual([]);
});

test("prévision DWD : heure demandée, « Image suivante » au clavier, puis changement de couche", async ({ page, network }) => {
  await open(page);
  await choice(page).selectOption({ label: "Pluie prévue" });
  await expect.poll(() => sent(network, "maps.dwd.de").some((r) => r.url.includes("request=GetMap"))).toBe(true);
  await expect(validity(page)).toContainText("prévision du modèle");
  const slider = bar(page).getByRole("slider", { name: "Heure de l’image" });
  await expect(slider).toHaveValue("0");
  await bar(page).getByRole("button", { name: "Image suivante" }).press("Enter");
  await expect(slider).toHaveValue("1");
  await slider.press("ArrowRight");
  await expect(slider).toHaveValue("2");

  await choice(page).selectOption({ label: "Vent prévu à 10 m" });
  await expect.poll(() => sent(network, "maps.dwd.de").some((r) => r.url.includes("UV10M"))).toBe(true);
  await expect(slider).toHaveValue("0");

  await choice(page).selectOption({ label: "Nuages vus du satellite" });
  await expect.poll(() => sent(network, "view.eumetsat.int").length).toBeGreaterThan(0);
  await expect(validity(page)).toContainText("observation satellite, pas une prévision");
  await bar(page).getByRole("button", { name: "Légende" }).click();
  await expect(bar(page)).toContainText("la catégorie « Météo »");
  await expect(bar(page)).not.toContainText("Conditions");

  await choice(page).selectOption({ label: "Aucune" });
  await expect(bar(page)).toHaveCount(0);
});

test("carte agrandie : la barre de temps reste visible et utilisable ; masquée, elle part avec la carte", async ({ page }) => {
  await open(page);
  await choice(page).selectOption({ label: "Pluie prévue" });
  await expect(bar(page)).toBeVisible();
  const before = await validity(page).textContent();
  await page.getByRole("button", { name: "Agrandir la carte", exact: true }).click();
  expect(await isUncovered(bar(page).getByRole("button", { name: "Lecture" }))).toBe(true);
  await bar(page).getByRole("button", { name: "Image suivante" }).click();
  await expect(validity(page)).not.toHaveText(before!);
  const viewport = page.viewportSize()!;
  const [canvas, times] = [(await map(page).boundingBox())!, (await bar(page).boundingBox())!];
  expect(times.y).toBeGreaterThanOrEqual(canvas.y + canvas.height);
  expect(times.y + times.height).toBeLessThanOrEqual(viewport.height);
  expect(canvas.height).toBeGreaterThan(viewport.height / 3);
  await page.getByRole("button", { name: "Réduire la carte", exact: true }).click();
  await bar(page).getByRole("button", { name: "Lecture" }).click();
  await page.getByRole("button", { name: "Masquer la carte", exact: true }).click();
  await expect(bar(page)).toBeHidden();
  await page.getByRole("button", { name: "Afficher la carte", exact: true }).click();
  await expect(bar(page)).toBeVisible();
  // La lecture s'arrête avec la carte : « Pause » n'était plus à portée.
  await expect(bar(page).getByRole("button", { name: "Lecture" })).toHaveAttribute("aria-pressed", "false");
});

test("neige vue du satellite : un jour, pas une heure", async ({ page, network }) => {
  await open(page);
  await choice(page).selectOption({ label: "Neige vue du satellite" });
  await expect.poll(() => sent(network, "gibs.earthdata.nasa.gov").length).toBeGreaterThan(0);
  await expect(bar(page).getByRole("slider", { name: "Jour de l’image" })).toHaveValue("4");
});

test("radar en panne : dit à l'écran, rien à la place, une autre couche reste possible, et le radar se redemande", async ({ page, network }) => {
  network.down.add("rainviewer");
  await open(page);
  await choice(page).selectOption({ label: "Radar de pluie" });
  await expect(page.getByTestId("weather-service-error")).toContainText("RainViewer ne répond pas");
  await choice(page).selectOption({ label: "Pluie prévue" });
  await expect(page.getByTestId("weather-service-error")).toHaveCount(0);
  await expect.poll(() => sent(network, "maps.dwd.de").length).toBeGreaterThan(0);

  network.down.delete("rainviewer");
  await choice(page).selectOption({ label: "Radar de pluie" });
  await expect(bar(page).getByRole("slider")).toBeVisible();
  await expect(page.getByTestId("weather-service-error")).toHaveCount(0);
});

test("image du DWD en échec : « Pas d’image pour cette heure »", async ({ page, network }) => {
  network.down.add("dwd");
  await open(page);
  await choice(page).selectOption({ label: "Pluie prévue" });
  await expect(page.getByTestId("weather-image-error")).toHaveText("Pas d’image pour cette heure.");
});

test.describe("mouvement réduit", () => {
  test.use({ reducedMotion: "reduce" });
  test("aucune lecture automatique", async ({ page }) => {
    await open(page);
    await choice(page).selectOption({ label: "Pluie prévue" });
    await page.waitForTimeout(2000);
    await expect(bar(page).getByRole("slider")).toHaveValue("0");
    await expect(bar(page).getByRole("button", { name: "Lecture" })).toHaveAttribute("aria-pressed", "false");
  });
});

test("sans WebGL 2 : pas de choix de carte, aucune image demandée, la page le dit", async ({ page, network }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith("webgl") ? null : (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await page.goto(PATH);
  await expect(page.getByText("Ce navigateur ne peut pas dessiner la carte", { exact: false })).toBeVisible();
  await expect(choice(page)).toHaveCount(0);
  expect(weatherImages(network)).toEqual([]);
});

for (const width of [412, 768, 1280]) {
  test(`${width} px : commandes entières et découvertes, rien ne déborde, accessibilité`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    await choice(page).selectOption({ label: "Pluie prévue" });
    await expect(bar(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    for (const control of [bar(page).getByRole("button", { name: "Image suivante" }), bar(page).getByRole("button", { name: "Lecture" }), bar(page).getByRole("slider"), bar(page).getByRole("button", { name: "Légende" }), page.getByRole("button", { name: "Zoomer", exact: true })]) {
      await control.scrollIntoViewIfNeeded();
      expect(await isUncovered(control)).toBe(true);
    }
    // La barre est sous la carte, pas dessus.
    const mapBox = (await map(page).boundingBox())!;
    expect((await bar(page).boundingBox())!.y).toBeGreaterThanOrEqual(mapBox.y + mapBox.height - 1);
    const result = await new AxeBuilder({ page }).include("main").exclude(".maplibregl-map").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(result.violations).toEqual([]);
  });
}
