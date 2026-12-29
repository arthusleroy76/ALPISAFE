import { center, choose, expect, explorer, importTrack, openLayers, openMap, openSearch, readCenter, seeWholeArc, test, type Network } from "./support";

const asked = (network: Network) => network.requests.filter((r) => r.url.includes("SLOPES.MOUNTAIN"));
const BASEMAP = "Fond de carte";
const SLOPES = /^Pentes de plus de 30° \(IGN\)/;

test("éteinte par défaut : aucune image des pentes n'est demandée", async ({ page, network }) => {
  await openMap(page);
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Écrins/ }).click();
  await openLayers(page, "Pentes et domaines skiables");
  await expect(page.getByRole("checkbox", { name: SLOPES })).not.toBeChecked();
  await expect(page.getByText("France seulement").first()).toBeVisible();
  await page.waitForTimeout(1500);
  expect(asked(network)).toEqual([]);
  await expect(page.getByTestId("slopes-key")).toHaveCount(0);
});

test("allumée sur une vue large : rien n'est demandé et la carte le dit", async ({ page, network }) => {
  await openMap(page);
  await seeWholeArc(page);
  await openLayers(page, "Pentes et domaines skiables");
  await page.getByRole("checkbox", { name: SLOPES }).check();
  // La vue de tout l'arc est centrée hors de France.
  await expect(page.getByTestId("slopes-notice")).toContainText("France seulement");
  await page.waitForTimeout(1500);
  expect(asked(network)).toEqual([]);
  await expect(page.getByTestId("slopes-key")).toHaveCount(0);

  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Écrins/ }).click();
  await expect(center(page)).toContainText("44.9200, 6.3300 · zoom 10.8");
  await expect(page.getByTestId("slopes-notice")).toHaveCount(0);
  await page.getByRole("button", { name: "Dézoomer" }).click();
  await expect(page.getByTestId("slopes-notice")).toContainText("à partir du zoom 10,5");
  await expect(page.getByTestId("slopes-key")).toHaveCount(0);
});

test("allumée en France : légende écrite, limites, sur les deux fonds, choix mémorisé", async ({ page, network }) => {
  await openMap(page);
  await importTrack(page, "deux-segments-fictif.gpx");
  await expect(page.getByTestId("stat-distance")).toBeVisible();
  await openLayers(page, "Pentes et domaines skiables");
  await page.getByRole("checkbox", { name: SLOPES }).check();

  const legend = page.getByRole("list", { name: "Classes de pente" });
  await expect(legend.getByRole("listitem")).toHaveText(["30 à 35° (jaune)", "35 à 40° (orange)", "40 à 45° (rouge)", "plus de 45° (mauve)"]);
  const limits = page.getByRole("list", { name: "Ce que les pentes ne disent pas" });
  for (const words of ["ni l’état de la neige ni un danger d’avalanche", "corniches", "au-dessus et en dessous", "à la date du relevé", "n’y lis rien"]) await expect(limits).toContainText(words);
  await expect(page.getByText("Ce n’est pas une zone sans risque").filter({ visible: true })).not.toHaveCount(0);

  const key = page.getByTestId("slopes-key");
  await expect(key).toContainText("Pente du terrain");
  for (const words of ["30 à 35° jaune", "plus de 45° mauve", "pas un danger d’avalanche"]) await expect(key).toContainText(words);
  await expect(page.getByTestId("slopes-notice")).toHaveCount(0);
  await expect.poll(() => asked(network).length).toBeGreaterThan(0);
  expect(asked(network).every((r) => new URL(r.url).hostname === "data.geopf.fr" && r.method === "GET")).toBe(true);

  for (const basemap of ["IGN topo", "Topo Alpes"]) {
    await choose(page, BASEMAP, basemap);
    await expect(page.getByRole("checkbox", { name: SLOPES })).toBeChecked();
    await expect(key).toBeVisible();
    await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText("Pentes : © IGN – Carte des pentes");
  }
  await expect(page.locator(".explorer")).not.toContainText(/\bsûre?s?\b|feu vert/i);

  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await openLayers(page, "Pentes et domaines skiables");
  await expect(page.getByRole("checkbox", { name: SLOPES })).toBeChecked();

  await page.getByRole("checkbox", { name: SLOPES }).uncheck();
  await expect(key).toHaveCount(0);
  await expect(page.locator(".maplibregl-ctrl-attrib")).not.toContainText("Pentes :");
});

test("hors de France, la carte dit que l'absence de couleur ne veut rien dire", async ({ page }) => {
  await openMap(page);
  await openLayers(page, "Pentes et domaines skiables");
  await page.getByRole("checkbox", { name: SLOPES }).check();
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Alpes valaisannes/ }).click();
  await expect(center(page)).toContainText("45.9900, 7.7200");
  await expect(page.getByTestId("slopes-notice")).toContainText("France seulement");
  await expect(page.getByTestId("slopes-notice")).toContainText("l’absence de couleur ne veut rien dire");
  await page.getByRole("button", { name: /Écrins/ }).click();
  await expect(page.getByTestId("slopes-notice")).toHaveCount(0);
});

test("pentes en échec : annoncé à part, le fond IGN reste affiché, puis nouvel essai", async ({ page, network }) => {
  network.down.add("slopes");
  await openMap(page);
  await choose(page, BASEMAP, "IGN topo");
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Écrins/ }).click();
  await expect.poll(async () => (await readCenter(page)).zoom).toBeGreaterThan(10.5);
  await openLayers(page, "Pentes et domaines skiables");
  await page.getByRole("checkbox", { name: SLOPES }).check();
  const notice = page.getByTestId("slopes-notice");
  await expect(notice).toContainText("n’ont pas chargé");
  // Bien plus de quatre échecs : le fond IGN, servi par le même hôte, n'est pas mis en cause.
  await expect.poll(() => asked(network).length).toBeGreaterThanOrEqual(4);
  await page.waitForTimeout(800);
  await expect(explorer(page)).toHaveAttribute("data-basemap", "ign");
  await expect(page.getByText("Le service IGN ne répond pas", { exact: false })).toHaveCount(0);

  network.down.delete("slopes");
  const before = asked(network).length;
  await page.getByRole("button", { name: "Recharger les pentes" }).click();
  await expect(notice).toHaveCount(0);
  await expect.poll(() => asked(network).length).toBeGreaterThan(before);
  await page.waitForTimeout(800);
  await expect(notice).toHaveCount(0);
});

test("la page Sources dit d'où viennent les pentes, sous quelle licence, et ce qui manque", async ({ page }) => {
  await page.goto("/fr/sources");
  const row = page.getByRole("row", { name: /Carte des pentes/ });
  for (const words of ["France seulement", "IGN", "Licence Ouverte", "date de mise à jour non publiée"]) await expect(row).toContainText(words);
  await expect(page.getByRole("article")).toContainText("Une pente n’est ni l’état de la neige ni un danger d’avalanche");
  await expect(page.getByRole("article")).toContainText("Pentes publiées par un institut hors de France");
  // Les orientations sont branchées : calculées par AlpiSafe sur le relief de Mapterhorn.
  await expect(page.getByRole("row", { name: /Mapterhorn/ })).toContainText("orientation des versants (calculée par AlpiSafe");
});
