import { choose, expect, explorer, openLayers, openMap, openSearch, readCenter, test, type Network } from "./support";

const asked = (network: Network, layer: string) => network.requests.filter((r) => r.url.includes(`wmts.geo.admin.ch/1.0.0/${layer}/`));
const MAP = "ch.swisstopo.pixelkarte-farbe";
const PHOTO = "ch.swisstopo.swissimage-product";
const SKI = "ch.swisstopo-karto.skitouren";
const SNOWSHOE = "ch.swisstopo-karto.schneeschuhrouten";
const BASEMAP = "Fond de carte";
const GROUP = "Couches swisstopo (Suisse)";

const massif = async (page: Parameters<typeof openSearch>[0], name: RegExp) => {
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name }).click();
  await expect.poll(async () => (await readCenter(page)).zoom).toBeGreaterThan(10);
};

test("rien n'est demandé à swisstopo sans un choix, même en Suisse", async ({ page, network }) => {
  await openMap(page);
  await massif(page, /Oberland/);
  await openLayers(page, GROUP);
  await expect(page.getByRole("checkbox", { name: /^Itinéraires à ski/ })).not.toBeChecked();
  await page.waitForTimeout(1500);
  expect(network.requests.filter((r) => r.url.includes("wmts.geo.admin.ch"))).toEqual([]);
});

test("le même bouton sert la carte puis la photo du pays affiché", async ({ page, network }) => {
  await openMap(page);
  await massif(page, /Oberland/);
  await choose(page, BASEMAP, "swisstopo");
  await expect(explorer(page)).toHaveAttribute("data-basemap", "swiss-map");
  await expect.poll(() => asked(network, MAP).length).toBeGreaterThan(0);
  await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText("© swisstopo");
  await choose(page, BASEMAP, "Photo");
  await expect(explorer(page)).toHaveAttribute("data-basemap", "swiss-photo");
  await expect.poll(() => asked(network, PHOTO).length).toBeGreaterThan(0);
  await expect(page.getByTestId("photo-key")).toContainText("prise de vue");

  await massif(page, /Écrins/);
  await expect(explorer(page)).toHaveAttribute("data-basemap", "photo");
  await expect(page.locator(".maplibregl-ctrl-attrib")).not.toContainText("swisstopo");
});

test("itinéraires à ski et à raquettes : clé, légende, limites, crédit, hors de Suisse", async ({ page, network }) => {
  await openMap(page);
  await massif(page, /Oberland/);
  // La vue du massif est sous le zoom 11.
  await page.getByRole("button", { name: "Zoomer", exact: true }).click();
  await expect.poll(async () => (await readCenter(page)).zoom).toBeGreaterThan(11);
  await openLayers(page, GROUP);
  await page.getByRole("checkbox", { name: /^Itinéraires à ski/ }).check();
  await expect.poll(() => asked(network, SKI).length).toBeGreaterThan(0);
  await expect.poll(() => asked(network, SNOWSHOE).length).toBeGreaterThan(0);
  await expect(page.getByTestId("swiss-routes-key")).toContainText("Pas des traces du jour");
  const limits = page.getByRole("list", { name: "Ce que ces itinéraires ne disent pas" });
  for (const words of ["pas des traces du jour", "danger", "conditions du jour"]) await expect(limits).toContainText(words);
  await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText("CAS");
  await expect(page.locator(".explorer")).not.toContainText(/\bsûre?s?\b|feu vert/i);

  await massif(page, /Écrins/);
  await expect(page.getByTestId("swissRoutes-notice")).toContainText("Suisse");
  await expect(page.getByTestId("swiss-routes-key")).toHaveCount(0);
});

test("swisstopo en échec : annoncé, repli sur Topo Alpes, puis nouvel essai", async ({ page, network }) => {
  network.down.add("swisstopo");
  await openMap(page);
  await massif(page, /Oberland/);
  await choose(page, BASEMAP, "swisstopo");
  await expect(explorer(page)).toHaveAttribute("data-basemap", "topo-alpes");
  network.down.delete("swisstopo");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Réessayer swisstopo" }).click();
  await expect(explorer(page)).toHaveAttribute("data-basemap", "swiss-map");
});

test("la page Sources nomme les couches swisstopo", async ({ page }) => {
  await page.goto("/fr/sources");
  await expect(page.getByRole("row", { name: /Cartes nationales swisstopo/ })).toContainText("swisstopo");
  await expect(page.getByRole("row", { name: /SWISSIMAGE/ })).toContainText("source obligatoire");
  await expect(page.getByRole("row", { name: /Itinéraires à ski et à raquettes suisses/ })).toContainText("Club Alpin Suisse");
});
