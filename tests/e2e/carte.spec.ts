import { center, choose, closeViewMenu, expect, expectSameFraming, explorer, importTrack, isUncovered, openFold, openLayers, openMap, openSearch, openViewMenu, pointAtVisibleCenter, readCenter, test, explorerShown } from "./support";

const BASEMAP = "Fond de carte";
const MODE = "Vue en deux ou trois dimensions";

test("importer une trace puis alterner IGN 2D, IGN 3D et Topo Alpes sans rien perdre", async ({ page, network }) => {
  await openMap(page);
  await expect(explorer(page)).toHaveAttribute("data-basemap", "topo-alpes");
  await importTrack(page, "deux-segments-fictif.gpx");

  await expect(page.getByRole("heading", { name: "Fixture fictive à deux segments" })).toBeVisible();
  await expect(page.getByTestId("stat-ascent")).toHaveText("+ 190 m");
  await expect(page.getByTestId("stat-descent")).toHaveText("− 30 m");
  await expect(center(page)).toContainText("45.9");
  const slider = page.getByRole("slider", { name: "Position sur le profil altimétrique" });
  await slider.focus();
  await page.keyboard.press("End");
  await expect(page.getByTestId("profile-readout")).toContainText(/altitude 1\s210\sm/);
  await expect(page.getByTestId("profile-readout")).toContainText("%");
  await expect(slider).toHaveAttribute("aria-valuetext", /%/);
  await expect(page.getByText("Couleurs : raideur du chemin, pas la pente du terrain.")).toBeVisible();
  await openFold(page, "Raideur et altitudes");
  await expect(page.getByTestId("gradient-legend")).toContainText("Raideur du chemin");
  await expect(page.getByTestId("gradient-legend")).toContainText("pas la pente du terrain");
  await expect(page.getByText("Les traits verticaux en tirets", { exact: false })).toBeVisible();

  await page.waitForTimeout(1200);
  const framing = await readCenter(page);
  const distance = await page.getByTestId("stat-distance").textContent();

  for (const [basemap, mode] of [["IGN topo", "2D"], ["IGN topo", "3D"], ["Topo Alpes", "3D"], ["Topo Alpes", "2D"]] as const) {
    await choose(page, BASEMAP, basemap);
    await choose(page, MODE, mode);
    await expect(explorer(page)).toHaveAttribute("data-basemap", basemap === "IGN topo" ? "ign" : "topo-alpes");
    await expect(explorer(page)).toHaveAttribute("data-mode", mode.toLowerCase());
    await expectSameFraming(page, framing);
    await expect(page.getByTestId("stat-distance")).toHaveText(distance!);
    await expect(page.getByTestId("profile-readout")).toContainText(/altitude 1\s210\sm/);
  }
  expect(network.requests.some((r) => r.url.includes("data.geopf.fr"))).toBe(true);
  expect(network.requests.some((r) => r.url.includes("tiles.mapterhorn.com"))).toBe(true);
});

test("panneau de travail à gauche, carte à droite, un trait fin les sépare ; « Agrandir » donne toute la page à la carte", async ({ page }) => {
  await openMap(page);
  const panel = (await page.locator(".panel").boundingBox())!;
  expect(panel.x).toBe(0);
  expect(Math.round(panel.width)).toBe(512);
  expect(await page.locator(".map-area").boundingBox()).toMatchObject({ x: panel.width, width: 1280 - panel.width });
  await page.getByRole("button", { name: "Agrandir la carte" }).click();
  expect(await page.locator(".map-area").boundingBox()).toEqual({ x: 0, y: 0, width: 1280, height: 800 });
  await page.getByRole("button", { name: "Revenir à la sortie" }).click();
  const edges = await page.evaluate(() => {
    const css = (selector: string) => getComputedStyle(document.querySelector(selector)!);
    return {
      header: css(".site-header").borderBottomWidth,
      panel: css(".panel").borderRightWidth,
      shadow: css(".panel").boxShadow,
      overflow: document.documentElement.scrollHeight - window.innerHeight,
    };
  });
  expect(edges).toEqual({ header: "1px", panel: "1px", shadow: "none", overflow: 0 });
});

