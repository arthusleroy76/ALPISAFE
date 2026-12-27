import { choose, closeViewMenu, expect, explorer, openLayers, openMap, openSearch, readCenter, test, type Network } from "./support";

const asked = (network: Network, layer: string) => network.requests.filter((r) => r.url.includes(`LAYER=${layer}`));
const TRACES = "TRACES.RANDO.HIVERNALE";
const PHOTO = "ORTHOIMAGERY.ORTHOPHOTOS";
const RELIEF = "IGNF_LIDAR-HD_MNT";
const BASEMAP = "Fond de carte";
const GROUP = "Couches IGN (France)";

const ecrins = async (page: Parameters<typeof openSearch>[0]) => {
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Écrins/ }).click();
  await expect.poll(async () => (await readCenter(page)).zoom).toBeGreaterThan(10.5);
};

test("éteintes par défaut : aucune image demandée", async ({ page, network }) => {
  await openMap(page);
  await ecrins(page);
  await openLayers(page, GROUP);
  await expect(page.getByRole("checkbox", { name: /^Traces de randonnée hivernale/ })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: /^Photo aérienne/ })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: /^Relief fin/ })).not.toBeChecked();
  await page.waitForTimeout(1500);
  for (const layer of [TRACES, PHOTO, RELIEF]) expect(asked(network, layer)).toEqual([]);
});

test("traces hivernales : légende, limites, clé sur la carte, attribution", async ({ page, network }) => {
  await openMap(page);
  await ecrins(page);
  // La vue du massif est sous le zoom 11.
  await page.getByRole("button", { name: "Zoomer", exact: true }).click();
  await expect.poll(async () => (await readCenter(page)).zoom).toBeGreaterThan(11.7);
  await openLayers(page, GROUP);
  await page.getByRole("checkbox", { name: /^Traces de randonnée hivernale/ }).check();
  await expect.poll(() => asked(network, TRACES).length).toBeGreaterThan(0);
  const limits = page.getByRole("list", { name: "Ce que ces traces ne disent pas" });
  for (const words of ["pas des traces du jour", "ni un conseil", "danger", "sans risque", "Corse"]) await expect(limits).toContainText(words);
  await expect(page.getByRole("list", { name: "Lire les traces" })).toContainText("glissade");
  const key = page.getByTestId("traces-key");
  await expect(key).toContainText("glissade");
  await expect(key).toContainText("Pas des traces du jour");
  await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText("Petzl");
  await expect(page.locator(".explorer")).not.toContainText(/\bsûre?s?\b|feu vert/i);

  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Alpes valaisannes/ }).click();
  await expect(page.getByTestId("ignTraces-notice")).toContainText("France seulement");
});

test("photo aérienne : en fond, avec la date en garde, et repli hors de France et de Suisse", async ({ page, network }) => {
  await openMap(page);
  await ecrins(page);
  await choose(page, BASEMAP, "Photo");
  await expect(explorer(page)).toHaveAttribute("data-basemap", "photo");
  await expect.poll(() => asked(network, PHOTO).length).toBeGreaterThan(0);
  await expect(page.getByTestId("photo-key")).toContainText("prise de vue");
  await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText("Photographies aériennes");
  await openLayers(page, GROUP);
  await expect(page.getByRole("checkbox", { name: /^Photo aérienne/ })).toBeChecked();
  await expect(page.getByRole("list", { name: "Ce que la photo ne dit pas" })).toContainText("neige et les glaciers");

  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Dolomites/ }).click();
  await expect(explorer(page)).toHaveAttribute("data-basemap", "topo-alpes");
  await expect(page.getByText("La photo aérienne de l’IGN ne couvre que la France", { exact: false })).toBeVisible();
});

test("photo en échec : annoncé, repli sur Topo Alpes, puis nouvel essai", async ({ page, network }) => {
  network.down.add("photo");
  await openMap(page);
  await ecrins(page);
  await choose(page, BASEMAP, "Photo");
  await expect(explorer(page)).toHaveAttribute("data-basemap", "topo-alpes");
  network.down.delete("photo");
  await closeViewMenu(page);
  await page.getByRole("button", { name: "Réessayer la photo" }).click();
  await expect(explorer(page)).toHaveAttribute("data-basemap", "photo");
});

test("traces et relief en échec : annoncés à part, puis rechargés", async ({ page, network }) => {
  network.down.add("traces");
  network.down.add("lidar");
  await openMap(page);
  await ecrins(page);
  // Un cran après l'autre : un second appui pendant le mouvement repartirait du zoom en cours.
  for (const reached of [11.7, 12.7]) {
    await page.getByRole("button", { name: "Zoomer", exact: true }).click();
    await expect.poll(async () => (await readCenter(page)).zoom).toBeGreaterThan(reached);
  }
  await openLayers(page, GROUP);
  await page.getByRole("checkbox", { name: /^Traces de randonnée hivernale/ }).check();
  await page.getByRole("checkbox", { name: /^Relief fin/ }).check();
  await expect(page.getByTestId("ignTraces-notice")).toContainText("n’ont pas chargé");
  await expect(page.getByTestId("ignRelief-notice")).toContainText("n’ont pas chargé");
  network.down.delete("traces");
  network.down.delete("lidar");
  await page.getByRole("button", { name: "Recharger les traces" }).click();
  await page.getByRole("button", { name: "Recharger le relief fin" }).click();
  await expect(page.getByTestId("ignTraces-notice")).toHaveCount(0);
  await expect(page.getByTestId("ignRelief-notice")).toHaveCount(0);
});

test("la page Sources nomme les trois couches", async ({ page }) => {
  await page.goto("/fr/sources");
  await expect(page.getByRole("row", { name: /Traces de randonnée hivernale/ })).toContainText("Petzl");
  await expect(page.getByRole("row", { name: /Photographies aériennes/ })).toContainText("Licence Ouverte");
  await expect(page.getByRole("row", { name: /Relief LiDAR HD/ })).toContainText("France seulement");
});

test("le titre d’une couche affichée n’est pas répété par sa légende", async ({ page }) => {
  await openMap(page);
  await ecrins(page);
  await openLayers(page, GROUP);
  await page.getByRole("checkbox", { name: /^Relief fin/ }).check();
  await page.getByRole("checkbox", { name: /^Photo aérienne/ }).check();
  for (const region of ["Relief fin (LiDAR HD)", "Photo aérienne (IGN)"]) {
    const legend = page.getByRole("region", { name: region });
    await expect(legend).toHaveCount(1);
    // Le titre reste pour les lecteurs d'écran, sans reprendre à l'écran celui de la ligne.
    expect((await legend.getByRole("heading").boundingBox())!.width).toBeLessThanOrEqual(1);
  }
});
