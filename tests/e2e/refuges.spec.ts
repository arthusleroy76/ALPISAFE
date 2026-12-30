import type { Locator, Page } from "@playwright/test";
import { expect, goToStep, importTrack, info, openMap, openSearch, readCenter, test, type Network } from "./support";

const asked = (network: Network) => network.requests.filter((r) => r.url.startsWith("https://www.refuges.info")).map((r) => new URL(r.url));
const section = (page: Page) => page.getByRole("region", { name: "Refuges et cabanes" });
const around = (page: Page) => section(page).getByRole("button", { name: "Autour du centre de la carte" });
const results = (page: Page) => section(page).getByRole("list", { name: "Hébergements trouvés" }).getByRole("button");
const fontSize = (locator: Locator) => locator.evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
/** Bord gauche du texte lui-même, marges intérieures comprises. */
const textLeft = (locator: Locator) => locator.evaluate((node) => {
  const range = document.createRange();
  range.selectNodeContents(node);
  return range.getBoundingClientRect().left;
});

async function openPlaces(page: Page) {
  await openMap(page);
  await openSearch(page, "Refuges et cabanes");
}

test("autour du centre : rien ne part avant le bouton, et l'inconnu reste inconnu", async ({ page, network }) => {
  await openPlaces(page);
  await info(section(page)).click();
  await expect(section(page).getByText("un rectangle autour de la zone part chez refuges.info", { exact: false })).toBeVisible();
  await expect(section(page).getByRole("button", { name: "Le long de ma trace" })).toHaveCount(0);
  await page.waitForTimeout(600);
  expect(asked(network)).toEqual([]);

  await around(page).click();
  await expect(results(page)).toHaveCount(2);
  // Au plus près d'abord ; ce qui est hors de portée n'est pas listé.
  await expect(results(page).nth(0)).toContainText("Cabane Inventée");
  await expect(results(page).nth(0)).toContainText("État indiqué : Fermée");
  await expect(results(page).nth(0)).toContainText("0 place indiquée, à vérifier");
  await expect(results(page).nth(0)).toContainText("altitude inconnue");
  await expect(results(page).nth(1)).toContainText("Gîte d'étape · 2 100 m");
  await expect(results(page).nth(1)).toContainText("État inconnu");
  await expect(section(page).getByRole("status")).toContainText("2 hébergements à 8 km ou moins du centre 45,5500, 6,5500");
  await expect(section(page).getByText("ne rend pas son accès praticable", { exact: false })).toBeVisible();
  await expect(section(page).getByText("© Les contributeurs de Refuges.info", { exact: false })).toBeVisible();
  await expect(section(page).getByRole("link", { name: "CC BY-SA 2.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/2.0/deed.fr");
  await around(page).click();
  await expect(results(page)).toHaveCount(2);
  // Les hébergements, puis les points d'eau et passages : deux demandes, jamais refaites.
  expect(asked(network).map((url) => url.searchParams.get("type_points"))).toEqual(["7,9,10,29", "23,3"]);
  expect(network.unexpected).toEqual([]);
});

test("la fiche : texte des contributeurs, date, lien, et le repère sur la carte", async ({ page, network }) => {
  await openPlaces(page);
  await around(page).click();
  await results(page).filter({ hasText: "Gîte Imaginaire" }).click();
  const sheet = section(page).getByRole("article", { name: "Gîte Imaginaire" });
  await expect(sheet).toContainText("Commune fictive");
  const heading = sheet.getByRole("heading", { level: 3 });
  expect(await fontSize(heading)).toBeGreaterThan(await fontSize(sheet.getByText("12 places indiquées")));
  expect((await sheet.getByRole("button", { name: "Revenir à la liste" }).boundingBox())!.x).toBeCloseTo(await textLeft(heading), 0);
  const firstComment = sheet.getByRole("list", { name: "Commentaires de refuges.info" }).getByRole("listitem").first();
  expect((await firstComment.getByRole("link", { name: "Voir le message sur refuges.info" }).boundingBox())!.x).toBeCloseTo(await textLeft(firstComment.getByText("Par Pseudo Inventé")), 0);
  // Le texte est montré tel quel : aucun balisage n'est interprété.
  await expect(sheet).toContainText("Par le sentier fictif <b>sans balisage</b>.");
  await expect(sheet).toContainText("Eau à moins de 100m");
  await expect(sheet).toContainText("Fiche modifiée le 11 juin 2025");
  await expect(sheet).toContainText("Les tarifs n’ont pas de champ");
  await expect(sheet.getByRole("link", { name: /Voir la fiche sur refuges.info/ })).toHaveAttribute("href", "https://www.refuges.info/point/1/fictif/");
  expect(asked(network).map((url) => url.searchParams.get("id") ?? url.searchParams.get("id_point"))).toEqual([null, null, "1", "1"]);

  // Commentaires de refuges.info : auteur toujours visible, BBCode retiré sans être interprété, long texte replié.
  const comments = sheet.getByRole("list", { name: "Commentaires de refuges.info" });
  await expect(comments.getByRole("listitem")).toHaveCount(3);
  await expect(comments.locator(".hut-comment-avatar").first()).toHaveAttribute("aria-hidden", "true");
  await expect(comments).toContainText("Par Pseudo Inventé");
  await expect(comments).toContainText("Auteur non indiqué");
  const first = comments.getByRole("listitem").first();
  await expect(first).toContainText(/écrit le 12 août 2026 \((aujourd’hui|il y a \d+ jours?)\)/);
  await expect(first.getByRole("link", { name: "CC BY-SA 2.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/2.0/deed.fr");
  await expect(comments).not.toContainText("[color=red]");
  await expect(comments.getByRole("link", { name: "Voir le message sur refuges.info" }).first()).toHaveAttribute("href", "https://www.refuges.info/point/1/fictif/#C48086");
  const longComment = comments.getByRole("listitem").nth(2);
  await expect(longComment.getByText("Texte long inventé.", { exact: false })).not.toBeVisible();
  await longComment.getByText("Lire ce long commentaire").click();
  await expect(longComment.getByText("Texte long inventé.", { exact: false })).toBeVisible();

  await sheet.getByRole("button", { name: "Voir sur la carte" }).click();
  await expect(page.getByRole("img", { name: "Repère : Gîte Imaginaire" })).toBeVisible();
  await expect.poll(async () => {
    const { lat, zoom } = await readCenter(page);
    return Math.abs(lat - 46.005) < 0.002 && Math.round(zoom) === 14;
  }).toBe(true);
  await sheet.getByRole("button", { name: "Revenir à la liste" }).click();
  await expect(results(page)).toHaveCount(2);
});

test("points d'eau et passages délicats : à part des hébergements, datés, avec leur limite", async ({ page }) => {
  await openPlaces(page);
  await around(page).click();
  const points = section(page).getByRole("region", { name: "Points d’eau et passages délicats (refuges.info)" });
  await expect(points.getByText("peut être sec ou gelé", { exact: false })).toBeVisible();
  await expect(points.getByRole("listitem")).toHaveCount(2);
  await points.getByText("Point d’eau : Fontaine Inventée", { exact: false }).click();
  await expect(points).toContainText("Fiche modifiée le 5 juin 2025");
  await expect(points.getByRole("link", { name: /Voir la fiche sur refuges.info/ }).first()).toHaveAttribute("href", "https://www.refuges.info/point/21/fictif/");
  await expect(points).toContainText("Passage délicat : Passage Fictif");
  // Deux longueurs côte à côte : la distance dit d'où elle est comptée.
  await expect(points.locator("summary").first()).toContainText(/· à \d.*du centre/);
  await expect(results(page)).toHaveCount(2);
});

test("camptocamp : rien avant son bouton, fiche à la demande, inconnu dit non renseigné", async ({ page, network }) => {
  await openPlaces(page);
  const block = section(page).getByRole("region", { name: "Refuges, eau et accès selon camptocamp" });
  const relay = () => network.requests.filter((r) => new URL(r.url).pathname === "/api/itineraires/c2c");
  await expect(block.getByRole("button", { name: "camptocamp autour du centre" })).toBeVisible();
  expect(relay()).toEqual([]);
  await block.getByRole("button", { name: "camptocamp autour du centre" }).click();
  const found = block.getByRole("list", { name: "Points de passage camptocamp" }).getByRole("button", { name: /Refuge Camptocamp Inventé/ });
  await expect(found).toContainText(/· à \d.*du centre · camptocamp/);
  // Le pictogramme tient sur la ligne du nom.
  const name = (await found.locator("strong").boundingBox())!;
  expect(name.height).toBeLessThan(2 * await fontSize(found.locator("strong")));
  await found.click();
  const sheet = block.getByRole("article", { name: "Refuge Camptocamp Inventé" });
  await expect(sheet).toContainText("clé nécessaire");
  await expect(sheet).toContainText("non renseigné");
  await expect(sheet).toContainText("Fiche modifiée le 2 mars 2025");
  await expect(sheet).toContainText("Contributeurs : Autrice Inventée.");
  const heading = sheet.getByRole("heading", { level: 4 });
  expect(await fontSize(heading)).toBeGreaterThan(await fontSize(sheet.getByText("Refuge · 2 100 m")));
  expect((await sheet.getByRole("button", { name: "Revenir à la liste camptocamp" }).boundingBox())!.x).toBeCloseTo(await textLeft(heading), 0);
  await expect(sheet.getByRole("link", { name: /Voir ou corriger sur camptocamp/ })).toHaveAttribute("href", "https://www.camptocamp.org/waypoints/301");
  expect(relay()).toHaveLength(2);
  expect(network.unexpected).toEqual([]);
});

const overpassAsked = (network: Network) => network.requests.filter((r) => new URL(r.url).pathname === "/api/osm").map((r) => new URL(r.url).searchParams.get("kind")!);

test("la fiche : période déclarée dans OpenStreetMap, datée et liée, seulement à l'ouverture", async ({ page, network }) => {
  await openPlaces(page);
  await around(page).click();
  await expect(results(page)).toHaveCount(2);
  expect(overpassAsked(network)).toEqual([]);
  await results(page).filter({ hasText: "Gîte Imaginaire" }).click();
  const opening = section(page).getByRole("region", { name: "Ouverture déclarée" });
  await expect(opening).toContainText("du 15 juin au 20 septembre");
  await expect(opening).toContainText("Jun 15-Sep 20");
  await expect(opening).toContainText("Réservation : obligatoire");
  await expect(opening).toContainText("Gîte Imaginaire");
  await expect(opening).toContainText("3 mai 2024");
  await expect(opening).toContainText("peut être ancienne");
  await expect(opening).toContainText("© les contributeurs d’OpenStreetMap");
  await expect(opening.getByRole("link", { name: /Voir l’objet sur OpenStreetMap/ })).toHaveAttribute("href", "https://www.openstreetmap.org/node/4242");
  await expect(opening.getByRole("link", { name: /gite.example/ })).toHaveAttribute("href", "https://gite.example/");
  await expect(opening.getByRole("link", { name: /reservation.example/ })).toHaveAttribute("href", "https://reservation.example/gite");
  await expect(opening).not.toContainText("aujourd’hui");
  expect(overpassAsked(network)).toHaveLength(1);
  expect(network.unexpected).toEqual([]);
});

test("Overpass en panne : la période est dite illisible, la fiche refuges.info reste", async ({ page, network }) => {
  await openPlaces(page);
  network.down.add("osm-busy");
  await around(page).click();
  await results(page).filter({ hasText: "Gîte Imaginaire" }).click();
  const sheet = section(page).getByRole("article", { name: "Gîte Imaginaire" });
  await expect(sheet.getByRole("region", { name: "Ouverture déclarée" }).getByRole("alert")).toContainText("n’a pas pu être lue");
  await expect(sheet).toContainText("Commune fictive");
});

test("refuges.info dit « Fermée » : la contradiction avec la période est signalée", async ({ page, network }) => {
  await openPlaces(page);
  network.down.add("refuges-closed");
  await around(page).click();
  await results(page).filter({ hasText: "Gîte Imaginaire" }).click();
  const opening = section(page).getByRole("region", { name: "Ouverture déclarée" });
  await expect(opening.getByRole("alert")).toContainText("refuges.info indique « Fermée »");
  await expect(opening.getByRole("alert")).toContainText("contredit");
});

test.describe("réseau coupé en cours de page", () => {
  // Le service worker du hors ligne fait ses propres demandes : la coupure simulée ne les verrait pas.
  test.use({ serviceWorkers: "block" });

  test("un morceau de code introuvable : la période est dite illisible, la fiche refuges.info reste", async ({ page }) => {
    await openPlaces(page);
    await around(page).click();
    await expect(results(page)).toHaveCount(2);
    await page.route("**/_next/static/**", (route) => route.abort());
    await results(page).filter({ hasText: "Gîte Imaginaire" }).click();
    const sheet = section(page).getByRole("article", { name: "Gîte Imaginaire" });
    await expect(sheet).toContainText("Commune fictive");
    await expect(sheet.getByRole("alert").filter({ hasText: "période d’ouverture" })).toBeVisible();
    await expect(sheet.getByText("Demande à OpenStreetMap", { exact: false })).toHaveCount(0);
  });
});

/** Catalogue inventé : la même fiche que le gîte de refuges.info, avec sa page de réservation. */
async function catalogueWithBooking(page: Page) {
  const hut = {
    id: "r1", name: "Gîte Imaginaire", otherNames: [], category: "refuge", lat: 46.005, lng: 9.6, altitude: 2100, countries: ["CH"], region: null, massif: null,
    references: [{ source: "refuges.info", ref: "1", url: null, sourceDate: null, collectedOn: "2026-12-20" }],
    claims: [{ field: "siteReservation", value: "https://exemple.invalid/resa", source: "osm", sourceDate: "2026-12-20", collectedOn: "2026-12-20", confirmedOn: null, author: null, level: "declare", validDays: null }],
    missingSince: null,
  };
  await page.route("**/data/refuges/**", (route) => {
    const file = new URL(route.request().url()).pathname.split("/").pop()!;
    return route.fulfill({ json: file === "index.json" ? { cells: { N46E009: 1 }, dataDate: "2026-12-23" } : { structures: [hut] } });
  });
}

for (const closed of [false, true]) {
  test(`fiche d'un refuge ${closed ? "fermé : aucun lien de réservation" : "sans état : le lien de réservation"}`, async ({ page, network }) => {
    await catalogueWithBooking(page);
    if (closed) network.down.add("refuges-closed");
    await openPlaces(page);
    await around(page).click();
    await results(page).filter({ hasText: "Gîte Imaginaire" }).click();
    const sheet = section(page).getByRole("article", { name: "Gîte Imaginaire" });
    await expect(sheet).toContainText("Commune fictive");
    const link = sheet.getByRole("link", { name: /réserver/ });
    if (!closed) return expect(link).toHaveAttribute("href", "https://exemple.invalid/resa");
    await page.waitForTimeout(800);
    await expect(link).toHaveCount(0);
  });
}

test("les commentaires en panne ne cachent pas la fiche", async ({ page, network }) => {
  await openPlaces(page);
  network.down.add("refuges-comments");
  await around(page).click();
  await results(page).filter({ hasText: "Gîte Imaginaire" }).click();
  const sheet = section(page).getByRole("article", { name: "Gîte Imaginaire" });
  await expect(sheet).toContainText("Commune fictive");
  await expect(sheet.getByRole("alert")).toContainText("Les commentaires n’ont pas pu être lus.");
  await expect(sheet.getByRole("list", { name: "Commentaires de refuges.info" })).toHaveCount(0);
});

test("le long de la trace : un rectangle part, jamais ses points", async ({ page, network }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await openSearch(page, "Refuges et cabanes");
  expect(asked(network)).toEqual([]);
  await section(page).getByRole("button", { name: "Le long de ma trace" }).click();
  await expect(results(page)).toHaveCount(2);
  await expect(section(page).getByRole("status")).toContainText("à 3 km ou moins de ta trace");
  await expect(results(page).nth(0)).toContainText("de la trace");
  const [url] = asked(network);
  const [west, south, east, north] = url.searchParams.get("bbox")!.split(",").map(Number);
  expect(west < 5.97 && south < 44.98 && east > 6.03 && north > 45.06).toBe(true);
  expect([...url.searchParams.keys()].sort()).toEqual(["bbox", "detail", "nb_points", "type_points"]);
});

test("zone vide ou service en panne : la page le dit, sans rien inventer", async ({ page, network }) => {
  await openPlaces(page);
  network.down.add("refuges");
  await around(page).click();
  await expect(section(page).getByRole("alert")).toContainText("n’a pas répondu");
  await expect(section(page).getByRole("link", { name: /refuges.info/ })).toBeVisible();
  await expect(results(page)).toHaveCount(0);
  network.down.delete("refuges");
  network.down.add("refuges-empty");
  await around(page).click();
  await expect(section(page).getByRole("status")).toContainText("Ça ne prouve pas qu’il n’y en a pas");
  await expect(results(page)).toHaveCount(0);
});

test("noter un refuge dans la sortie : sans trace rien à noter, avec une trace il suit la sortie jusqu'à la fiche", async ({ page }) => {
  await openPlaces(page);
  await around(page).click();
  await results(page).filter({ hasText: "Gîte Imaginaire" }).click();
  const sheet = section(page).getByRole("article", { name: "Gîte Imaginaire" });
  await expect(sheet.getByRole("button", { name: "Noter dans ma sortie" })).toHaveCount(0);

  await page.getByRole("tab", { name: "Sortie" }).click();
  await importTrack(page, "montee-fictive.gpx");
  await openSearch(page, "Refuges et cabanes");
  await around(page).click();
  await results(page).filter({ hasText: "Gîte Imaginaire" }).click();
  // L'action principale vient en premier.
  await expect(sheet.getByRole("button", { name: /^(Noter dans ma sortie|Voir sur la carte)$/ })).toHaveText(["Noter dans ma sortie", "Voir sur la carte"]);
  await sheet.getByRole("button", { name: "Noter dans ma sortie" }).click();
  await expect(sheet.getByText("Noté dans ma sortie")).toBeVisible();

  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Itinéraire");
  const kept = page.getByRole("region", { name: "Refuges et abris notés" });
  await expect(kept.getByRole("listitem")).toHaveCount(1);
  await expect(kept.getByRole("listitem")).toContainText("Gîte Imaginaire");
  await expect(kept.getByRole("listitem")).toContainText("copié le");
  await expect(kept).toContainText("refuges.info");
  await expect(kept).toContainText("n’est pas un refuge ouvert");
  // « Retirer » est discret : un voile, aucun trait visible.
  await expect(kept.getByRole("button", { name: "Retirer Gîte Imaginaire" })).toHaveCSS("border-bottom-color", "rgba(0, 0, 0, 0)");

  await goToStep(page, "Fiche");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Télécharger la fiche" }).click()]);
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  const html = Buffer.concat(chunks).toString("utf8");
  expect(html).toContain("<h2>Refuges et abris notés</h2>");
  expect(html).toContain("Gîte Imaginaire");

  await goToStep(page, "Itinéraire");
  await kept.getByRole("button", { name: "Retirer Gîte Imaginaire" }).click();
  await expect(kept.getByRole("listitem")).toHaveCount(0);
  await expect(kept).toContainText("Aucun refuge noté");
});

test("les hébergements trouvés se posent sur la carte, se retirent d'une case, et un repère ouvre la fiche", async ({ page }) => {
  await openPlaces(page);
  const markers = page.locator(".hut-marker");
  await expect(markers).toHaveCount(0);
  await around(page).click();
  await expect(markers).toHaveCount(2);
  // Décoratifs pour la lecture d'écran : la liste dit la même chose.
  await expect(markers.first()).toHaveAttribute("aria-hidden", "true");
  await section(page).getByRole("checkbox", { name: "Montrer les hébergements trouvés sur la carte" }).uncheck();
  await expect(markers).toHaveCount(0);
  await section(page).getByRole("checkbox", { name: "Montrer les hébergements trouvés sur la carte" }).check();
  await expect(markers).toHaveCount(2);
  await markers.first().dispatchEvent("click");
  await expect(section(page).getByRole("article")).toBeVisible();
});

test("les points camptocamp tardent : le reste du panneau reste affiché", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  let waiting = false;
  await page.route("**/_next/static/chunks/*.js", async (route) => {
    const response = await route.fetch();
    if ((await response.text()).includes("Points de passage camptocamp")) {
      waiting = true;
      await held;
    }
    await route.fulfill({ response });
  });
  await page.goto("/fr/carte/outils?onglet=explorer&section=massifs");
  await expect.poll(() => waiting).toBe(true);
  await expect(page.locator(".massifs").getByRole("button", { name: /^Écrins/ })).toBeVisible();
  release();
});
