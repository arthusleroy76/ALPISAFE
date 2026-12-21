import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { ROUTES_WARNING } from "../../src/domain/routes/routes";
import { expect, goToStep, importTrack, openFold, openMap, readCenter, settled, test, type Network } from "./support";

const asked = (network: Network) =>
  network.requests.filter((r) => new URL(r.url).pathname.startsWith("/api/itineraires") || r.url.startsWith("https://overpass-api.de")).map((r) => new URL(r.url));
const section = (page: Page) => page.getByRole("region", { name: "Itinéraires en ligne" });
const search = (page: Page) => section(page).getByRole("button", { name: "Chercher les itinéraires autour du centre de la carte" });
const results = (page: Page) => section(page).getByRole("list", { name: "Itinéraires trouvés" }).getByRole("button");
const row = (page: Page, name: string) => results(page).filter({ hasText: name });
const sheet = (page: Page) => section(page).getByRole("article");
const LAUTARET = "Refuge Adèle Planchard : depuis le Col du Lautaret";
const GR54 = "GR 54 · Tour de l'Oisans et Écrins";
const SANS_TRACE = "Pic de Neige Cordier : Itinéraire bis";

/** Les itinéraires sont dans l'onglet Trace, ouvert par défaut. */
async function openPlaces(page: Page) {
  await openMap(page);
  await expect(page.getByRole("tab", { name: "Trace" })).toHaveAttribute("aria-selected", "true");
  await openFold(page, "Chercher un itinéraire");
}

async function expectNoAxeViolation(page: Page) {
  await settled(page);
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
}

/** Aucun mot qui vaudrait un feu vert, où que ce soit dans la section. */
async function expectNoGreenLightIn(where: Locator) {
  const text = (await where.innerText()).toLowerCase();
  for (const word of ["sûr", "recommandé", "praticable", "ouvert"]) expect(text, word).not.toContain(word);
}
const expectNoGreenLight = (page: Page) => expectNoGreenLightIn(section(page));

test("rien ne part avant le bouton, puis une liste des deux sources, triée par distance", async ({ page, network }) => {
  await openPlaces(page);
  await section(page).getByText("Ce qui part", { exact: true }).click();
  await expect(section(page).getByText("un rectangle autour du centre part chez camptocamp et OpenStreetMap", { exact: false })).toBeVisible();
  // Sans activité choisie pour la sortie, le filtre cherche toutes les activités.
  await expect(section(page).getByRole("combobox", { name: "Activité cherchée" })).toHaveValue("");
  await page.waitForTimeout(600);
  expect(asked(network)).toEqual([]);

  await search(page).click();
  await expect(row(page, LAUTARET)).toBeVisible();
  await expect(row(page, LAUTARET).locator(".pill")).toHaveText("camptocamp");
  await expect(row(page, LAUTARET)).toContainText("T3 · T (CAS)");
  await expect(row(page, LAUTARET)).toContainText("D+ 1 450 m");
  await expect(row(page, SANS_TRACE)).toContainText("sans tracé");
  await expect(row(page, GR54).locator(".pill")).toHaveText("OpenStreetMap");
  await expect(row(page, GR54)).toContainText("non coté");
  await expect(section(page).getByRole("status")).toContainText("du plus proche au plus loin : l’ordre ne dit rien de leur qualité");
  await expectNoGreenLight(page);
  await expectNoAxeViolation(page);

  const urls = asked(network);
  expect(urls.map((url) => url.hostname === "overpass-api.de" ? "overpass" : url.pathname).sort()).toEqual(["/api/itineraires/c2c", "overpass"]);
  const relay = urls.find((url) => url.pathname === "/api/itineraires/c2c")!;
  expect([...relay.searchParams.keys()].sort()).toEqual(["activity", "bbox"]);
  expect(relay.searchParams.get("activity")).toBe("");
  expect(network.unexpected).toEqual([]);
});