test("rien n'est caché sous le panneau ou l'en-tête : commandes, échelle et sources", async ({ page }) => {
  await openMap(page);
  for (const selector of [".map-menu-button", '[aria-label="Zoomer"]', ".maplibregl-ctrl-scale", ".maplibregl-ctrl-attrib", ".overlay-panel-toggle", ".tabs", ".theme-toggle"]) {
    expect(await isUncovered(page.locator(selector)), selector).toBe(true);
  }
});

test("la trace importée est cadrée au milieu de la partie visible, panneau ouvert ou carte agrandie", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "ligne-fictive.gpx");
  await expect(page.getByTestId("stat-distance")).toBeVisible();
  await pointAtVisibleCenter(page);
  await expect(page.getByTestId("profile-readout")).toContainText(/altitude 1\s100\sm/);

  await page.getByRole("button", { name: "Agrandir la carte" }).click();
  await expect(page.getByRole("tab", { name: "Sortie" })).toBeHidden();
  expect((await page.locator(".overlay-panel-toggle").boundingBox())!.x).toBeLessThan(20);
  await page.getByRole("button", { name: "Recentrer la carte sur la trace" }).click();
  await page.getByRole("button", { name: "Revenir à la sortie" }).click();
  await expect(page.getByRole("tab", { name: "Sortie" })).toBeVisible();
});

