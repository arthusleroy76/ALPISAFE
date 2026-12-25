import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { ROUTES_WARNING } from "../../src/features/itineraires/logique/routes";
import { expect, goToStep, importTrack, info, openMap, readCenter, settled, test, type Network, openExplorer, searchZone } from "./support";

const asked = (network: Network) =>
  network.requests.filter((r) => new URL(r.url).pathname.startsWith("/api/itineraires") || new URL(r.url).pathname === "/api/osm").map((r) => new URL(r.url));
const section = (page: Page) => page.getByRole("region", { name: "Itinéraires en ligne" });
const results = (page: Page) => section(page).getByRole("list", { name: "Itinéraires trouvés" }).getByRole("button");
const row = (page: Page, name: string) => results(page).filter({ hasText: name });
const sheet = (page: Page) => section(page).getByRole("article");
const LAUTARET = "Refuge Adèle Planchard : depuis le Col du Lautaret";
const GR54 = "GR 54 · Tour de l'Oisans et Écrins";
const SANS_TRACE = "Pic de Neige Cordier : Itinéraire bis";

/** Les itinéraires sont dans l'onglet Trace, ouvert par défaut. */
async function openPlaces(page: Page) {
  await openMap(page);
  await expect(page.getByRole("tab", { name: "Sortie" })).toHaveAttribute("aria-selected", "true");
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

test("rien ne part avant « Rechercher dans cette zone », puis une liste des deux sources, triée par distance", async ({ page, network }) => {
  await openPlaces(page);
  // Avant la demande, ni liste ni filtre : la recherche de la zone est une action de la carte.
  await expect(section(page)).toHaveCount(0);
  await page.waitForTimeout(600);
  expect(asked(network)).toEqual([]);

  await searchZone(page);
  await info(section(page)).click();
  await expect(section(page).getByText("un rectangle autour du centre part chez camptocamp et OpenStreetMap", { exact: false })).toBeVisible();
  // Sans activité choisie pour la sortie, le filtre cherche toutes les activités.
  await expect(section(page).getByRole("combobox", { name: "Activité cherchée" })).toHaveValue("");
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
  expect(urls.map((url) => url.pathname).sort()).toEqual(["/api/itineraires/c2c", "/api/osm"]);
  const relay = urls.find((url) => url.pathname === "/api/itineraires/c2c")!;
  expect([...relay.searchParams.keys()].sort()).toEqual(["activity", "bbox"]);
  expect(relay.searchParams.get("activity")).toBe("");
  expect(network.unexpected).toEqual([]);
});

test("la fiche camptocamp : avertissement, date ancienne, cotations, liens et attribution", async ({ page, network }) => {
  await openPlaces(page);
  await searchZone(page);
  await row(page, LAUTARET).click();
  const card = sheet(page);
  await expect(card.getByRole("heading", { name: LAUTARET })).toBeFocused();
  await expect(card).toContainText(ROUTES_WARNING);
  await expect(card).toContainText("Fiche modifiée le 6 novembre 2020");
  await expect(card).toContainText("ancienne");
  await expect(card).toContainText("T3 · T (CAS)");
  await expect(card).toContainText("PD+ · ski, Labande globale");
  await expect(card.getByRole("link", { name: "Itinéraire © contributeurs de camptocamp.org, CC BY-SA" })).toHaveAttribute("href", "https://www.camptocamp.org/routes/history/845733/fr");
  await expect(card.getByRole("link", { name: /Voir ou corriger sur camptocamp/ })).toHaveAttribute("href", "https://www.camptocamp.org/routes/845733");
  // CC BY-SA : les contributeurs par leur nom, et le texte de la licence.
  await expect(card).toContainText("Contributeurs : Laurent Nogaro");
  // Ce qui sert à préparer : chiffres lisibles, textes longs repliés, sans balisage.
  const prep = card.getByRole("region", { name: "Pour préparer" });
  await expect(prep).toContainText("Durée annoncée");
  await expect(prep.getByText("Du parking, suivre le GR54", { exact: false })).not.toBeVisible();
  await prep.getByText("Description", { exact: true }).click();
  await expect(prep.getByText("Du parking, suivre le GR54", { exact: false })).toBeVisible();
  await expect(prep).not.toContainText("####");
  await expect(card.getByRole("link", { name: /Texte de la licence CC BY-SA/ })).toHaveAttribute("href", /creativecommons\.org\/licenses\/by-sa/);
  await expect(card.getByRole("link", { name: /Sorties récentes/ })).toHaveAttribute("rel", "noopener");
  await expect(card.getByRole("button", { name: "Voir sur la carte" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Ouvrir cet itinéraire" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Remplacer ma trace" })).toHaveCount(0);
  expect(asked(network).filter((url) => url.searchParams.get("id")).map((url) => url.searchParams.get("id"))).toEqual(["845733"]);
  await expectNoGreenLight(page);
  await expectNoAxeViolation(page);

  await card.getByRole("button", { name: "Revenir à la liste" }).click();
  // Le clavier reprend là où il était : sur l'itinéraire qu'on vient de fermer.
  await expect(row(page, LAUTARET)).toBeFocused();
});

test("un itinéraire sans tracé : un seul message, la fiche source et l'import d'un GPX", async ({ page }) => {
  await openPlaces(page);
  await searchZone(page);
  await row(page, SANS_TRACE).click();
  const card = sheet(page);
  // « Aucun tracé fourni » et l'avertissement sur un tracé de contributeurs ne se contredisent plus.
  await expect(card).not.toContainText(ROUTES_WARNING);
  await expect(card).toContainText("Date de modification inconnue");
  await expect(card).toContainText("Aucun tracé fourni");
  await expect(card.getByRole("link", { name: /Voir ou corriger sur camptocamp/ })).toHaveAttribute("href", "https://www.camptocamp.org/routes/525645");
  await expect(card.getByText("Importer un GPX")).toBeVisible();
  await expect(card.getByRole("button", { name: "Ouvrir cet itinéraire" })).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Voir sur la carte" })).toHaveCount(0);
});

test("la fiche OpenStreetMap : date de la liste des chemins, attribution ODbL, rien à charger hors de la zone", async ({ page }) => {
  await openPlaces(page);
  await searchZone(page);
  await row(page, GR54).click();
  const card = sheet(page);
  await expect(card).not.toContainText(ROUTES_WARNING);
  await expect(card).toContainText("liste des chemins modifiée le 8 décembre 2026 (les chemins eux-mêmes peuvent l'avoir été depuis)");
  await expect(card.getByRole("link", { name: "© contributeurs OpenStreetMap, ODbL" })).toHaveAttribute("href", "https://www.openstreetmap.org/relation/2909096");
  // La carte est centrée loin du GR 54 : aucun de ses chemins n'est dans la zone cherchée.
  await expect(card).toContainText("Aucun tracé dans la zone cherchée");
  await expect(card.getByRole("button", { name: "Ouvrir cet itinéraire" })).toHaveCount(0);
  await expect(card.getByRole("button", { name: "Voir sur la carte" })).toHaveCount(0);
  await expectNoGreenLight(page);
});

test("la carte posée sur le GR 54 : seule la partie autour de la zone est proposée, et c'est dit", async ({ page }) => {
  await openPlaces(page);
  // Le lieu se cherche dans Explorer ; les itinéraires, dans Trace.
  await openExplorer(page);
  const field = page.getByRole("searchbox", { name: /Nom d’un sommet/ });
  await field.fill("col fictif");
  await field.press("Enter");
  await page.getByRole("button", { name: /Col Fictif/ }).click();
  await expect.poll(async () => {
    const { lat, lng } = await readCenter(page);
    return Math.abs(lat - 45.0641) < 0.002 && Math.abs(lng - 6.4079) < 0.002;
  }).toBe(true);
  await page.getByRole("tab", { name: "Sortie" }).click();
  await searchZone(page);
  await row(page, GR54).click();
  const card = sheet(page);
  await expect(card).toContainText("seule la partie autour de la zone cherchée est chargée");
  await expect(card.getByRole("button", { name: "Voir sur la carte" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Ouvrir cet itinéraire" })).toBeVisible();
  await expect(card).not.toContainText("Sans tracé");
});

test("avec une trace ouverte : remplacer, en le disant, ou garder en variante", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Sortie" }).click();
  await page.getByRole("button", { name: "Changer", exact: true }).click();
  await searchZone(page);
  await row(page, LAUTARET).click();
  const card = sheet(page);
  await expect(card.getByRole("button", { name: "Remplacer ma trace" })).toBeVisible();
  await expect(card).toContainText("la préparation en cours repart de zéro ; « En variante » la garde");
  await expect(card.getByRole("button", { name: "En variante" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Ouvrir cet itinéraire" })).toHaveCount(0);
});

test("« Voir sur la carte » cadre l'itinéraire sans changer d'onglet ni de trace", async ({ page }) => {
  await openPlaces(page);
  await searchZone(page);
  await row(page, LAUTARET).click();
  const before = await readCenter(page);
  await sheet(page).getByRole("button", { name: "Voir sur la carte" }).click();
  await expect.poll(async () => (await readCenter(page)).zoom).toBeGreaterThan(before.zoom + 1.5);
  await expect(page.getByRole("tab", { name: "Sortie" })).toHaveAttribute("aria-selected", "true");
  await expect(sheet(page).getByRole("heading", { name: LAUTARET })).toBeVisible();
  // Aucune trace chargée pour autant : seul le cadrage a changé.
  await expect(page.getByTestId("stat-distance")).toHaveCount(0);
});

test("« Préparer cette sortie » ouvre l'onglet Trace avec l'itinéraire et ses altitudes du relief", async ({ page, network }) => {
  await openPlaces(page);
  await searchZone(page);
  await row(page, LAUTARET).click();
  await sheet(page).getByRole("button", { name: "Ouvrir cet itinéraire" }).click();
  await expect(page.getByRole("tab", { name: "Sortie" })).toHaveAttribute("aria-selected", "true");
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
  await searchZone(page);
  await row(page, LAUTARET).click();
  network.down.add("terrain");
  await sheet(page).getByRole("button", { name: "Ouvrir cet itinéraire" }).click();
  await expect(page.getByRole("tab", { name: "Sortie" })).toHaveAttribute("aria-selected", "true");
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByRole("heading", { name: LAUTARET, level: 2 })).toBeVisible();
  await expect(panel).toContainText("Pas d'altitude dans ce fichier : ni profil ni dénivelé.");
  await expect(panel.locator(".stats-wide")).toContainText("Absentes");
  await expect(panel.locator(".stats-wide")).not.toContainText("du relief");
});

test("« En variante » garde la préparation ; « Remplacer ma trace » repart de zéro", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Fiche");
  await page.getByLabel("Nom de la sortie").fill("Sortie d’essai");
  await goToStep(page, "Équipe");
  const checklist = page.getByRole("region", { name: "Checklist" });
  await checklist.getByLabel("Ajouter une ligne").fill("Frontale");
  await checklist.getByLabel("Ajouter une ligne").press("Enter");
  await expect(checklist.getByRole("checkbox", { name: "Frontale" })).toBeVisible();

  await page.getByRole("tab", { name: "Sortie" }).click();
  await page.getByRole("button", { name: "Changer", exact: true }).click();
  await searchZone(page);
  await row(page, LAUTARET).click();
  await sheet(page).getByRole("button", { name: "En variante" }).click();
  await expect(page.getByRole("tab", { name: "Organisation" })).toHaveAttribute("aria-selected", "true");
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

  await page.getByRole("tab", { name: "Sortie" }).click();
  await sheet(page).getByRole("button", { name: "Remplacer ma trace" }).click();
  await expect(page.getByRole("tab", { name: "Sortie" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel").getByRole("heading", { name: LAUTARET, level: 2 })).toBeVisible();
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(page.getByRole("table", { name: "Trace principale et variante" })).toHaveCount(0);
  await goToStep(page, "Équipe");
  await expect(checklist.getByRole("checkbox", { name: "Frontale" })).toHaveCount(0);
  await goToStep(page, "Fiche");
  await expect(page.getByLabel("Nom de la sortie")).not.toHaveValue("Sortie d’essai");
});

test("le filtre suit l'activité choisie, et OpenStreetMap n'est demandé que pour la randonnée", async ({ page, network }) => {
  await openPlaces(page);
  await searchZone(page);
  await expect(row(page, LAUTARET)).toBeVisible();
  const before = asked(network).length;
  // Changer l'activité relance la même zone : la liste suit, le filtre est écrit sous le choix.
  await section(page).getByRole("combobox", { name: "Activité cherchée" }).selectOption("alpinisme");
  await expect(row(page, SANS_TRACE)).toBeVisible();
  await expect(row(page, LAUTARET)).toHaveCount(0);
  await expect(results(page).filter({ hasText: "OpenStreetMap" })).toHaveCount(0);
  await expect(section(page)).toContainText("Liste limitée à");
  const urls = asked(network).slice(before);
  expect(urls.map((url) => [url.pathname, url.searchParams.get("activity")])).toEqual([["/api/itineraires/c2c", "alpinisme"]]);
});

test("une source saturée ou en panne : la page le dit, et la liste partielle reste", async ({ page, network }) => {
  await openPlaces(page);
  network.down.add("osm-busy");
  await searchZone(page);
  await expect(section(page).getByRole("alert")).toContainText("Le serveur OpenStreetMap est saturé, réessaie dans un moment");
  await expect(row(page, LAUTARET)).toBeVisible();
  await expect(row(page, GR54)).toHaveCount(0);
  network.down.delete("osm-busy");
  // La fiche remplace la liste, et l'alerte de la liste avec elle ; elle revient avec la liste.
  await row(page, LAUTARET).click();
  await expect(sheet(page).getByRole("heading", { name: LAUTARET })).toBeVisible();
  await expect(section(page).getByRole("button", { name: "Réessayer" })).toHaveCount(0);
  await sheet(page).getByRole("button", { name: "Revenir à la liste" }).click();
  await section(page).getByRole("button", { name: "Réessayer" }).click();
  await expect(section(page).getByRole("alert")).toHaveCount(0);
  await expect(row(page, GR54)).toBeVisible();

  network.down.add("c2c");
  await page.reload();
  await expect(page.locator(".explorer")).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Sortie" }).click();
  await searchZone(page);
  await expect(section(page).getByRole("alert")).toContainText("camptocamp n’a pas répondu");
  await expect(row(page, GR54)).toBeVisible();
  await expect(row(page, LAUTARET)).toHaveCount(0);

  network.down.add("osm");
  await page.reload();
  await expect(page.locator(".explorer")).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Sortie" }).click();
  await searchZone(page);
  await expect(section(page).getByRole("alert").filter({ hasText: "camptocamp n’a pas répondu" })).toBeVisible();
  await expect(section(page).getByRole("alert").filter({ hasText: "OpenStreetMap n’a pas répondu" })).toBeVisible();
  await expect(results(page)).toHaveCount(0);
  await expectNoGreenLight(page);
});

test("à l'étape Objectif, un rappel de la cotation camptocamp, sans rien remplir", async ({ page }) => {
  await openPlaces(page);
  await searchZone(page);
  await row(page, LAUTARET).click();
  await sheet(page).getByRole("button", { name: "Ouvrir cet itinéraire" }).click();
  await expect(page.getByRole("tabpanel").getByRole("heading", { name: LAUTARET, level: 2 })).toBeVisible();
  await page.getByRole("tab", { name: "Organisation" }).click();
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
  await searchZone(page);
  await row(page, LAUTARET).click();
  await sheet(page).getByRole("button", { name: "Ouvrir cet itinéraire" }).click();
  await expect(page.getByRole("tabpanel").getByRole("heading", { name: LAUTARET, level: 2 })).toBeVisible();
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Fiche");
  await page.getByLabel("Nom de la sortie").fill("Sortie camptocamp");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();

  await page.reload();
  await expect(page.locator(".explorer")).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: "Ouvrir Sortie camptocamp" }).click();
  await page.getByRole("tab", { name: "Sortie" }).click();
  const origin = page.getByRole("tabpanel").getByRole("group", { name: "Provenance du tracé" });
  await expect(origin.getByText(ROUTES_WARNING)).toBeVisible();
  await expect(origin.getByRole("link", { name: "Itinéraire © contributeurs de camptocamp.org, CC BY-SA" })).toHaveAttribute("href", "https://www.camptocamp.org/routes/history/845733/fr");
  await page.getByRole("tab", { name: "Organisation" }).click();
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
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Objectif");
  await expect(page.getByText("camptocamp indique", { exact: false })).toHaveCount(0);
  await expect(page.getByText(ROUTES_WARNING)).toHaveCount(0);
});

test("la page Sources nomme les deux sources, leurs licences et ce qui part", async ({ page }) => {
  await page.goto("/fr/sources");
  const article = page.getByRole("article");
  const c2c = page.getByRole("row", { name: /^camptocamp/ });
  await expect(c2c.getByRole("link", { name: "camptocamp", exact: true })).toHaveAttribute("href", /camptocamp\.org/);
  for (const words of ["CC BY-SA", "CC BY-NC-ND", "liens seulement"]) await expect(c2c).toContainText(words);
  const osm = page.getByRole("row", { name: /^OpenStreetMap via Overpass/ });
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

test("dans Sortie : la recherche en tête, la liste de la zone à sa place, ta propre trace dessous ; rien dans « Lieux et couches »", async ({ page }) => {
  await openPlaces(page);
  const panel = page.getByRole("tabpanel");
  const top = async (locator: Locator) => (await locator.boundingBox())!.y;
  const searchY = await top(panel.getByRole("searchbox", { name: "Rechercher un sommet, un lieu ou un itinéraire" }));
  const importY = await top(panel.getByText("Importer un fichier GPX").first());
  const drawY = await top(panel.getByRole("button", { name: "Tracer à la main" }));
  expect(searchY).toBeLessThan(importY);
  expect(importY).toBeLessThan(drawY);
  await searchZone(page);
  const routesY = await top(section(page));
  expect(searchY).toBeLessThan(routesY);
  expect(routesY).toBeLessThan(await top(panel.getByText("Importer un fichier GPX").first()));
  await openExplorer(page);
  await expect(page.getByRole("region", { name: "Itinéraires en ligne" })).toHaveCount(0);
});

test("le VTT se cherche chez camptocamp et dans les circuits VTT d'OpenStreetMap", async ({ page, network }) => {
  await openPlaces(page);
  await searchZone(page);
  await expect(results(page).first()).toBeVisible();
  const before = asked(network).length;
  await section(page).getByLabel("Activité cherchée").selectOption({ label: "VTT" });
  await expect(section(page).getByText("OpenStreetMap n’est demandé que", { exact: false })).toHaveCount(0);
  await expect(section(page)).toContainText("Liste limitée à");
  await expect(results(page).first()).toBeVisible();
  const relay = asked(network).slice(before).find((url) => url.pathname === "/api/itineraires/c2c");
  expect(relay?.searchParams.get("activity")).toBe("vtt");
  const overpass = asked(network).slice(before).find((url) => url.pathname === "/api/osm");
  expect(overpass?.searchParams.get("kind")).toBe("routes");
  expect(overpass?.searchParams.get("activity")).toBe("vtt");
});

test("l'activité choisie reste choisie quand on change d'onglet", async ({ page }) => {
  await openPlaces(page);
  await searchZone(page);
  const select = section(page).getByRole("combobox", { name: "Activité cherchée" });
  await select.selectOption("alpinisme");
  await openExplorer(page);
  await page.getByRole("tab", { name: "Sortie" }).click();
  await expect(section(page).getByRole("combobox", { name: "Activité cherchée" })).toHaveValue("alpinisme");
});

const filters = (page: Page) => section(page).getByRole("group", { name: /^Filtrer les résultats/ });
const filtersToggle = (page: Page) => section(page).getByRole("button", { name: /^Filtrer les résultats/ });
/** Le bloc est replié au départ : on l'ouvre avant d'utiliser ses champs. */
async function openFilters(page: Page) {
  if ((await filtersToggle(page).getAttribute("aria-expanded")) !== "true") await filtersToggle(page).click();
  await expect(filters(page)).toBeVisible();
}
const NOT_LISTED = "Lacs du glacier d'Arsine : Depuis le Pont d'Arsine";
const SKI_D = "Pic de Neige Cordier : Traversée Glacier Blanc";
const D_PLUS_1560 = "Pic d'Arsine : Per il Glacier du Rif de la Planche";

test("les filtres ne disent que ce que la source écrit : cotation dans son échelle, plage, sans-valeur à part, réinitialisation", async ({ page }) => {
  await openPlaces(page);
  await searchZone(page);
  await expect(row(page, LAUTARET)).toBeVisible();
  await openFilters(page);
  const panel = filters(page);
  await expect(panel).toContainText("Une cotation ne dit rien des conditions du jour");
  // Les choix viennent des résultats : une échelle absente n'est pas proposée.
  const scales = panel.getByRole("combobox", { name: "Échelle de cotation" });
  await expect(scales.locator("option", { hasText: "ski, Labande globale" })).toHaveCount(1);
  await expect(scales.locator("option", { hasText: "alpinisme IFAS" })).toHaveCount(0);

  await scales.selectOption("ski, Labande globale");
  await panel.getByRole("combobox", { name: "Cotation de" }).selectOption("D");
  await expect(row(page, SKI_D)).toBeVisible();
  await expect(row(page, LAUTARET)).toHaveCount(0);
  await expect(row(page, NOT_LISTED)).toHaveCount(0);
  await expect(section(page).getByRole("status")).toContainText(/\d+ affichés? sur \d+/);
  // Sans la cotation de cette échelle : compté à part, jamais supposé, et montré seulement sur choix.
  const missing = panel.getByRole("checkbox", { name: /sans cotation « ski, Labande globale » dans la source : \d+/ });
  await expect(missing).not.toBeChecked();
  await expect(row(page, GR54)).toHaveCount(0);
  await missing.check();
  await expect(row(page, GR54)).toBeVisible();
  await missing.uncheck();

  // Une plage de dénivelé : la valeur des itinéraires est celle de la source.
  await panel.getByRole("button", { name: "Réinitialiser les filtres" }).click();
  await expect(row(page, LAUTARET)).toBeVisible();
  await panel.getByRole("spinbutton", { name: "Dénivelé positif minimum (m)" }).fill("1500");
  await expect(row(page, D_PLUS_1560)).toBeVisible();
  await expect(row(page, LAUTARET)).toHaveCount(0);
  await expect(panel.getByRole("checkbox", { name: /sans dénivelé dans la source : \d+/ })).toBeVisible();
  await expectNoGreenLightIn(section(page));
  await expectNoAxeViolation(page);

  await panel.getByRole("button", { name: "Réinitialiser les filtres" }).click();
  await expect(row(page, LAUTARET)).toBeVisible();
  await expect(panel.getByRole("spinbutton", { name: "Dénivelé positif minimum (m)" })).toHaveValue("");
});

test("les filtres restent d'un onglet à l'autre, et un filtre qui ne laisse rien le dit", async ({ page }) => {
  await openPlaces(page);
  await searchZone(page);
  await openFilters(page);
  await filters(page).getByRole("spinbutton", { name: "Dénivelé positif minimum (m)" }).fill("99999");
  await expect(section(page).getByRole("status")).toContainText("Aucun des");
  await expect(section(page).getByRole("status")).toContainText("ne correspond à tes filtres");
  await expect(results(page)).toHaveCount(0);

  await openExplorer(page);
  await page.getByRole("tab", { name: "Sortie" }).click();
  // Ouvert ou fermé, le bloc garde son état.
  await expect(filters(page).getByRole("spinbutton", { name: "Dénivelé positif minimum (m)" })).toHaveValue("99999");
});

for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
  test(`${size.width}×${size.height} : le premier résultat est dans le premier écran, bloc de filtres replié`, async ({ page }) => {
    await page.setViewportSize(size);
    await openPlaces(page);
    await searchZone(page);
    await expect(row(page, LAUTARET)).toBeVisible();
    await expect(filtersToggle(page)).toHaveAttribute("aria-expanded", "false");
    await expect(results(page).first()).toBeInViewport();
  });
}

test("le bloc de filtres s'ouvre au bouton ; un filtre actif reste appliqué une fois refermé et le résumé le compte", async ({ page }) => {
  await openPlaces(page);
  await searchZone(page);
  await expect(row(page, LAUTARET)).toBeVisible();
  await expect(filtersToggle(page)).toHaveAttribute("aria-expanded", "false");
  await expect(filtersToggle(page)).not.toContainText("filtre");
  await filtersToggle(page).click();
  await expect(filtersToggle(page)).toHaveAttribute("aria-expanded", "true");
  await filters(page).getByRole("spinbutton", { name: "Dénivelé positif minimum (m)" }).fill("1500");
  await expect(row(page, LAUTARET)).toHaveCount(0);
  await filtersToggle(page).click();
  await expect(filtersToggle(page)).toHaveAttribute("aria-expanded", "false");
  await expect(filters(page)).toHaveCount(0);
  await expect(filtersToggle(page)).toContainText("1 filtre actif");
  await expect(row(page, LAUTARET)).toHaveCount(0);
  await expect(row(page, D_PLUS_1560)).toBeVisible();
  await expect(section(page).getByRole("status")).toContainText(/\d+ affichés? sur \d+ après filtres/);
});

test("retours récents : lien vers les sorties de l'itinéraire, rien lu ni recopié, phrase claire", async ({ page, network }) => {
  await openPlaces(page);
  await searchZone(page);
  await row(page, LAUTARET).click();
  const card = sheet(page);
  const returns = card.getByRole("region", { name: "Retours récents" });
  await expect(returns).toContainText("AlpiSafe ne lit pas les retours : regarde la date du dernier sur la source.");
  await expect(returns.getByRole("link", { name: /Sorties récentes de cet itinéraire sur camptocamp/ })).toHaveAttribute("href", "https://www.camptocamp.org/outings?r=845733");
  // Cet itinéraire se skie : la page des sorties de Skitour est proposée, sans recherche inventée.
  await expect(returns.getByRole("link", { name: /Skitour/ })).toHaveAttribute("href", "https://skitour.fr/sorties");
  await expect(returns).not.toContainText(/il y a|dernier retour : \d/);
  await expectNoGreenLightIn(returns);
  await expectNoAxeViolation(page);
  expect(network.unexpected).toEqual([]);

  await card.getByRole("button", { name: "Revenir à la liste" }).click();
  await row(page, GR54).click();
  const osm = sheet(page).getByRole("region", { name: "Retours récents" });
  await expect(osm).toContainText("AlpiSafe ne lit pas les retours");
  await expect(osm.getByRole("link")).toHaveCount(0);
});