test("la fiche camptocamp : avertissement, date ancienne, cotations, liens et attribution", async ({ page, network }) => {
  await openPlaces(page);
  await search(page).click();
  await row(page, LAUTARET).click();
  const card = sheet(page);
  await expect(card.getByRole("heading", { name: LAUTARET })).toBeFocused();
  await expect(card).toContainText(ROUTES_WARNING);
  await expect(card).toContainText("Fiche modifiée le 6 novembre 2020");
  await expect(card).toContainText("ancienne");
  await expect(card).toContainText("T3 · T (CAS)");
  await expect(card).toContainText("PD+ · ski, Labande globale");
  await expect(card.getByRole("link", { name: "Itinéraire © contributeurs de camptocamp.org, CC BY-SA" })).toHaveAttribute("href", "https://www.camptocamp.org/routes/history/845733/fr");
  await expect(card.getByRole("link", { name: /Voir la fiche sur camptocamp.org/ })).toHaveAttribute("href", "https://www.camptocamp.org/routes/845733");
  await expect(card.getByRole("link", { name: /Sorties récentes/ })).toHaveAttribute("rel", "noopener");
  await expect(card.getByRole("button", { name: "Voir sur la carte" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Préparer cette sortie" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Remplacer ma trace" })).toHaveCount(0);
  expect(asked(network).filter((url) => url.searchParams.get("id")).map((url) => url.searchParams.get("id"))).toEqual(["845733"]);
  await expectNoGreenLight(page);
  await expectNoAxeViolation(page);

  await card.getByRole("button", { name: "Revenir à la liste" }).click();
  // Le clavier reprend là où il était : sur l'itinéraire qu'on vient de fermer.
  await expect(row(page, LAUTARET)).toBeFocused();
});

test("un itinéraire sans tracé n'offre que ses liens", async ({ page }) => {
  await openPlaces(page);
  await search(page).click();
  await row(page, SANS_TRACE).click();
  const card = sheet(page);
  await expect(card).toContainText(ROUTES_WARNING);
  await expect(card).toContainText("Date de modification inconnue");
  await expect(card).toContainText("Sans tracé");
  await expect(card.getByRole("link", { name: /Voir la fiche sur camptocamp.org/ })).toHaveAttribute("href", "https://www.camptocamp.org/routes/525645");
  await expect(card.getByRole("button", { name: "Préparer cette sortie" })).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Voir sur la carte" })).toHaveCount(0);
});

test("la fiche OpenStreetMap : date de la liste des chemins, attribution ODbL, rien à charger hors de la zone", async ({ page }) => {
  await openPlaces(page);
  await search(page).click();
  await row(page, GR54).click();
  const card = sheet(page);
  await expect(card).toContainText(ROUTES_WARNING);
  await expect(card).toContainText("liste des chemins modifiée le 8 décembre 2026 (les chemins eux-mêmes peuvent l'avoir été depuis)");
  await expect(card.getByRole("link", { name: "© contributeurs OpenStreetMap, ODbL" })).toHaveAttribute("href", "https://www.openstreetmap.org/relation/2909096");
  // La carte est centrée loin du GR 54 : aucun de ses chemins n'est dans la zone cherchée.
  await expect(card).toContainText("Sans tracé dans la zone cherchée");
  await expect(card.getByRole("button", { name: "Préparer cette sortie" })).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Voir sur la carte" })).toHaveCount(0);
  await expectNoGreenLight(page);
});