test("un gros fichier GPX se lit dans un worker, puis s'affiche comme les autres", async ({ page }) => {
  await openMap(page);
  const workers: string[] = [];
  page.on("worker", (worker) => workers.push(worker.url()));
  const points = Array.from({ length: 6000 }, (_, i) => `<trkpt lat="${(45.9 + i * 2e-5).toFixed(6)}" lon="${(6.87 + i * 2e-5).toFixed(6)}"><ele>${1000 + (i % 400)}</ele></trkpt>`).join("");
  const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="essai"><trk><name>Grosse trace fictive</name><trkseg>${points}</trkseg></trk></gpx>`;
  await page.locator('input[type="file"]').first().setInputFiles({ name: "grosse-fictive.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx) });
  await expect(page.getByTestId("stat-distance")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Grosse trace fictive" })).toBeVisible();
  // La carte a lancé les siens avant l'écoute : le seul worker vu ici est celui de l'analyse.
  expect(workers, "worker de l'analyse GPX").toHaveLength(1);
});

test("la trace reste sur l'appareil : aucun envoi, aucun hôte inattendu", async ({ page, network, baseURL }) => {
  await openMap(page);
  await importTrack(page, "deux-segments-fictif.gpx");
  await expect(page.getByTestId("stat-distance")).toBeVisible();
  await page.waitForTimeout(1500);
  expect(network.unexpected).toEqual([]);
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
  expect(network.requests.filter((r) => r.url.startsWith(baseURL!) && /gpx|45\.9|6\.87|Fixture/i.test(new URL(r.url).search))).toEqual([]);
});

test("hors couverture IGN, Topo Alpes prend le relais et l'IGN revient en France", async ({ page }) => {
  await openMap(page);
  await choose(page, BASEMAP, "IGN topo");
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Alpes valaisannes/ }).click();
  await expect(explorer(page)).toHaveAttribute("data-basemap", "topo-alpes");
  await expect(page.getByText("L'IGN ne couvre pas cette zone", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: /Écrins/ }).click();
  await expect(explorer(page)).toHaveAttribute("data-basemap", "ign");
});

test("IGN injoignable : repli annoncé, trace conservée, nouvel essai possible", async ({ page, network }) => {
  network.down.add("ign");
  await openMap(page);
  await importTrack(page, "deux-segments-fictif.gpx");
  await choose(page, BASEMAP, "IGN topo");
  await closeViewMenu(page);
  await expect(page.getByText("Le service IGN ne répond pas", { exact: false })).toBeVisible();
  await expect(explorer(page)).toHaveAttribute("data-basemap", "topo-alpes");
  await expect(page.getByTestId("stat-ascent")).toHaveText("+ 190 m");
  network.down.delete("ign");
  await page.getByRole("button", { name: "Réessayer l’IGN" }).click();
  await expect(explorer(page)).toHaveAttribute("data-basemap", "ign");
});

test("relief indisponible dès le départ : la carte reste en 2D avec la trace et son profil", async ({ page, network }) => {
  network.down.add("terrain");
  await openMap(page);
  await importTrack(page, "deux-segments-fictif.gpx");
  await expect(page.getByText("Le relief ne se charge pas", { exact: false })).toBeVisible();
  await expect(explorer(page)).toHaveAttribute("data-mode", "2d");
  await openViewMenu(page);
  await expect(page.getByRole("radio", { name: "3D" })).toBeDisabled();
  await expect(page.getByRole("slider")).toBeVisible();
});

test("relief perdu pendant la 3D : retour en 2D, puis nouvel essai", async ({ page, network }) => {
  await openMap(page);
  await choose(page, MODE, "3D");
  await expect(explorer(page)).toHaveAttribute("data-mode", "3d");
  network.down.add("terrain");
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Dolomites/ }).click();
  await expect(page.getByText("Le relief ne se charge pas", { exact: false })).toBeVisible();
  await expect(explorer(page)).toHaveAttribute("data-mode", "2d");
  network.down.delete("terrain");
  await page.getByRole("button", { name: "Réessayer le relief" }).click();
  await openViewMenu(page);
  await expect(page.getByRole("radio", { name: "3D" })).toBeEnabled();
});

test("un fichier refusé s'explique sans effacer la trace affichée", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "deux-segments-fictif.gpx");
  await expect(page.getByTestId("stat-ascent")).toBeVisible();
  await importTrack(page, "invalide.gpx");
  await expect(page.getByRole("alert").filter({ hasText: "n'est pas un GPX lisible" })).toBeVisible();
  await expect(page.getByTestId("stat-ascent")).toHaveText("+ 190 m");
});

test("sans altitude, rien n'est inventé", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "sans-altitude-fictif.gpx");
  await expect(page.getByTestId("stat-ascent")).toHaveText("Inconnue");
  await expect(page.getByText("Pas d'altitude dans ce fichier", { exact: false })).toBeVisible();
  await expect(page.getByRole("slider")).toHaveCount(0);
});

test("la trace de démonstration est annoncée comme fictive", async ({ page }) => {
  await openMap(page);
  await page.getByRole("button", { name: "Essayer avec une trace fictive" }).click();
  await expect(page.getByText("Trace fictive de démonstration", { exact: false })).toBeVisible();
  await expect(page.getByRole("heading", { name: /DÉMO FICTIVE/ })).toBeVisible();
});

test("les choix d'affichage sont mémorisés, pas la trace", async ({ page }) => {
  // Relief 3D rendu sans carte graphique sur la CI : le rechargement y a dépassé 60 s (runs #59 et #68).
  test.slow();
  await openMap(page);
  await choose(page, BASEMAP, "IGN topo");
  await choose(page, MODE, "3D");
  await importTrack(page, "deux-segments-fictif.gpx");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(explorer(page)).toHaveAttribute("data-mode", "3d");
  await openViewMenu(page);
  await expect(page.getByRole("radio", { name: "IGN topo" })).toBeChecked();
  await expect(page.getByTestId("stat-ascent")).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/45\.9|Fixture/);
});

test("clavier : les onglets, le fond et le panneau se pilotent sans souris", async ({ page }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Sortie" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Conditions" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Organisation" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Lieux et couches", exact: true }).press("Enter");
  await explorerShown(page);
  // Sans souris : la vue « Couches », puis le groupe, puis la case.
  await page.getByRole("button", { name: "Couches · 0" }).press("Enter");
  await page.getByRole("button", { name: "Détails du fond Topo Alpes" }).press("Enter");
  await page.getByRole("checkbox", { name: "Sommets et cols" }).press("Space");
  await expect(page.getByRole("checkbox", { name: "Sommets et cols" })).not.toBeChecked();
  await page.getByRole("button", { name: "Fond de carte et vue 2D ou 3D" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "IGN topo" })).toBeChecked();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Agrandir la carte" }).press("Enter");
  await expect(page.locator(".panel")).toBeHidden();
  await expect(page.getByRole("button", { name: "Revenir aux lieux et couches" })).toBeVisible();
});

test("couches : eau, abris, crêtes et transports s'activent, avec leur zoom et leurs limites", async ({ page }) => {
  await openMap(page);
  await openLayers(page, "Détails du fond Topo Alpes");
  const water = page.getByRole("checkbox", { name: /^Points d’eau/ });
  await expect(water).not.toBeChecked();
  await expect(page.getByText("à partir du zoom 14").first()).toBeVisible();
  await expect(page.getByRole("list", { name: "Ce que ces couches ne disent pas" })).toContainText("ne sont pas vérifiés");
  for (const name of [/^Points d’eau/, /^Abris/, /^Crêtes et arêtes/, /^Gares et arrêts/]) await page.getByRole("checkbox", { name }).check();
  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await openLayers(page, "Détails du fond Topo Alpes");
  await expect(water).toBeChecked();
});

test.describe("préférences du système", () => {
  test.use({ reducedMotion: "reduce" });
  test("réduire les animations : le déplacement est immédiat", async ({ page }) => {
    await openMap(page);
    await openSearch(page, "Massifs");
    await page.getByRole("button", { name: /Dolomites/ }).click();
    await expect(center(page)).toContainText("46.4400, 11.8500", { timeout: 600 });
  });
});

test("sans WebGL 2, la trace et son profil restent lisibles", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith("webgl") ? null : (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await page.goto("/fr/carte/outils");
  await expect(page.getByText("Ce navigateur ne peut pas dessiner la carte", { exact: false })).toBeVisible();
  await importTrack(page, "deux-segments-fictif.gpx");
  await expect(page.getByTestId("stat-ascent")).toHaveText("+ 190 m");
  await expect(page.getByRole("slider")).toBeVisible();
});


test("la carte à côté : fond et 2D/3D dans le menu « Fond de carte », sources derrière « i », au moins 70 % de carte", async ({ page }) => {
  await openMap(page);
  await expect(center(page)).toContainText("45.5500, 6.5500");
  await expect(center(page)).toContainText("zoom 8.0");
  const window = page.locator(".map-area");
  // MapLibre ouvre les sources au chargement du style ; on les referme, la mesure attend.
  await expect(page.locator(".maplibregl-ctrl-attrib")).not.toHaveAttribute("open", "");
  // Rien de fond ni de 2D/3D sur la carte tant que le menu est fermé.
  await expect(page.getByRole("radio", { name: "IGN topo" })).toHaveCount(0);
  await expect(page.getByTestId("active-basemap")).toHaveCount(0);

  const share = await window.evaluate((area) => {
    const box = area.getBoundingClientRect();
    const chrome = [...area.querySelectorAll(".overlay-top > *, .overlay-status > *, .overlay-camera, .overlay-center, .maplibregl-ctrl-bottom-left, .maplibregl-ctrl-bottom-right")]
      .map((item) => item.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
    let free = 0;
    for (let x = box.left; x < box.right; x += 4) for (let y = box.top; y < box.bottom; y += 4) { if (!chrome.some((b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom)) free += 1; }
    return (free * 16) / (box.width * box.height);
  });
  expect(share).toBeGreaterThanOrEqual(0.7);

  // Les sources restent atteignables : le bouton « i » les ouvre, avec les mentions du fond et du relief, séparées.
  const credit = page.locator(".maplibregl-ctrl-attrib-button");
  await expect(credit).toBeVisible();
  await expect(credit).toHaveAttribute("title", "Afficher les sources");
  await credit.click();
  await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText("OpenFreeMap");
  await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText("Mapterhorn");

  const menu = page.getByRole("button", { name: "Fond de carte et vue 2D ou 3D" });
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("active-basemap")).toContainText("Topo Alpes");
  await choose(page, BASEMAP, "IGN topo");
  await expect(explorer(page)).toHaveAttribute("data-basemap", "ign");
  await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText("© IGN");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(menu).toBeFocused();
});
