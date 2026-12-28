import { expect, info, openMap, test } from "./support";

type Page = import("@playwright/test").Page;
const TITLE = "Routes et cols";
const block = (page: Page) => page.getByRole("region", { name: TITLE, exact: true });
const asked = (page: Page) => {
  const urls: string[] = [];
  page.on("request", (request) => { if (/\/api\/routes\/|\/api\/osm|\/data\/cols\/|\/wfs\/ows|opendatahub/.test(request.url())) urls.push(request.url()); });
  return urls;
};

async function openBlock(page: Page) {
  await openMap(page);
  await page.getByRole("button", { name: "Essayer avec une trace fictive" }).click();
  await page.getByRole("button", { name: TITLE }).click();
}
const search = (page: Page) => block(page).getByRole("button", { name: "Chercher les événements routiers" }).click();

test("rien ne part sans geste ; événements triés, datés, bornés au rayon, jamais « ouvert »", async ({ page }) => {
  const urls = asked(page);
  await openBlock(page);
  await expect(block(page)).toContainText("à moins de 30 km du départ");
  await info(block(page)).click();
  await expect(page.getByText("ton navigateur envoie à l’IGN un rectangle", { exact: false })).toBeVisible();
  await page.keyboard.press("Escape");
  expect(urls).toEqual([]);

  await search(page);
  const bison = block(page).getByRole("list", { name: "Événements publiés par Bison Futé" }).getByRole("listitem");
  await expect(bison).toHaveCount(2);
  await expect(bison.first()).toContainText("Fermeture hivernale");
  await expect(bison.first()).toContainText("La date de réouverture est prévisionnelle");
  await expect(bison.first()).toContainText("du départ à vol d’oiseau");
  await expect(bison.first()).toContainText(/Publié le .+ · Direction fictive des routes/);
  await expect(bison.nth(1)).toContainText("Prévu");
  await expect(bison.nth(1)).toContainText("sans date de fin publiée");
  const closures = block(page).getByRole("list", { name: "Fermetures saisonnières habituelles (IGN)" });
  await expect(closures).toContainText("hiver, du 1er décembre au 30 avril");
  await expect(closures).toContainText("Tronçon modifié le 7 décembre 2025");
  await expect(block(page)).toContainText(/Fichier du \d{2}\/\d{2} à \d{2} h \d{2}/);
  await expect(block(page)).not.toContainText("D999");
  await expect(block(page)).not.toContainText("D888");
  await expect(block(page)).not.toContainText(/route ouverte\b(?! :)|praticable|déneigée/i);
  // Hors de la province de Bolzano, ses annonces ne sont pas demandées ; AlpiSafe ne reçoit aucun point.
  expect(urls.filter((url) => url.includes("opendatahub"))).toEqual([]);
  expect(new URL(urls.find((url) => url.includes("/api/routes/"))!).search).toBe("");
});

test("liste vide, source en panne, fichier ancien puis périmé", async ({ page, network }) => {
  await openBlock(page);
  network.down.add("roads-empty");
  await search(page);
  await expect(block(page)).toContainText("Rien de publié ici dans ce flux. Ça ne veut pas dire que la route est ouverte");
  await expect(block(page)).toContainText("Aucune fermeture saisonnière notée ici. Ça ne veut pas dire que la route est ouverte.");

  network.down.delete("roads-empty");
  network.down.add("ign-wfs");
  network.down.add("bison-old");
  await search(page);
  await expect(block(page)).toContainText("L’IGN n’a pas répondu.");
  await expect(block(page).getByRole("status")).toContainText("IGN : pas de réponse.");
  await expect(block(page)).toContainText("Fichier ancien (plus de 2 h)");
  await expect(block(page)).toContainText("Fermeture fictive du col.");

  network.down.add("bison-stale");
  await search(page);
  await expect(block(page)).toContainText("Fichier de plus de 6 h : la liste n’est pas affichée.");
  await expect(block(page)).not.toContainText("Fermeture fictive du col.");
  await expect(block(page).getByRole("link", { name: "Bison Futé" })).toHaveAttribute("href", "https://www.bison-fute.gouv.fr/");
});

test("Bison Futé en panne : dit, jamais lu comme « rien de publié »", async ({ page, network }) => {
  await openBlock(page);
  network.down.add("bison");
  await search(page);
  await expect(block(page)).toContainText("Bison Futé n’a pas répondu.");
  await expect(block(page)).not.toContainText("Rien de publié");
  await expect(block(page).getByRole("status")).toHaveText("Bison Futé : pas de réponse. IGN : 1 fermeture saisonnière. OpenStreetMap : aucune restriction saisonnière trouvée. Ça ne veut pas dire que la route est ouverte.");
});