test("la carte posée sur le GR 54 : seule la partie autour de la zone est proposée, et c'est dit", async ({ page }) => {
  await openPlaces(page);
  // Le lieu se cherche dans Explorer ; les itinéraires, dans Trace.
  await page.getByRole("tab", { name: "Explorer" }).click();
  const field = page.getByRole("searchbox", { name: /Nom d’un sommet/ });
  await field.fill("col fictif");
  await field.press("Enter");
  await page.getByRole("button", { name: /Col Fictif/ }).click();
  await expect.poll(async () => {
    const { lat, lng } = await readCenter(page);
    return Math.abs(lat - 45.0641) < 0.002 && Math.abs(lng - 6.4079) < 0.002;
  }).toBe(true);
  await page.getByRole("tab", { name: "Trace" }).click();
  await search(page).click();
  await row(page, GR54).click();
  const card = sheet(page);
  await expect(card).toContainText("seule la partie autour de la zone cherchée est chargée");
  await expect(card.getByRole("button", { name: "Voir sur la carte" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Préparer cette sortie" })).toBeVisible();
  await expect(card).not.toContainText("Sans tracé");
});

test("avec une trace ouverte : remplacer, en le disant, ou garder en variante", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Trace" }).click();
  await page.getByRole("button", { name: "Changer", exact: true }).click();
  await search(page).click();
  await row(page, LAUTARET).click();
  const card = sheet(page);
  await expect(card.getByRole("button", { name: "Remplacer ma trace" })).toBeVisible();
  await expect(card).toContainText("la préparation en cours repart de zéro ; « En variante » la garde");
  await expect(card.getByRole("button", { name: "En variante" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Préparer cette sortie" })).toHaveCount(0);
});

test("« Voir sur la carte » cadre l'itinéraire sans changer d'onglet ni de trace", async ({ page }) => {
  await openPlaces(page);
  await search(page).click();
  await row(page, LAUTARET).click();
  const before = await readCenter(page);
  await sheet(page).getByRole("button", { name: "Voir sur la carte" }).click();
  await expect.poll(async () => (await readCenter(page)).zoom).toBeGreaterThan(before.zoom + 2);
  await expect(page.getByRole("tab", { name: "Trace" })).toHaveAttribute("aria-selected", "true");
  await expect(sheet(page).getByRole("heading", { name: LAUTARET })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tracer à la main" })).toBeVisible();
});

test("« Préparer cette sortie » ouvre l'onglet Trace avec l'itinéraire et ses altitudes du relief", async ({ page, network }) => {
  await openPlaces(page);
  await search(page).click();
  await row(page, LAUTARET).click();
  await sheet(page).getByRole("button", { name: "Préparer cette sortie" }).click();
  await expect(page.getByRole("tab", { name: "Trace" })).toHaveAttribute("aria-selected", "true");
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByRole("heading", { name: LAUTARET, level: 2 })).toBeVisible();
  await expect(panel).toContainText("camptocamp-845733.gpx");
  await expect(panel.locator(".stats-wide")).toContainText("du relief");
  await expect(panel.locator(".stats-wide")).toContainText("1 500 m à 1 500 m");
  // La légende du profil dit la même chose que la pastille.
  await expect(panel.locator("figure.profile figcaption")).toContainText("altitudes du relief");
  await expect(panel.locator("figure.profile figcaption")).not.toContainText("du fichier");
  await expect(panel).not.toContainText("Pas d'altitude dans ce fichier");
  // L'avertissement suit la trace : toujours visible, rien pour le refermer.
  const origin = panel.getByRole("group", { name: "Provenance du tracé" });
  await expect(origin.getByText(ROUTES_WARNING)).toBeVisible();
  await expect(origin.getByRole("button")).toHaveCount(0);
  await expect(panel.getByRole("button", { name: /fermer|masquer|compris/i })).toHaveCount(0);
  await expect(origin).toContainText("Fiche modifiée le 6 novembre 2020");
  await expect(origin).toContainText("ancienne");
  await expect(origin.getByRole("link", { name: "Itinéraire © contributeurs de camptocamp.org, CC BY-SA" })).toHaveAttribute("href", "https://www.camptocamp.org/routes/history/845733/fr");
  await expectNoGreenLightIn(panel);
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
});

test("relief injoignable : l'itinéraire se charge quand même, sans altitude, et c'est dit", async ({ page, network }) => {
  await openPlaces(page);
  await search(page).click();
  await row(page, LAUTARET).click();
  network.down.add("terrain");
  await sheet(page).getByRole("button", { name: "Préparer cette sortie" }).click();
  await expect(page.getByRole("tab", { name: "Trace" })).toHaveAttribute("aria-selected", "true");
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByRole("heading", { name: LAUTARET, level: 2 })).toBeVisible();
  await expect(panel).toContainText("Pas d'altitude dans ce fichier : ni profil ni dénivelé.");
  await expect(panel.locator(".stats-wide")).toContainText("Absentes");
  await expect(panel.locator(".stats-wide")).not.toContainText("du relief");
});

test("« En variante » garde la préparation ; « Remplacer ma trace » repart de zéro", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Préparer" }).click();
  await goToStep(page, "Fiche");
  await page.getByLabel("Nom de la sortie").fill("Sortie d’essai");
  await goToStep(page, "Équipe");
  const checklist = page.getByRole("region", { name: "Checklist" });
  await checklist.getByLabel("Ajouter une ligne").fill("Frontale");
  await checklist.getByLabel("Ajouter une ligne").press("Enter");
  await expect(checklist.getByRole("checkbox", { name: "Frontale" })).toBeVisible();

  await page.getByRole("tab", { name: "Trace" }).click();
  await page.getByRole("button", { name: "Changer", exact: true }).click();
  await search(page).click();
  await row(page, LAUTARET).click();
  await sheet(page).getByRole("button", { name: "En variante" }).click();
  await expect(page.getByRole("tab", { name: "Préparer" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("table", { name: "Trace principale et variante" })).toBeVisible();
  const variant = page.getByRole("region", { name: "Variante" });
  // Les cotations de la source sont rappelées pour la variante aussi, sans rien remplir.
  await expect(variant.getByText("camptocamp indique : T3", { exact: false })).toBeVisible();
  await expect(variant.getByRole("group", { name: "Provenance du tracé" })).toContainText(ROUTES_WARNING);
  await expect(variant.getByRole("link", { name: "Itinéraire © contributeurs de camptocamp.org, CC BY-SA" })).toBeVisible();
  await goToStep(page, "Équipe");
  await expect(checklist.getByRole("checkbox", { name: "Frontale" })).toBeVisible();
  await goToStep(page, "Fiche");
  await expect(page.getByLabel("Nom de la sortie")).toHaveValue("Sortie d’essai");

  await page.getByRole("tab", { name: "Trace" }).click();
  await sheet(page).getByRole("button", { name: "Remplacer ma trace" }).click();
  await expect(page.getByRole("tab", { name: "Trace" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel").getByRole("heading", { name: LAUTARET, level: 2 })).toBeVisible();
  await page.getByRole("tab", { name: "Préparer" }).click();
  await expect(page.getByRole("table", { name: "Trace principale et variante" })).toHaveCount(0);
  await goToStep(page, "Équipe");
  await expect(checklist.getByRole("checkbox", { name: "Frontale" })).toHaveCount(0);
  await goToStep(page, "Fiche");
  await expect(page.getByLabel("Nom de la sortie")).not.toHaveValue("Sortie d’essai");
});

test("le filtre suit l'activité choisie, et OpenStreetMap n'est demandé que pour la randonnée", async ({ page, network }) => {
  await openPlaces(page);
  await section(page).getByRole("combobox", { name: "Activité cherchée" }).selectOption("alpinisme");
  await search(page).click();
  await expect(row(page, SANS_TRACE)).toBeVisible();
  await expect(row(page, LAUTARET)).toHaveCount(0);
  await expect(results(page).filter({ hasText: "OpenStreetMap" })).toHaveCount(0);
  const urls = asked(network);
  expect(urls.map((url) => url.searchParams.get("activity"))).toEqual(["alpinisme"]);
});

test("une source saturée ou en panne : la page le dit, et la liste partielle reste", async ({ page, network }) => {
  await openPlaces(page);
  network.down.add("osm-busy");
  await search(page).click();
  await expect(section(page).getByRole("alert")).toContainText("Le serveur OpenStreetMap est saturé, réessaie dans un moment");
  await expect(row(page, LAUTARET)).toBeVisible();
  await expect(row(page, GR54)).toHaveCount(0);
  network.down.delete("osm-busy");
  // Une fiche ouverte reste ouverte pendant qu'on redemande la source saturée.
  await row(page, LAUTARET).click();
  await expect(sheet(page).getByRole("heading", { name: LAUTARET })).toBeVisible();
  await section(page).getByRole("button", { name: "Réessayer" }).click();
  await expect(section(page).getByRole("alert")).toHaveCount(0);
  await expect(sheet(page).getByRole("heading", { name: LAUTARET })).toBeVisible();
  await sheet(page).getByRole("button", { name: "Revenir à la liste" }).click();
  await expect(row(page, GR54)).toBeVisible();

  network.down.add("c2c");
  await page.reload();
  await expect(page.locator(".explorer")).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Trace" }).click();
  await openFold(page, "Chercher un itinéraire");
  await search(page).click();
  await expect(section(page).getByRole("alert")).toContainText("camptocamp n’a pas répondu");
  await expect(row(page, GR54)).toBeVisible();
  await expect(row(page, LAUTARET)).toHaveCount(0);

  network.down.add("osm");
  await page.reload();
  await expect(page.locator(".explorer")).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Trace" }).click();
  await openFold(page, "Chercher un itinéraire");
  await search(page).click();
  await expect(section(page).getByRole("alert").filter({ hasText: "camptocamp n’a pas répondu" })).toBeVisible();
  await expect(section(page).getByRole("alert").filter({ hasText: "OpenStreetMap n’a pas répondu" })).toBeVisible();
  await expect(results(page)).toHaveCount(0);
  await expectNoGreenLight(page);
});

test("à l'étape Objectif, un rappel de la cotation camptocamp, sans rien remplir", async ({ page }) => {
  await openPlaces(page);
  await search(page).click();
  await row(page, LAUTARET).click();
  await sheet(page).getByRole("button", { name: "Préparer cette sortie" }).click();
  await expect(page.getByRole("tabpanel").getByRole("heading", { name: LAUTARET, level: 2 })).toBeVisible();
  await page.getByRole("tab", { name: "Préparer" }).click();
  await goToStep(page, "Objectif");
  const rating = page.getByRole("region", { name: "Cotation" });
  await expect(rating.getByText("camptocamp indique : T3", { exact: false })).toBeVisible();
  await expect(rating).toContainText("PD+ · ski, Labande globale");
  await expect(page.getByLabel("Cotation de ta source")).toHaveValue("");
  await expect(page.getByLabel("D’où elle vient")).toHaveValue("");
  await expect(page.getByLabel("Année de la source")).toHaveValue("");
  await expect(page.getByTestId("rating")).toContainText("Non coté");
});

test("une sortie enregistrée puis rouverte remontre l'avertissement et l'attribution", async ({ page }) => {
  await openPlaces(page);
  await search(page).click();
  await row(page, LAUTARET).click();
  await sheet(page).getByRole("button", { name: "Préparer cette sortie" }).click();
  await expect(page.getByRole("tabpanel").getByRole("heading", { name: LAUTARET, level: 2 })).toBeVisible();
  await page.getByRole("tab", { name: "Préparer" }).click();
  await goToStep(page, "Fiche");
  await page.getByLabel("Nom de la sortie").fill("Sortie camptocamp");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();

  await page.reload();
  await expect(page.locator(".explorer")).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Préparer" }).click();
  await page.getByRole("button", { name: "Ouvrir Sortie camptocamp" }).click();
  await page.getByRole("tab", { name: "Trace" }).click();
  const origin = page.getByRole("tabpanel").getByRole("group", { name: "Provenance du tracé" });
  await expect(origin.getByText(ROUTES_WARNING)).toBeVisible();
  await expect(origin.getByRole("link", { name: "Itinéraire © contributeurs de camptocamp.org, CC BY-SA" })).toHaveAttribute("href", "https://www.camptocamp.org/routes/history/845733/fr");
  await page.getByRole("tab", { name: "Préparer" }).click();
  await goToStep(page, "Objectif");
  await expect(page.getByText("camptocamp indique : T3", { exact: false })).toBeVisible();
});

test("un GPX ordinaire n'affiche aucun avertissement d'itinéraire", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "ligne-fictive.gpx");
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByRole("heading", { level: 2 }).first()).toBeVisible();
  await expect(panel).toContainText("ligne-fictive.gpx");
  await expect(page.getByText(ROUTES_WARNING)).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Provenance du tracé" })).toHaveCount(0);
  await page.getByRole("tab", { name: "Préparer" }).click();
  await goToStep(page, "Objectif");
  await expect(page.getByText("camptocamp indique", { exact: false })).toHaveCount(0);
  await expect(page.getByText(ROUTES_WARNING)).toHaveCount(0);
});

test("la page Sources nomme les deux sources, leurs licences et ce qui part", async ({ page }) => {
  await page.goto("/fr/sources");
  const article = page.getByRole("article");
  const c2c = page.getByRole("row", { name: /camptocamp/ });
  await expect(c2c.getByRole("link", { name: "camptocamp", exact: true })).toHaveAttribute("href", /camptocamp\.org/);
  for (const words of ["CC BY-SA", "CC BY-NC-ND", "liens seulement"]) await expect(c2c).toContainText(words);
  const osm = page.getByRole("row", { name: /Overpass/ });
  await expect(osm.getByRole("link", { name: "OpenStreetMap via Overpass", exact: true })).toHaveAttribute("href", /openstreetmap\.org/);
  await expect(osm).toContainText("ODbL");
  await expect(page.getByRole("heading", { name: "Ce qui part quand tu cherches un itinéraire" })).toBeVisible();
  await expect(article).toContainText("30 demandes par minute");
  // Ce qui part vraiment : le rectangle de la liste, puis pour une fiche OSM ce rectangle élargi de 2 km.
  const sent = article.locator("h2:has-text('Ce qui part quand tu cherches un itinéraire') + p");
  await expect(sent).toContainText("rectangle d’environ 10 km de côté");
  await expect(sent).toContainText("élargi de 2 km de chaque côté, soit environ 14 km de côté");
  await expect(sent).not.toContainText("Un rectangle de 10 km de côté autour du centre de la carte est envoyé");
  await expect(page.getByRole("listitem").filter({ hasText: "Un itinéraire en ligne est un tracé de contributeurs" })).toBeVisible();
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /itinéraires en ligne/);
  await expectNoGreenLightIn(sent);
});

test("dans l'onglet Trace, entre l'import et le tracé à la main ; plus dans Explorer", async ({ page }) => {
  await openPlaces(page);
  const panel = page.getByRole("tabpanel");
  const top = async (locator: Locator) => (await locator.boundingBox())!.y;
  const importY = await top(panel.getByText("Importer un fichier GPX").first());
  const routesY = await top(section(page));
  const drawY = await top(panel.getByRole("button", { name: "Tracer à la main" }));
  expect(importY).toBeLessThan(routesY);
  expect(routesY).toBeLessThan(drawY);
  await page.getByRole("tab", { name: "Explorer" }).click();
  await expect(page.getByRole("region", { name: "Itinéraires en ligne" })).toHaveCount(0);
});

test("le VTT se cherche chez camptocamp et dans les circuits VTT d'OpenStreetMap", async ({ page, network }) => {
  await openPlaces(page);
  await section(page).getByLabel("Activité cherchée").selectOption({ label: "VTT" });
  await expect(section(page).getByText("OpenStreetMap n’est demandé que", { exact: false })).toHaveCount(0);
  await search(page).click();
  await expect(results(page).first()).toBeVisible();
  const relay = asked(network).find((url) => url.pathname === "/api/itineraires/c2c");
  expect(relay?.searchParams.get("activity")).toBe("vtt");
  const overpass = asked(network).find((url) => url.hostname === "overpass-api.de");
  expect(overpass?.searchParams.get("data")).toContain("^(mtb)$");
});

test("l'activité choisie reste choisie quand on change d'onglet", async ({ page }) => {
  await openPlaces(page);
  const select = section(page).getByRole("combobox", { name: "Activité cherchée" });
  await select.selectOption("alpinisme");
  await page.getByRole("tab", { name: "Explorer" }).click();
  await page.getByRole("tab", { name: "Trace" }).click();
  await expect(section(page).getByRole("combobox", { name: "Activité cherchée" })).toHaveValue("alpinisme");
});
