import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { ROUTES_WARNING } from "../../src/domain/routes/routes";
import { expect, importTrack, openMap, readCenter, settled, test, type Network } from "./support";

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

async function openPlaces(page: Page) {
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
}

async function expectNoAxeViolation(page: Page) {
  await settled(page);
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
}

/** Aucun mot qui vaudrait un feu vert, où que ce soit dans la section. */
async function expectNoGreenLight(page: Page) {
  const text = (await section(page).innerText()).toLowerCase();
  for (const word of ["sûr", "recommandé", "praticable", "ouvert"]) expect(text, word).not.toContain(word);
}

test("rien ne part avant le bouton, puis une liste des deux sources, triée par distance", async ({ page, network }) => {
  await openPlaces(page);
  await expect(section(page).getByText("un rectangle autour du centre part chez camptocamp et OpenStreetMap", { exact: false })).toBeVisible();
  // Sans activité choisie pour la sortie, le filtre cherche toutes les activités.
  await expect(section(page).getByRole("combobox", { name: "Activité cherchée" })).toHaveValue("");
  await page.waitForTimeout(600);
  expect(asked(network)).toEqual([]);

  await search(page).click();
  await expect(row(page, LAUTARET)).toBeVisible();
  await expect(row(page, LAUTARET).locator(".pill")).toHaveText("camptocamp");
  await expect(row(page, LAUTARET)).toContainText("T3 · T (CAS)");
  await expect(row(page, LAUTARET)).toContainText("dénivelé positif 1 450 m");
  await expect(row(page, SANS_TRACE)).toContainText("sans tracé");
  await expect(row(page, GR54).locator(".pill")).toHaveText("OpenStreetMap");
  await expect(row(page, GR54)).toContainText("non coté");
  await expect(section(page).getByRole("status")).toContainText("triés par distance");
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
  await expect(row(page, LAUTARET)).toBeVisible();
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
  const field = page.getByRole("searchbox", { name: /Nom d’un sommet/ });
  await field.fill("col fictif");
  await field.press("Enter");
  await page.getByRole("button", { name: /Col Fictif/ }).click();
  await expect.poll(async () => {
    const { lat, lng } = await readCenter(page);
    return Math.abs(lat - 45.0641) < 0.002 && Math.abs(lng - 6.4079) < 0.002;
  }).toBe(true);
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
  await page.getByRole("tab", { name: "Explorer" }).click();
  await search(page).click();
  await row(page, LAUTARET).click();
  const card = sheet(page);
  await expect(card.getByRole("button", { name: "Remplacer ma trace" })).toBeVisible();
  await expect(card).toContainText("la préparation en cours repart de zéro ; « En variante » la garde");
  await expect(card.getByRole("button", { name: "En variante" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Préparer cette sortie" })).toHaveCount(0);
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
  await section(page).getByRole("button", { name: "Réessayer" }).click();
  await expect(row(page, GR54)).toBeVisible();
  await expect(section(page).getByRole("alert")).toHaveCount(0);

  network.down.add("c2c");
  await page.reload();
  await expect(page.locator(".explorer")).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Explorer" }).click();
  await search(page).click();
  await expect(section(page).getByRole("alert")).toContainText("camptocamp n’a pas répondu");
  await expect(row(page, GR54)).toBeVisible();
  await expect(row(page, LAUTARET)).toHaveCount(0);

  network.down.add("osm");
  await page.reload();
  await expect(page.locator(".explorer")).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Explorer" }).click();
  await search(page).click();
  await expect(section(page).getByRole("alert").filter({ hasText: "camptocamp n’a pas répondu" })).toBeVisible();
  await expect(section(page).getByRole("alert").filter({ hasText: "OpenStreetMap n’a pas répondu" })).toBeVisible();
  await expect(results(page)).toHaveCount(0);
  await expectNoGreenLight(page);
});
