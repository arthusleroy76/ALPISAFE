import AxeBuilder from "@axe-core/playwright";
import { expect, importTrack, openFold, openLayers, openMap, openSearch, test } from "./support";

const START = { latitude: 45.0, longitude: 6.0, accuracy: 5 };

test("Trace sans trace : une question et quatre entrées de même niveau, rien ne part", async ({ page, network }) => {
  await openMap(page);
  await expect(page.getByRole("heading", { name: "D’où vient ta trace ?" })).toBeVisible();
  const names = await page.locator(".trace-tab .entry-title").allTextContents();
  expect(names).toEqual(["Importer un fichier GPX", "Chercher un itinéraire", "Tracer à la main", "Enregistrer avec le GPS"]);
  await expect(page.getByText("ou dépose-le sur la page")).toBeVisible();
  await expect(page.getByText("Contributeurs, non vérifié par AlpiSafe")).toBeVisible();
  await expect(page.getByRole("button", { name: "Enregistrer ma trace" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Chercher les itinéraires autour du centre de la carte" })).toBeHidden();
  const search = page.getByRole("button", { name: /^Chercher un itinéraire/ });
  await expect(search).toHaveAttribute("aria-expanded", "false");
  await search.press("Enter");
  await expect(search).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("button", { name: "Chercher les itinéraires autour du centre de la carte" })).toBeVisible();
  await openFold(page, "Enregistrer avec le GPS");
  await expect(page.getByText("ton navigateur peut arrêter la mesure sans te prévenir", { exact: false })).toBeVisible();
  expect(network.requests.filter((r) => /overpass|camptocamp|itineraires/.test(r.url))).toEqual([]);
});

test("trace ouverte : chiffres, Changer et détails repliés", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await expect(page.locator(".trace-tab .stats dt")).toContainText(["Distance", "Montée", "Descente", "Point haut"]);
  await expect(page.getByRole("button", { name: "Préparer la sortie" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Recentrer sur la trace" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Retirer la trace" })).toBeHidden();
  await expect(page.getByTestId("gradient-legend")).toBeHidden();
  await expect(page.getByRole("button", { name: "Enregistrer ma trace" })).toBeHidden();
  const change = page.getByRole("button", { name: "Changer", exact: true });
  await change.click();
  await expect(change).toHaveAttribute("aria-expanded", "true");
  for (const name of ["Tracer à la main", "Retirer la trace", "Chercher les itinéraires autour du centre de la carte"]) await expect(page.getByRole("button", { name })).toBeVisible();
  await expect(page.getByText("Autre fichier")).toBeVisible();
  await openFold(page, "Raideur et altitudes");
  await expect(page.getByTestId("gradient-legend")).toBeVisible();
  await openFold(page, "Suivi GPS");
  await expect(page.getByRole("button", { name: "Enregistrer ma trace" })).toBeVisible();
});

test("pendant un suivi GPS, son état et l'arrêt restent visibles, trace ouverte comprise", async ({ page, context, baseURL }) => {
  await context.grantPermissions(["geolocation"], { origin: baseURL });
  await context.setGeolocation(START);
  await openMap(page);
  await openFold(page, "Enregistrer avec le GPS");
  await page.getByRole("button", { name: "Enregistrer ma trace" }).click();
  const stop = page.getByRole("button", { name: "Arrêter", exact: false });
  await expect(stop).toBeVisible();
  await expect(page.locator(".fold-toggle").filter({ hasText: "GPS" })).toHaveCount(0);
  await importTrack(page, "montee-fictive.gpx");
  await expect(stop).toBeVisible();
  await page.getByRole("button", { name: "Changer", exact: true }).click();
  await page.getByRole("button", { name: "Tracer à la main" }).click();
  await expect(stop).toBeVisible();
});

test("Explorer : Chercher liste ses lignes repliées, qui gardent leurs résultats", async ({ page }) => {
  await openMap(page);
  await openSearch(page);
  await expect(page.getByRole("heading", { name: "Autour du centre de la carte" })).toBeVisible();
  await expect(page.locator(".folds:visible .fold-title")).toHaveText(["Refuges et cabanes", "Domaines skiables", "Parkings", "Webcams", "Massifs"]);
  await openFold(page, "Refuges et cabanes");
  await page.getByRole("button", { name: "Autour du centre de la carte" }).click();
  const list = page.getByRole("list", { name: "Hébergements trouvés" });
  await expect(list).toBeVisible();
  const refuges = page.getByRole("button", { name: /^Refuges et cabanes/ });
  await refuges.click();
  await expect(list).toBeHidden();
  await openLayers(page);
  await openSearch(page);
  await refuges.click();
  await expect(list).toBeVisible();
});

test("Explorer : Couches compte les couches ajoutées, les retire et dit heure et nature de la météo", async ({ page }) => {
  await openMap(page);
  await openLayers(page, "Météo animée", "Glaciers");
  await expect(page.getByRole("button", { name: "Couches · 0" })).toBeVisible();
  await page.getByRole("radio", { name: /Pluie sur 1 h/ }).check();
  await page.getByRole("checkbox", { name: "Contours des glaciers en 2023 (Suisse)" }).check();
  await expect(page.getByRole("button", { name: "Couches · 2" })).toBeVisible();
  const shown = page.getByRole("list", { name: "Affichées maintenant" });
  await expect(shown.getByRole("listitem")).toHaveCount(2);
  await expect(shown).toContainText("prévision du modèle");
  await shown.getByRole("button", { name: /^Retirer.*Pluie/ }).click();
  await expect(page.getByRole("button", { name: "Couches · 1" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Barre de temps" })).toHaveCount(0);
});

test("les adresses ouvrent la bonne section dépliée", async ({ page }) => {
  await page.goto("/fr/carte?onglet=explorer&section=refuges");
  await expect(page.getByRole("button", { name: "Autour du centre de la carte" })).toBeVisible();
  await page.goto("/fr/carte?onglet=couches&section=glaciers");
  await expect(page.getByRole("checkbox", { name: "Contours des glaciers en 2023 (Suisse)" })).toBeVisible();
});

test("sur téléphone, « Changer de couche » depuis la barre de temps ouvre Explorer > Couches", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openMap(page);
  await openLayers(page, "Météo animée");
  await page.getByRole("radio", { name: /Pluie sur 1 h/ }).check();
  const change = page.getByRole("button", { name: "Changer de couche" });
  expect((await change.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.getByRole("tab", { name: "Trace" }).click();
  await page.getByRole("button", { name: "Réduire le panneau" }).click();
  await change.click();
  await expect(page.getByRole("tab", { name: "Explorer" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("radio", { name: /Pluie sur 1 h/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("sans violation d'accessibilité : Trace, Changer et les deux vues d'Explorer", async ({ page }) => {
  // Sans mouvement : le contraste se mesure une fois les couleurs posées, pas au milieu d'une transition.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openMap(page);
  const check = async () => expect((await new AxeBuilder({ page }).include(".explorer").analyze()).violations.map((v) => v.id)).toEqual([]);
  await check();
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("button", { name: "Changer", exact: true }).click();
  await check();
  await openSearch(page, "Massifs");
  await check();
  await openLayers(page, "Glaciers", "Détails du fond Topo Alpes");
  await check();
});

test("un tracé à la main en cours n'est pas effacé sans confirmation par le suivi arrêté", async ({ page, context, baseURL }) => {
  await openMap(page);
  await context.grantPermissions(["geolocation"], { origin: baseURL });
  await context.setGeolocation(START);
  await openFold(page, "Enregistrer avec le GPS");
  await page.getByRole("button", { name: "Enregistrer ma trace" }).click();
  const distance = page.getByTestId("live-distance");
  await expect(distance).toHaveText("0 m");
  await context.setGeolocation({ ...START, latitude: 45.001 });
  await expect(distance).not.toHaveText("0 m");
  await page.getByRole("button", { name: "Arrêter l’enregistrement" }).click();
  await page.getByRole("button", { name: "Tracer à la main" }).click();
  await page.getByRole("button", { name: "Ajouter le centre de la carte" }).click();
  const points = page.getByRole("list", { name: "Points du tracé" }).getByRole("listitem");
  await expect(points).toHaveCount(1);
  await page.getByRole("button", { name: "Ouvrir comme trace" }).click();
  await expect(page.getByText("Un tracé à la main est en cours", { exact: false })).toBeVisible();
  await expect(points).toHaveCount(1);
});

test("le titre de Trace garde sa taille de titre", async ({ page }) => {
  await openMap(page);
  await expect(page.getByRole("heading", { name: "D’où vient ta trace ?" })).toHaveCSS("font-size", "20px");
});

test("depuis les couches, chercher des domaines skiables déplie la ligne et y place le clavier", async ({ page }) => {
  await openMap(page);
  await openLayers(page);
  await openFold(page, "Pentes et domaines skiables");
  await page.getByRole("button", { name: "Chercher des domaines skiables" }).press("Enter");
  await expect(page.getByRole("button", { name: /^Domaines skiables/ })).toBeFocused();
});