test("départ dans le Haut-Adige : seules les annonces de la province sont demandées ; panne dite", async ({ page, network }) => {
  const urls = asked(page);
  await openMap(page);
  const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="essai"><trk><name>Trace fictive</name><trkseg><trkpt lat="46.50" lon="11.35"/><trkpt lat="46.51" lon="11.36"/></trkseg></trk></gpx>`;
  await page.locator('input[type="file"]').first().setInputFiles({ name: "bolzano.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx) });
  await page.getByRole("button", { name: TITLE }).click();
  await search(page);
  const list = block(page).getByRole("list", { name: "Annonces de la province de Bolzano" });
  await expect(list).toContainText("Fermeture hivernale");
  await expect(list.getByText("Passo fittizio: CHIUSURA INVERNALE.")).toHaveAttribute("lang", "it");
  await expect(list).toContainText("Province autonome de Bolzano");
  expect(urls.map((url) => (url.includes("opendatahub") ? "annonces" : new URL(url).pathname)).sort()).toEqual(["/data/cols/cols-osm.json", "annonces"]);
  await expect(block(page).getByRole("link", { name: "Circulation dans la province de Bolzano" })).toHaveAttribute("href", "https://traffico.provincia.bz.it/");

  network.down.add("roads-bolzano");
  await search(page);
  await expect(block(page)).toContainText("Les annonces de la province de Bolzano n’ont pas répondu.");
  await expect(block(page).getByRole("status")).toHaveText("Province de Bolzano : pas de réponse. OpenStreetMap : aucune restriction saisonnière trouvée. Ça ne veut pas dire que la route est ouverte.");
  await expect(block(page)).not.toContainText("Aucune annonce reprise ici");
});

async function load(page: Page, name: string, lat: number, lng: number) {
  await openMap(page);
  const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="essai"><trk><name>${name}</name><trkseg><trkpt lat="${lat}" lon="${lng}"/><trkpt lat="${lat + 0.01}" lon="${lng + 0.01}"/></trkseg></trk></gpx>`;
  await page.locator('input[type="file"]').first().setInputFiles({ name: "essai.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx) });
  await page.getByRole("button", { name: TITLE }).click();
}
const declared = "Restrictions saisonnières déclarées (OpenStreetMap)";
const declare = (page: Page) => block(page).getByRole("button", { name: "Chercher les restrictions déclarées" }).click();

test("départ en Suisse : col déclaré fermé par OpenStreetMap, source brute, limite dite", async ({ page }) => {
  const urls = asked(page);
  await load(page, "Furka fictive", 46.57, 8.42);
  expect(urls).toEqual([]);
  await declare(page);
  const list = block(page).getByRole("list", { name: declared });
  const furka = list.getByRole("listitem").filter({ hasText: "Furkapass, 2429 m" });
  await expect(furka).toContainText("Accès interdit d’octobre à mai");
  await expect(furka).toContainText("access:conditional = no @ (Oct-May)");
  await expect(block(page).getByRole("status")).toHaveText(/^OpenStreetMap : \d+ lignes de restrictions saisonnières déclarées\.$/);
  await expect(block(page)).toContainText("Saisi par des contributeurs d’OpenStreetMap, parfois depuis longtemps. Pas l’état du jour. Copie de la base du 27 décembre 2026.");
  await expect(block(page)).toContainText("le Port de Larrau (D26, NA-2011) n’en portait aucune");
  await expect(block(page).getByRole("link", { name: "Cols suisses (TCS)" })).toBeVisible();
  expect(urls).toHaveLength(1);
  expect(urls[0]).toMatch(/\/data\/cols\/cols-osm\.json$/);
});

test("fichier des restrictions non chargé : dit, jamais lu comme « rien trouvé »", async ({ page, network }) => {
  await load(page, "Furka fictive", 46.57, 8.42);
  network.down.add("cols-file");
  await declare(page);
  await expect(block(page)).toContainText("Le fichier des restrictions déclarées n’a pas chargé.");
  await expect(block(page).getByRole("status")).toHaveText("OpenStreetMap : pas de réponse.");
  await expect(block(page)).not.toContainText("Aucune restriction saisonnière trouvée");
});

test("départ en Navarre : incidents en espagnol, valeurs connues traduites ; source coupée", async ({ page, network }) => {
  await load(page, "Irati fictive", 42.91, -1.09);
  await search(page);
  const list = block(page).getByRole("list", { name: "Incidents publiés par la Navarre" });
  await expect(list).toContainText("Carretera cortada (route coupée)");
  await expect(list.getByText("Port de Larrau", { exact: false })).toHaveAttribute("lang", "es");
  await expect(block(page)).toContainText("Fuente de los datos: Gobierno de Navarra");
  await expect(block(page).getByRole("status")).toHaveText(/Navarre : \d+ incidents(, fichier ancien)?\. OpenStreetMap : /);
  await expect(block(page)).toContainText("fuseau non précisé");
  network.down.add("navarre");
  await search(page);
  await expect(block(page)).toContainText("La Navarre n’a pas répondu.");
});
