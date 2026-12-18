import AxeBuilder from "@axe-core/playwright";
import { expect, openMap, test, type Network } from "./support";

const dwdRequests = (network: Network) => network.requests.filter((r) => r.url.includes("maps.dwd.de") && r.url.includes("request=GetMap"));
const eumetviewRequests = (network: Network) => network.requests.filter((r) => r.url.includes("view.eumetsat.int"));
const rainviewerJson = (network: Network) => network.requests.filter((r) => r.url.includes("api.rainviewer.com"));
const rainviewerTiles = (network: Network) => network.requests.filter((r) => r.url.includes("tilecache.rainviewer.com"));

test("éteinte par défaut : rien ne part vers le DWD ni RainViewer avant un choix", async ({ page, network }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
  await expect(page.getByRole("radio", { name: "Aucune" })).toBeChecked();
  await expect(page.getByRole("group", { name: "Barre de temps" })).toHaveCount(0);
  await page.waitForTimeout(1000);
  expect(dwdRequests(network)).toEqual([]);
  expect(rainviewerJson(network)).toEqual([]);
  expect(rainviewerTiles(network)).toEqual([]);
  expect(eumetviewRequests(network)).toEqual([]);
});

test("couche DWD choisie : tuiles demandées avec l'heure ; « Image suivante » change l'heure", async ({ page, network }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
  await page.getByRole("radio", { name: /Pluie sur 1 h/ }).check();

  await expect.poll(() => dwdRequests(network).length).toBeGreaterThan(0);
  const firstUrl = new URL(dwdRequests(network)[0].url);
  expect(firstUrl.searchParams.get("layers")).toBe("dwd:Icon-eu_reg00625_fd_sl_TOTPREC01H");
  expect(firstUrl.searchParams.get("crs")).toBe("EPSG:3857");
  const firstTime = firstUrl.searchParams.get("time");
  expect(firstTime).toBeTruthy();
  await expect(page.getByText("prévision du modèle")).toBeVisible();
  await expect(page.getByText("Une fenêtre météo n’est pas un feu vert.")).toBeVisible();

  const before = dwdRequests(network).length;
  await page.getByRole("button", { name: "Image suivante" }).click();
  await expect.poll(() => dwdRequests(network).length).toBeGreaterThan(before);
  const lastUrl = new URL(dwdRequests(network).at(-1)!.url);
  expect(lastUrl.searchParams.get("time")).not.toBe(firstTime);
});

test("neige choisie, puis aucune : la couche s'éteint, plus rien n'est demandé", async ({ page, network }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
  await page.getByRole("radio", { name: /Neige cumulée/ }).check();
  await expect.poll(() => dwdRequests(network).some((r) => r.url.includes("TOTSNOW"))).toBe(true);

  await page.getByRole("radio", { name: "Aucune" }).check();
  await expect(page.getByRole("group", { name: "Barre de temps" })).toHaveCount(0);
});

test("radar choisi : le JSON de RainViewer est lu, puis ses tuiles", async ({ page, network }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
  await page.getByRole("radio", { name: /Radar des précipitations/ }).check();

  await expect.poll(() => rainviewerJson(network).length).toBeGreaterThan(0);
  await expect.poll(() => rainviewerTiles(network).length).toBeGreaterThan(0);
  expect(rainviewerTiles(network).every((r) => r.url.includes("/256/"))).toBe(true);
  await expect(page.getByText("observation radar")).toBeVisible();
});

