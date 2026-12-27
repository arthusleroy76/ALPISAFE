import AxeBuilder from "@axe-core/playwright";
import { choose, expect, importTrack, isUncovered, openLayers, openMap, test, type Network } from "./support";

const gibsTiles = (network: Network) => network.requests.filter((r) => r.url.includes("gibs.earthdata.nasa.gov"));
const askedDays = (network: Network) => [...new Set(gibsTiles(network).map((r) => r.url.match(/default\/(\d{4}-\d{2}-\d{2})\//)![1]))];
const dayBefore = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
const START = new Date("2026-12-27T12:00:00Z");

async function chooseSnow(page: import("@playwright/test").Page) {
  await openMap(page);
  await openLayers(page, "Météo animée");
  await page.getByRole("radio", { name: "Neige vue du satellite (VIIRS, NASA)" }).check();
}

test("éteinte par défaut : rien ne part vers la NASA avant le choix ; ensuite les tuiles de la veille", async ({ page, network }) => {
  await openMap(page);
  await openLayers(page, "Météo animée");
  await page.waitForTimeout(800);
  expect(gibsTiles(network)).toEqual([]);

  await page.getByRole("radio", { name: "Neige vue du satellite (VIIRS, NASA)" }).check();
  await expect.poll(() => gibsTiles(network).length).toBeGreaterThan(0);
  expect(askedDays(network)).toEqual([dayBefore(1)]);
  for (const tile of gibsTiles(network)) expect(tile.url).toMatch(/VIIRS_NOAA20_NDSI_Snow_Cover\/default\/[\d-]+\/GoogleMapsCompatible_Level8\/[0-8]\/\d+\/\d+\.png$/);
});

test("la barre donne le jour sans heure, dit ce qu'on ne sait pas, et la NASA est créditée", async ({ page }) => {
  await page.clock.install({ time: START });
  await chooseSnow(page);
  const bar = page.getByRole("group", { name: "Barre de temps" });
  await expect(page.getByTestId("weather-time-validity")).toHaveText("26 décembre · observation satellite");
  await expect(bar).toContainText("Sans couleur : aucune neige vue, ou rien de lisible (nuages, nuit, eau, donnée manquante). La part cachée par les nuages n’est pas connue.");
  await expect(bar.getByRole("slider", { name: "Jour de l’image" })).toHaveAttribute("aria-valuetext", "26 décembre");
  await expect(bar.getByRole("link", { name: "Imagerie : NASA GIBS (ESDIS)" })).toBeVisible();
  await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText("NASA GIBS (ESDIS)");

  await bar.getByRole("button", { name: "Légende" }).click();
  for (const text of ["Neige vue par satellite le 26 décembre.", "mauve pâle, indice faible ; bleu, indice fort. Ni une hauteur de neige ni un danger.", "une ombre ou le bord d’un nuage peut passer pour de la neige", "Sous la forêt, la neige peut ne pas se voir", "Un pixel couvre environ 375 m : ni un couloir ni un névé", "Ne dit ni l’épaisseur ni la tenue de la neige", "La neige mince est moins bien détectée", "recule d’un jour", "We acknowledge the use of imagery"]) {
    await expect(bar).toContainText(text);
  }
});

test("la légende et ses limites s'ouvrent au clavier", async ({ page }) => {
  await chooseSnow(page);
  const bar = page.getByRole("group", { name: "Barre de temps" });
  const toggle = bar.getByRole("button", { name: "Légende" });
  await expect(bar.getByText("La couleur peut se tromper")).toBeHidden();
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(bar.getByText("La couleur peut se tromper")).toBeVisible();
});

test("de J-5 à J : reculer et avancer changent le jour demandé ; « Aucune » éteint", async ({ page, network }) => {
  await chooseSnow(page);
  const slider = page.getByRole("slider", { name: "Jour de l’image" });
  await expect(slider).toHaveValue("4");
  await expect(slider).toHaveAttribute("max", "5");
  await page.getByRole("button", { name: "Image précédente" }).click();
  await expect.poll(() => askedDays(network)).toContain(dayBefore(2));
  await slider.fill("5");
  await expect.poll(() => askedDays(network)).toContain(dayBefore(0));
  await slider.fill("0");
  await expect.poll(() => askedDays(network)).toContain(dayBefore(5));
  await page.getByRole("radio", { name: "Aucune" }).check();
  await expect(page.getByRole("group", { name: "Barre de temps" })).toHaveCount(0);
});

test("service muet : « pas d'image pour ce jour », la carte reste là", async ({ page, network }) => {
  network.down.add("gibs");
  await chooseSnow(page);
  await expect(page.getByTestId("weather-image-error")).toHaveText("Pas d’image pour ce jour.");
  await expect(page.locator("canvas").first()).toBeVisible();
});

for (const viewport of [{ width: 412, height: 839 }, { width: 360, height: 640 }, { width: 768, height: 1024 }]) {
  test(`${viewport.width}x${viewport.height} : la barre de la neige tient dans l'écran, commandes libres, sans défaut d'accessibilité`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await chooseSnow(page);
    const bar = page.getByRole("group", { name: "Barre de temps" });
    await expect(page.getByTestId("weather-time-validity")).toBeInViewport({ ratio: 1 });
    await expect(bar.getByText("Sans couleur : aucune neige vue, ou rien de lisible (nuages, nuit, eau, donnée manquante). La part cachée par les nuages n’est pas connue.")).toBeInViewport({ ratio: 1 });
    await expect(bar.getByRole("link", { name: "Imagerie : NASA GIBS (ESDIS)" })).toBeInViewport({ ratio: 1 });
    for (const name of ["Image précédente", "Lecture", "Image suivante", "Légende"]) expect(await isUncovered(bar.getByRole("button", { name })), name).toBe(true);
    const box = (await bar.boundingBox())!;
    const top = (await page.locator(".overlay-top").first().boundingBox())!;
    expect(top.y + top.height).toBeLessThanOrEqual(box.y + 1);
    for (const name of ["Zoomer", "Dézoomer"]) {
      const zoom = page.getByRole("button", { name, exact: true });
      if (await zoom.isVisible()) expect(await isUncovered(zoom), name).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    // Le crédit de la carte ne remonte pas sur la barre.
    const credit = (await page.locator(".maplibregl-ctrl-attrib").boundingBox())!;
    expect(credit.y >= box.y + box.height - 1 || credit.x >= box.x + box.width - 1 || credit.y + credit.height <= box.y + 1, "crédit hors de la barre").toBe(true);

    await bar.getByRole("button", { name: "Légende" }).click();
    await expect(bar).toContainText("Ne dit ni l’épaisseur ni la tenue de la neige");
    const result = await new AxeBuilder({ page }).include(".weather-time-bar").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(result.violations).toEqual([]);
  });
}

// Trois rangées de commandes (trace chargée, vue 3D) : la pile descend plus bas, la barre ne doit pas passer dessous.
for (const mode of ["2D", "3D"] as const) {
  test(`360x640, trace chargée en ${mode}, légende ouverte : commandes de la carte et « Sans couleur » sans chevauchement`, async ({ page }) => {
    test.slow(mode === "3D", "relief rendu sans carte graphique");
    await openMap(page);
    // Le choix 2D/3D se fait avant de passer en format téléphone, où il est dans un menu.
    if (mode === "3D") await choose(page, "Vue en deux ou trois dimensions", "3D");
    await page.setViewportSize({ width: 360, height: 640 });
    await importTrack(page, "deux-segments-fictif.gpx");
    await openLayers(page, "Météo animée");
    await page.getByRole("radio", { name: "Neige vue du satellite (VIIRS, NASA)" }).check();
    const bar = page.getByRole("group", { name: "Barre de temps" });
    const legend = bar.getByRole("button", { name: "Légende" });
    await legend.click();
    await expect(legend).toHaveAttribute("aria-expanded", "true");
    // La barre défile : le clic a pu la faire descendre, on revient en haut.
    await bar.evaluate((element) => element.scrollTo(0, 0));
    const sentence = bar.getByText("Sans couleur : aucune neige vue", { exact: false });
    await expect(sentence).toBeInViewport({ ratio: 1 });
    expect(await isUncovered(sentence)).toBe(true);
    const buttons = page.getByRole("group", { name: "Commandes de la carte" }).getByRole("button");
    await expect(buttons).toHaveCount(mode === "3D" ? 8 : 3);
    const box = (await bar.boundingBox())!;
    for (const button of await buttons.all()) {
      const name = (await button.getAttribute("aria-label"))!;
      const other = (await button.boundingBox())!;
      const apart = other.y + other.height <= box.y || other.y >= box.y + box.height || other.x + other.width <= box.x || other.x >= box.x + box.width;
      expect(apart, `${name} ne recouvre pas la barre`).toBe(true);
      expect(await isUncovered(button), name).toBe(true);
    }
  });
}

test("page Sources : la ligne NASA GIBS est là", async ({ page }) => {
  await page.goto("/fr/sources");
  await expect(page.getByRole("link", { name: "Neige vue du satellite (NASA GIBS)" })).toBeVisible();
  await expect(page.getByRole("row", { name: /NASA GIBS/ })).toContainText("une ombre ou le bord d’un nuage peut passer pour de la neige");
  await expect(page.getByRole("row", { name: /NASA GIBS/ })).toContainText("La neige mince est moins bien détectée. L’image du jour peut manquer");
});