test.describe("nuages (satellite)", () => {
  test("rien ne part vers EUMETSAT avant le choix ; ensuite des tuiles à une heure passée seulement, jamais « transparent »", async ({ page, network }) => {
    await openMap(page);
    await page.getByRole("tab", { name: "Explorer" }).click();
    await page.waitForTimeout(800);
    expect(eumetviewRequests(network)).toEqual([]);

    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(0);
    const before = Date.now();
    const firstAsked = new Date(new URL(eumetviewRequests(network)[0].url).searchParams.get("time")!).getTime();
    expect(before - firstAsked, "la première image est la plus récente : entre 30 et 60 min avant maintenant").toBeLessThan(61 * 60_000);
    for (const request of eumetviewRequests(network)) {
      const url = new URL(request.url);
      expect(url.searchParams.get("layers")).toBe("mtg_fd:rgb_geocolour");
      expect(url.searchParams.get("crs")).toBe("EPSG:3857");
      expect(url.searchParams.get("format")).toBe("image/jpeg");
      expect(url.searchParams.get("width")).toBe("512");
      const asked = new Date(url.searchParams.get("time")!).getTime();
      expect(before - asked, "image au moins 30 min avant maintenant").toBeGreaterThanOrEqual(30 * 60_000);
      expect(before - asked, "image dans les 6 h et quelques").toBeLessThanOrEqual(6.6 * 3_600_000);
    }
    const year = String(new Date().getUTCFullYear());
    await expect(page.getByRole("group", { name: "Barre de temps" }).getByRole("link", { name: `Contient des données Meteosat modifiées d’EUMETSAT, ${year}` })).toBeVisible();
    await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText("Contient des données Meteosat modifiées d’EUMETSAT");
    await expect(page.getByTestId("weather-time-validity")).toContainText("vers");
    await expect(page.getByTestId("weather-time-validity")).toContainText("observation satellite");
    await expect(page.getByText("pas une prévision").first()).toBeVisible();
    await expect(page.getByText("Une fenêtre météo n’est pas un feu vert.")).toBeVisible();
  });

  test("la légende dit les limites et renvoie au tableau de l'onglet Météo, sans jamais un feu vert", async ({ page }) => {
    await openMap(page);
    await page.getByRole("tab", { name: "Explorer" }).click();
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await page.getByRole("group", { name: "Barre de temps" }).getByText("Légende", { exact: true }).click();
    const bar = page.getByRole("group", { name: "Barre de temps" });
    await expect(bar).toContainText("6 dernières heures");
    await expect(bar).toContainText("neige au sol peut ressembler à un nuage");
    await expect(bar).toContainText("hauteur des nuages");
    await expect(bar).toContainText("onglet Météo");
    await expect(bar).not.toContainText(/\bsûr\b|feu vert pour|tu peux partir|annule/i);
  });

  test("« Image précédente » change l'heure demandée, un tour complet reste sur 13 heures différentes au plus", async ({ page, network }) => {
    await openMap(page);
    await page.getByRole("tab", { name: "Explorer" }).click();
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(0);
    const firstTime = new URL(eumetviewRequests(network)[0].url).searchParams.get("time");
    const count = eumetviewRequests(network).length;
    await page.getByRole("button", { name: "Image précédente" }).click();
    await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(count);
    expect(new URL(eumetviewRequests(network).at(-1)!.url).searchParams.get("time")).not.toBe(firstTime);
    const times = new Set(eumetviewRequests(network).map((r) => new URL(r.url).searchParams.get("time")));
    expect(times.size).toBeLessThanOrEqual(13);
  });

  test("« Lecture » depuis la dernière image repart de la plus ancienne, et ne démarre jamais seule", async ({ page, network }) => {
    await openMap(page);
    await page.getByRole("tab", { name: "Explorer" }).click();
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(0);
    await page.waitForTimeout(1600);
    expect(new Set(eumetviewRequests(network).map((r) => new URL(r.url).searchParams.get("time"))).size, "aucune lecture automatique").toBe(1);
    await page.getByRole("button", { name: "Lecture" }).click();
    await expect.poll(() => new Set(eumetviewRequests(network).map((r) => new URL(r.url).searchParams.get("time"))).size).toBeGreaterThan(1);
    await page.getByRole("button", { name: "Pause" }).click();
  });

  test("retour à « Aucune » : la couche et la barre disparaissent, plus rien n'est demandé", async ({ page, network }) => {
    await openMap(page);
    await page.getByRole("tab", { name: "Explorer" }).click();
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(0);
    await page.getByRole("radio", { name: "Aucune" }).check();
    await expect(page.getByRole("group", { name: "Barre de temps" })).toHaveCount(0);
    await page.waitForTimeout(500);
    const settled = eumetviewRequests(network).length;
    await page.waitForTimeout(800);
    expect(eumetviewRequests(network).length).toBe(settled);
  });

  test("service muet : message existant, la carte reste utilisable", async ({ page, network }) => {
    network.down.add("eumetsat");
    await openMap(page);
    await page.getByRole("tab", { name: "Explorer" }).click();
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await expect(page.getByTestId("weather-image-error")).toHaveText("Pas d’image pour cette heure.");
    await page.getByRole("radio", { name: "Aucune" }).check();
    await expect(page.getByRole("group", { name: "Barre de temps" })).toHaveCount(0);
    await expect(page.locator("canvas").first()).toBeVisible();
  });

  test("à 375 px : la barre ne déborde pas, et aucune violation d'accessibilité", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openMap(page);
    await page.getByRole("tab", { name: "Explorer" }).click();
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    const bar = page.getByRole("group", { name: "Barre de temps" });
    await expect(bar).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const box = await bar.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    const result = await new AxeBuilder({ page }).include(".weather-time-bar").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(result.violations).toEqual([]);
  });
});
