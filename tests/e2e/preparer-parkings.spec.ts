import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./support";

const fictivePlace = { kind: "lieu", name: "Col Fictif", where: "", lat: 45.38, lng: 6.83, zoom: 11, source: "ign", url: null };
const massif = { ...fictivePlace, kind: "massif", name: "Massif Fictif", source: "alpisafe" };
const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="45.0458" lon="6.405"><ele>1500</ele></trkpt><trkpt lat="45.05" lon="6.41"><ele>1600</ele></trkpt></trkseg></trk></gpx>`;

async function seed(page: Page, place: Record<string, unknown> = fictivePlace, text: string | null = null) {
  await page.goto("/fr/preparer");
  await expect(page.getByText("Aucun lieu choisi.")).toBeVisible();
  await page.evaluate((outing) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
    request.onsuccess = () => {
      const transaction = request.result.transaction("sorties", "readwrite");
      transaction.objectStore("sorties").put(outing);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  }), {
    version: 1, id: "posee", savedAt: "2026-11-02T10:00:00.000Z", title: "Sortie fictive", prep: { place },
    details: { activity: "randonnee", date: "2026-12-31", days: 1, participants: [] },
    ...(text && { main: { fileName: "fictive.gpx", demo: false, text } }),
  });
  await page.goto("/fr/preparer/organisation?sortie=posee");
}

const asked = (page: Page) => {
  const urls: URL[] = [];
  page.on("request", (request) => { if (request.url().includes("/api/osm?kind=")) urls.push(new URL(request.url())); });
  return urls;
};
const summary = (page: Page) => page.locator('.prep-nearby[data-bloc="transports"] > summary');
const block = (page: Page) => page.locator('.prep-nearby[data-bloc="transports"]');
const search = (page: Page) => block(page).getByRole("button", { name: "Chercher les parkings" });
const parkings = (page: Page) => block(page).getByRole("list", { name: "Parkings trouvés" }).getByRole("listitem");
const parkingMarker = (page: Page) => page.getByRole("img", { name: "Repère : Parking fictif du Pré" });
const unmark = (page: Page) => page.getByRole("button", { name: "Retirer le repère", exact: true });

async function change(page: Page, name: string) {
  await page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: /^Lieu et date/ }).click();
  await page.getByRole("button", { name: "Changer de lieu", exact: false }).click();
  await page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: /^Organisation/ }).click();
  // La page est gardée par Next d'une visite à l'autre : on attend qu'elle montre le nouveau lieu.
  await expect(page.getByRole("img", { name: `Repère : ${name}` })).toBeAttached();
  if (!(await block(page).evaluate((element: HTMLDetailsElement) => element.open))) await summary(page).click();
}

test("bloc fermé sous « Accès » : rien ne part à l'ouverture, puis recherche depuis le lieu", async ({ page }) => {
  const urls = asked(page);
  await seed(page);
  await expect(page.getByRole("textbox", { name: "Route, navette, stationnement" })).toBeVisible();
  await expect(summary(page)).toHaveText("Parkings et transports");
  await expect(search(page)).toBeHidden();
  await summary(page).click();
  await expect(block(page)).toContainText("à moins de 1,5 km du lieu choisi");
  await expect(block(page)).toContainText(/seul le point du lieu choisi, arrondi à une dizaine de mètres, part chez Overpass/);
  expect(urls).toEqual([]);

  await search(page).click();
  await expect(parkings(page)).toHaveCount(2);
  await expect(parkings(page).first()).toContainText("du lieu choisi à vol d’oiseau");
  await expect(block(page)).not.toContainText(/centre de la carte|centre cherché/);
  await expect(block(page)).toContainText("ODbL");
  await expect(block(page)).toContainText("Les places libres sont inconnues.");
  expect(urls).toHaveLength(1);
  expect(urls[0].searchParams.get("lat")).toBe("45.38");
  expect(urls[0].searchParams.get("lng")).toBe("6.83");

  await block(page).getByRole("button", { name: "Chercher les arrêts" }).click();
  const stops = block(page).getByRole("list", { name: "Arrêts trouvés" }).getByRole("listitem");
  await expect(stops.first()).toContainText("du lieu choisi à vol d’oiseau");
  // Replier garde les réponses.
  await summary(page).click();
  await summary(page).click();
  await expect(parkings(page)).toHaveCount(2);
});

test("avec une trace lisible : la recherche part de son premier point", async ({ page }) => {
  const urls = asked(page);
  await seed(page, fictivePlace, gpx);
  await summary(page).click();
  await expect(block(page)).toContainText("du départ de ta trace");
  await search(page).click();
  await expect(parkings(page).first()).toContainText("du départ à vol d’oiseau");
  expect(urls[0].searchParams.get("lat")).toBe("45.0458");
  expect(urls[0].searchParams.get("lng")).toBe("6.405");
});

test("trace illisible : la recherche part du lieu, et le bloc le dit", async ({ page }) => {
  const urls = asked(page);
  await seed(page, fictivePlace, "pas une trace");
  await summary(page).click();
  await expect(block(page)).toContainText("La trace jointe n’a pas pu être lue");
  await search(page).click();
  await expect(parkings(page)).toHaveCount(2);
  expect(urls[0].searchParams.get("lat")).toBe("45.38");
});

test("massif : le point est son centre approximatif, avec le lien pour préciser le lieu", async ({ page }) => {
  await seed(page, massif);
  await summary(page).click();
  await expect(block(page)).toContainText("centre approximatif");
  await expect(block(page)).toContainText("peu de chances");
  await expect(block(page).getByRole("link", { name: "Choisir un lieu plus précis" })).toHaveAttribute("href", "/fr/preparer?sortie=posee#changer");
});

test("changer de lieu efface les réponses, et une réponse tardive de l'ancien lieu ne s'affiche pas", async ({ page }) => {
  await seed(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  let hold = false;
  await page.route("**/api/osm?kind=parkings*", async (route) => {
    if (hold) await held;
    await route.fallback();
  });
  await summary(page).click();
  await search(page).click();
  await expect(parkings(page)).toHaveCount(2);

  await change(page, "Mercantour");
  await expect(search(page)).toBeEnabled();
  await expect(parkings(page)).toHaveCount(0);

  hold = true;
  await search(page).click();
  await expect(block(page).getByRole("status").filter({ hasText: "Demande à Overpass" })).toBeVisible();
  await change(page, "Écrins");
  const late = page.waitForResponse((response) => response.url().includes("/api/osm?kind=parkings"));
  release();
  await (await late).finished();
  await expect(search(page)).toBeEnabled();
  await expect(parkings(page)).toHaveCount(0);
});

test("panne, service occupé et liste vide se disent sans conclure", async ({ page, network }) => {
  await seed(page);
  await summary(page).click();
  network.down.add("osm-busy");
  await search(page).click();
  await expect(block(page).getByRole("alert")).toContainText("Overpass est occupé");
  network.down.delete("osm-busy");
  network.down.add("osm");
  await search(page).click();
  await expect(block(page).getByRole("alert")).toContainText("Overpass n’a pas répondu");
  network.down.delete("osm");
  await page.route("**/api/osm?kind=parkings*", (route) => route.fulfill({ json: { status: "ok", data: { elements: [] } } }));
  await search(page).click();
  await expect(block(page)).toContainText("Aucun parking dessiné dans OpenStreetMap ici.");
  await expect(block(page)).toContainText("Ça ne veut pas dire qu’il n’y a nulle part où te garer");
});

test("« Voir sur la carte » : ouvre la carte masquée, pose le parking ou l'arrêt, et le retire", async ({ page }) => {
  await seed(page);
  const map = page.locator(".prep-mini-map");
  await map.getByRole("button", { name: "Masquer" }).click();
  await expect(map.locator(".prep-map")).toBeHidden();
  await summary(page).click();
  await search(page).click();
  await expect(unmark(page)).toHaveCount(0);
  await block(page).getByRole("button", { name: "Voir Parking fictif du Pré sur la carte" }).click();
  await expect(parkingMarker(page)).toBeInViewport();
  await unmark(page).click();
  await expect(parkingMarker(page)).toHaveCount(0);

  await block(page).getByRole("button", { name: "Chercher les arrêts" }).click();
  await block(page).getByRole("button", { name: "Voir Quai fictif sur la carte" }).click();
  await expect(page.getByRole("img", { name: "Repère : Quai fictif" })).toBeInViewport();
});

test("sur téléphone : la carte est amenée à l'écran", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 839 });
  await seed(page);
  await summary(page).click();
  await search(page).click();
  const show = block(page).getByRole("button", { name: "Voir Parking sans nom sur la carte" });
  await show.scrollIntoViewIfNeeded();
  await show.click();
  await expect(page.getByRole("img", { name: "Repère : Parking sans nom" })).toBeInViewport();
  await expect(unmark(page)).toBeInViewport();
});

test("le repère disparaît avec son lieu, et ne revient pas avec lui", async ({ page }) => {
  await seed(page);
  await summary(page).click();
  await search(page).click();
  await block(page).getByRole("button", { name: "Voir Parking fictif du Pré sur la carte" }).click();
  await expect(parkingMarker(page)).toBeInViewport();
  await change(page, "Mercantour");
  await expect(parkingMarker(page)).toHaveCount(0);
  await expect(unmark(page)).toHaveCount(0);
});

test("montrer un repère n'ouvre pas la carte des autres étapes, et le retirer garde le focus", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await seed(page);
  await summary(page).click();
  await search(page).click();
  await block(page).getByRole("button", { name: "Voir Parking fictif du Pré sur la carte" }).click();
  await expect(parkingMarker(page)).toBeInViewport();
  expect(await page.evaluate(() => localStorage.getItem("alpisafe:prep-carte") ?? "")).not.toContain('"open":true');
  await unmark(page).focus();
  await page.keyboard.press("Enter");
  await expect(unmark(page)).toHaveCount(0);
  await expect(page.locator(".prep-mini-map").getByRole("button", { name: "Masquer" })).toBeFocused();
});

// Routes et cols, zones protégées, fermetures suisses : sous « Parkings et transports ».

const swissPlace = { ...fictivePlace, name: "Col Fictif Suisse", lat: 46.02, lng: 7.75 };
const swissGpx = gpx.replace('lat="45.0458" lon="6.405"', 'lat="46.02" lon="7.75"').replace('lat="45.05" lon="6.41"', 'lat="46.03" lon="7.76"');

type Bloc = "routes" | "zones" | "fermetures" | "ski";
const fold = (page: Page, bloc: Bloc) => page.locator(`.prep-nearby[data-bloc="${bloc}"]`);
const open = (page: Page, bloc: Bloc) => fold(page, bloc).locator(":scope > summary").click();
const searchRoads = (page: Page) => fold(page, "routes").getByRole("button", { name: /^Chercher les (événements routiers|restrictions déclarées)$/ });
const searchZones = (page: Page) => fold(page, "zones").getByRole("button", { name: "Chercher les zones" });
const searchClosures = (page: Page) => fold(page, "fermetures").getByRole("button", { name: "Chercher les signalements" });
/** Au plus près des annonces routières fictives. */
const nearRoads = { ...fictivePlace, lat: 45.05, lng: 6.4 };
const roadList = (page: Page) => fold(page, "routes").getByRole("list", { name: "Événements publiés par Bison Futé" });

/** Services des zones et des fermetures, fictifs : une réserve au départ de la trace française. */
async function services(page: Page) {
  const urls: string[] = [];
  const headers = { "access-control-allow-origin": "*" };
  const ring = [[6.4, 45.04], [6.41, 45.04], [6.41, 45.05], [6.4, 45.05], [6.4, 45.04]];
  await page.route("https://api3.geo.admin.ch/**", (route) => {
    urls.push(decodeURIComponent(route.request().url()));
    return route.fulfill({ headers, json: { results: [] } });
  });
  await page.route("https://apicarto.ign.fr/**", (route) => {
    const url = route.request().url();
    urls.push(url);
    const features = url.includes("/nature/rnn")
      ? [{ id: "FR3600999", geometry: { type: "MultiPolygon", coordinates: [[ring]] }, properties: { id_mnhn: "FR3600999", id_local: "x", nom: "Réserve Fictive", url: "https://inpn.mnhn.fr/espace/protege/FR3600999" } }]
      : [];
    return route.fulfill({ headers, json: { type: "FeatureCollection", features } });
  });
  page.on("request", (request) => { if (/\/api\/routes\/|\/data\/cols\/|\/wfs\/ows|opendatahub|\/api\/zones\/|\/zones\/pyrenees/.test(request.url())) urls.push(request.url()); });
  return urls;
}

test("replis fermés sous les parkings : rien ne part à l'ouverture, la réponse reste après repli", async ({ page }) => {
  const urls = await services(page);
  await seed(page, fictivePlace, gpx);
  await expect(page.locator(".prep-nearby > summary")).toHaveText(["Parkings et transports", "Routes et cols", "Zones protégées", "Domaines skiables"]);
  await expect(searchRoads(page)).toHaveCount(0);
  await open(page, "routes");
  await open(page, "zones");
  await expect(searchRoads(page)).toBeVisible();
  await expect(searchZones(page)).toBeVisible();
  await expect(fold(page, "routes")).toContainText("à moins de 30 km du départ");
  expect(urls).toEqual([]);

  await searchRoads(page).click();
  await expect(roadList(page).getByRole("listitem").first()).toContainText("du départ à vol d’oiseau");
  await searchZones(page).click();
  await expect(fold(page, "zones")).toContainText("Réserve Fictive");
  await open(page, "routes");
  await open(page, "routes");
  await open(page, "zones");
  await open(page, "zones");
  await expect(roadList(page)).toBeVisible();
  await expect(fold(page, "zones")).toContainText("Réserve Fictive");
});

test("sans trace : routes depuis le lieu, zones non cherchées et dites, pas de bloc suisse en France", async ({ page }) => {
  const urls = await services(page);
  await seed(page, nearRoads);
  // Le contour de la Suisse arrive après l'étape : le bloc pourrait apparaître après coup.
  await page.waitForLoadState("networkidle");
  await expect(fold(page, "fermetures")).toHaveCount(0);
  await open(page, "routes");
  await expect(fold(page, "routes")).toContainText("Sans trace, la recherche part du lieu de ta sortie, pas de ton départ.");
  await searchRoads(page).click();
  await expect(roadList(page).getByRole("listitem").first()).toContainText("du lieu à vol d’oiseau");
  await expect(fold(page, "routes")).not.toContainText(/du départ(?!ement)/);

  await open(page, "zones");
  await expect(fold(page, "zones")).toContainText("Sans trace, rien n’est cherché : ça ne veut pas dire qu’il n’y a ni zone ni règle.");
  await expect(searchZones(page)).toHaveCount(0);
  await expect(fold(page, "zones").getByRole("link", { name: "Joindre un tracé" })).toHaveAttribute("href", "/fr/preparer?sortie=posee#changer");
  expect(urls.filter((url) => /apicarto|geo\.admin/.test(url))).toEqual([]);
});

test("sans trace, lieu en Suisse : le bloc des chemins le dit et ne demande rien", async ({ page }) => {
  const urls = await services(page);
  await seed(page, swissPlace);
  await expect(fold(page, "fermetures").locator(":scope > summary")).toHaveText("Fermetures et déviations (Suisse)");
  await open(page, "fermetures");
  await expect(fold(page, "fermetures")).toContainText("Sans trace, rien n’est cherché : ça ne veut pas dire que les chemins sont ouverts.");
  await expect(searchClosures(page)).toHaveCount(0);
  await expect(fold(page, "fermetures").getByRole("link", { name: "Joindre un tracé" })).toBeVisible();
  expect(urls).toEqual([]);
});

test("trace en Suisse : signalements cherchés au clic, réponse gardée après repli et après un tour par une autre étape", async ({ page }) => {
  const urls = await services(page);
  await seed(page, swissPlace, swissGpx);
  await open(page, "fermetures");
  await expect(fold(page, "fermetures")).toContainText("Signalements des chemins de randonnée de Suisse");
  expect(urls).toEqual([]);
  await searchClosures(page).click();
  await expect(fold(page, "fermetures").getByRole("status")).toContainText(/signalement/i);
  await open(page, "zones");
  await searchZones(page).click();
  await expect(fold(page, "zones").getByText("Demandé le", { exact: false })).toBeVisible();
  await open(page, "fermetures");
  await open(page, "fermetures");
  await expect(fold(page, "fermetures")).toContainText("Suisse Rando");

  const steps = page.getByRole("navigation", { name: "Étapes de la préparation" });
  await steps.getByRole("link", { name: /^Lieu et date/ }).click();
  await expect(page.getByRole("button", { name: "Changer de lieu", exact: false })).toBeVisible();
  await steps.getByRole("link", { name: /^Organisation/ }).click();
  await expect(fold(page, "zones").getByText("Demandé le", { exact: false })).toBeVisible();
});

test("trace illisible : routes depuis le lieu, zones et chemins non cherchés et dits", async ({ page }) => {
  await seed(page, swissPlace, "pas une trace");
  await open(page, "routes");
  await expect(fold(page, "routes")).toContainText("La trace jointe n’a pas pu être lue");
  await expect(fold(page, "routes")).toContainText("Ton accès peut passer par une autre vallée ou un autre pays, pas toujours lu ici.");
  await expect(fold(page, "routes")).toContainText("du lieu");
  await open(page, "zones");
  await expect(fold(page, "zones")).toContainText("La trace est illisible : aucune zone n’est cherchée. Ça ne veut pas dire qu’il n’y en a pas.");
  await open(page, "fermetures");
  await expect(fold(page, "fermetures")).toContainText("La trace est illisible : les signalements ne sont pas cherchés. Ça ne veut pas dire que les chemins sont ouverts.");
});

test("massif sans trace : avertissement propre aux routes et lien", async ({ page }) => {
  await seed(page, massif);
  await open(page, "routes");
  await expect(fold(page, "routes")).toContainText("la recherche part de son centre approximatif. Des routes d’accès, sur ses bords ou un autre versant, peuvent manquer.");
  await expect(fold(page, "routes").getByRole("link", { name: "Choisir un lieu plus précis" })).toHaveAttribute("href", "/fr/preparer?sortie=posee#changer");
});

test("changer de lieu efface la réponse des routes, et une réponse tardive ne s'affiche pas", async ({ page }) => {
  await seed(page, nearRoads);
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  let hold = false;
  await page.route("**/api/routes/bison", async (route) => {
    if (hold) await held;
    await route.fallback();
  });
  const reopen = async (name: string) => {
    await change(page, name);
    if (!(await fold(page, "routes").evaluate((element: HTMLDetailsElement) => element.open))) await open(page, "routes");
  };
  await open(page, "routes");
  await searchRoads(page).click();
  await expect(roadList(page)).toBeVisible();
  await reopen("Mercantour");
  await expect(searchRoads(page)).toBeEnabled();
  await expect(roadList(page)).toHaveCount(0);

  hold = true;
  await searchRoads(page).click();
  await expect(fold(page, "routes").getByRole("status")).toHaveText("Lecture des sources…");
  await reopen("Écrins");
  const late = page.waitForResponse((response) => response.url().includes("/api/routes/bison"));
  release();
  await (await late).finished();
  await expect(searchRoads(page)).toBeEnabled();
  await expect(fold(page, "routes").getByRole("status")).toHaveText("");
});

test("retirer la trace efface la réponse des zones et le repère, même quand le lieu est à son départ", async ({ page }) => {
  await services(page);
  await seed(page, { ...fictivePlace, lat: 45.0458, lng: 6.405 }, gpx);
  await open(page, "zones");
  await searchZones(page).click();
  await fold(page, "zones").getByRole("button", { name: "Voir Réserve Fictive sur la carte" }).click();
  const mark = page.getByRole("img", { name: "Repère : Réserve Fictive" });
  await expect(mark).toBeVisible();

  const steps = page.getByRole("navigation", { name: "Étapes de la préparation" });
  await steps.getByRole("link", { name: /^Lieu et date/ }).click();
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Retirer la trace" }).click();
  await expect(page.getByRole("button", { name: "Retirer la trace" })).toHaveCount(0);
  await steps.getByRole("link", { name: /^Organisation/ }).click();
  await expect(page.getByRole("textbox", { name: "Route, navette, stationnement" })).toBeVisible();
  await expect(fold(page, "zones")).toContainText("Sans trace, rien n’est cherché");
  await expect(fold(page, "zones")).not.toContainText("Réserve Fictive");
  await expect(mark).toHaveCount(0);
});

test("une source en panne se dit", async ({ page, network }) => {
  await services(page);
  network.down.add("bison");
  await page.route("https://apicarto.ign.fr/**", (route) => route.fulfill({ status: 500, headers: { "access-control-allow-origin": "*" }, json: {} }));
  await seed(page, fictivePlace, gpx);
  await open(page, "routes");
  await searchRoads(page).click();
  await expect(fold(page, "routes")).toContainText("Bison Futé n’a pas répondu.");
  await open(page, "zones");
  await searchZones(page).click();
  await expect(fold(page, "zones").getByRole("alert")).toContainText("Sans réponse complète");
});

test("zones : « Voir sur la carte » pose le repère de la petite carte, et le retirer marche", async ({ page }) => {
  await services(page);
  await seed(page, fictivePlace, gpx);
  await open(page, "zones");
  await searchZones(page).click();
  await fold(page, "zones").getByRole("button", { name: "Voir Réserve Fictive sur la carte" }).click();
  await expect(page.getByRole("img", { name: "Repère : Réserve Fictive" })).toBeInViewport();
  await unmark(page).click();
  await expect(page.getByRole("img", { name: "Repère : Réserve Fictive" })).toHaveCount(0);
});

test("412 px : replis au clavier, sans défaut d'accessibilité ni défilement horizontal", async ({ page }) => {
  await services(page);
  await page.setViewportSize({ width: 412, height: 839 });
  await seed(page, swissPlace, swissGpx);
  for (const bloc of ["routes", "zones", "fermetures"] as const) {
    const head = fold(page, bloc).locator(":scope > summary");
    await head.focus();
    await page.keyboard.press("Enter");
    await expect(head).toBeFocused();
    expect((await head.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await searchRoads(page).focus();
  await page.keyboard.press("Enter");
  await expect(fold(page, "routes").getByRole("status")).not.toHaveText(/Lecture|^$/);
  await expect(searchRoads(page)).toBeFocused();
  await searchZones(page).focus();
  await page.keyboard.press("Enter");
  await expect(fold(page, "zones").getByText("Demandé le", { exact: false })).toBeVisible();
  await expect(searchZones(page)).toBeFocused();
  await searchClosures(page).click();
  await expect(fold(page, "fermetures").getByRole("status")).toContainText(/signalement/i);
  const { violations } = await new AxeBuilder({ page }).include(".prep-nearby").analyze();
  expect(violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test.describe("code d'un bloc introuvable", () => {
  // Un service worker servirait le code malgré la coupure.
  test.use({ serviceWorkers: "block" });

  test("le bloc dit lequel manque, l'étape reste", async ({ page }) => {
    await seed(page, swissPlace, swissGpx);
    await expect(fold(page, "fermetures")).toBeAttached();
    await page.waitForLoadState("networkidle");
    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    await open(page, "routes");
    await expect(fold(page, "routes").getByRole("alert")).toContainText("Les routes et cols n’ont pas pu être chargés");
    await open(page, "zones");
    await expect(fold(page, "zones").getByRole("alert")).toContainText("Les zones protégées n’ont pas pu être chargées");
    await open(page, "fermetures");
    await expect(fold(page, "fermetures").getByRole("alert")).toContainText("Les signalements des chemins suisses n’ont pas pu être chargés");
    await open(page, "ski");
    await expect(fold(page, "ski").getByRole("alert")).toContainText("Les domaines skiables n’ont pas pu être chargés");
    await expect(page.getByRole("textbox", { name: "Route, navette, stationnement" })).toBeVisible();
  });
});

// Domaines skiables : dernier repli. Les pistes fictives sont loin du lieu et de la trace.

const ski = (page: Page) => fold(page, "ski");
const searchSki = (page: Page) => ski(page).getByRole("button", { name: /^Chercher autour du (départ|lieu)$/ });
const areas = (page: Page) => ski(page).getByRole("list", { name: "Domaines trouvés" }).getByRole("listitem");
const showPistes = (page: Page) => ski(page).getByRole("button", { name: "Voir les pistes sur la carte" });
const showArea = (page: Page) => ski(page).getByRole("button", { name: "Voir sur la carte : Domaine fictif du Col" });
const areaMarker = (page: Page) => page.getByRole("img", { name: "Repère : Domaine fictif du Col" });
const drawn = (page: Page) => page.locator(".prep-mini-map .prep-map");
const placeMarker = (page: Page) => page.getByRole("img", { name: "Repère : Col Fictif" });
/** Le centre du rectangle demandé. */
const sentPoint = (url: URL) => {
  const [west, south, east, north] = url.searchParams.get("bbox")!.split(",").map(Number);
  return [Number(((south + north) / 2).toFixed(4)), Number(((west + east) / 2).toFixed(4))];
};

test("domaines : rien ne part à l'ouverture ; depuis le départ, pistes et repère sur la petite carte, puis tout se retire", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const urls = asked(page);
  await seed(page, fictivePlace, gpx);
  await open(page, "ski");
  await expect(ski(page)).toContainText("du départ");
  await expect(searchSki(page)).toHaveText("Chercher autour du départ");
  expect(urls).toEqual([]);

  await searchSki(page).click();
  await expect(areas(page)).toHaveCount(2);
  await expect(areas(page).first()).toContainText("du départ, à vol d’oiseau");
  expect(urls).toHaveLength(1);
  expect(sentPoint(urls[0])).toEqual([45.0458, 6.405]);
  await expect(drawn(page)).toHaveAttribute("data-pistes", "1");

  await showPistes(page).click();
  // Le cadrage quitte la trace pour les pistes : le repère du lieu sort de la carte.
  await expect(placeMarker(page)).not.toBeInViewport();
  await showArea(page).click();
  await expect(areaMarker(page)).toBeInViewport();
  // Zoom 13 : un domaine entier, pas la vue rapprochée d'un parking.
  await expect(drawn(page).locator(".maplibregl-ctrl-scale")).toHaveText("500 m");
  // La carte rouverte reste sur le dernier geste.
  await page.getByRole("button", { name: "Masquer la carte", exact: true }).click();
  await page.getByRole("button", { name: "Afficher la carte", exact: true }).click();
  await expect(drawn(page).locator(".maplibregl-ctrl-scale")).toHaveText("500 m");
  await expect(areaMarker(page)).toBeInViewport();

  await open(page, "ski");
  await open(page, "ski");
  await expect(areas(page)).toHaveCount(2);

  await ski(page).getByRole("button", { name: "Retirer les pistes de la carte" }).click();
  await expect(areas(page)).toHaveCount(0);
  await expect(areaMarker(page)).toHaveCount(0);
  await expect(drawn(page)).toHaveAttribute("data-pistes", "0");
  await expect(searchSki(page)).toBeFocused();
});

test("domaines sans trace : la recherche part du lieu et le dit ; massif avec son lien", async ({ page }) => {
  const urls = asked(page);
  await seed(page, massif);
  await open(page, "ski");
  await expect(ski(page)).toContainText("massif entier");
  await expect(ski(page)).not.toContainText("Sans trace lue");
  await expect(ski(page).getByRole("link", { name: "Choisir un lieu plus précis" })).toHaveAttribute("href", "/fr/preparer?sortie=posee#changer");
  await searchSki(page).click();
  await expect(areas(page).first()).toContainText("du lieu, à vol d’oiseau");
  expect(sentPoint(urls[0])).toEqual([45.38, 6.83]);
});

test("domaines sans trace : un lieu précis le dit, avec ses limites et le lien", async ({ page }) => {
  await seed(page);
  await open(page, "ski");
  await expect(ski(page)).toContainText("Sans trace lue");
  await searchSki(page).click();
  const limits = ski(page).getByRole("list", { name: "Ce que ces données ne disent pas" });
  await expect(limits).toContainText("dameuses");
  await expect(limits.getByRole("link", { name: /^Dameuses et câbles/ })).toHaveAttribute("href", /^https:\/\/www\.bfu\.ch\//);
});

test("domaines, trace illisible : depuis le lieu, et le bloc le dit", async ({ page }) => {
  await seed(page, fictivePlace, "pas une trace");
  await open(page, "ski");
  await expect(ski(page)).toContainText("La trace jointe n’a pas pu être lue");
  await expect(ski(page)).not.toContainText("Sans trace lue");
  await expect(searchSki(page)).toHaveText("Chercher autour du lieu");
});

test("412 px, carte masquée : les boutons l'ouvrent et l'amènent à l'écran", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 839 });
  await seed(page, fictivePlace, gpx);
  await open(page, "ski");
  await page.getByRole("button", { name: "Masquer la carte", exact: true }).click();
  await searchSki(page).click();
  await expect(drawn(page)).toBeHidden();
  await showPistes(page).click();
  await expect(drawn(page)).toBeInViewport();
  await expect(drawn(page)).toHaveAttribute("data-pistes", "1");
  await expect(placeMarker(page)).not.toBeInViewport();
  await showArea(page).click();
  await expect(areaMarker(page)).toBeInViewport();
});

test("domaines : retirer la trace efface réponse, pistes et repère, même quand le lieu est à son départ", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await seed(page, { ...fictivePlace, lat: 45.0458, lng: 6.405 }, gpx);
  await open(page, "ski");
  await searchSki(page).click();
  await showArea(page).click();
  await expect(areaMarker(page)).toBeVisible();

  const steps = page.getByRole("navigation", { name: "Étapes de la préparation" });
  await steps.getByRole("link", { name: /^Lieu et date/ }).click();
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Retirer la trace" }).click();
  await expect(page.getByRole("button", { name: "Retirer la trace" })).toHaveCount(0);
  await steps.getByRole("link", { name: /^Organisation/ }).click();
  await expect(searchSki(page)).toHaveText("Chercher autour du lieu");
  await expect(areas(page)).toHaveCount(0);
  await expect(areaMarker(page)).toHaveCount(0);
  await expect(drawn(page)).toHaveAttribute("data-pistes", "0");
});

test("domaines : après un tour par une autre étape, la réponse et les pistes restent, et la carte rouverte montre les pistes", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await seed(page, fictivePlace, gpx);
  await open(page, "ski");
  await searchSki(page).click();
  await showArea(page).click();
  await expect(areaMarker(page)).toBeInViewport();
  await showPistes(page).click();
  const scale = drawn(page).locator(".maplibregl-ctrl-scale");
  await expect(scale).toHaveText("1 km");

  const steps = page.getByRole("navigation", { name: "Étapes de la préparation" });
  await steps.getByRole("link", { name: /^Lieu et date/ }).click();
  await expect(page.getByRole("button", { name: "Changer de lieu", exact: false })).toBeVisible();
  await steps.getByRole("link", { name: /^Organisation/ }).click();
  await expect(areas(page)).toHaveCount(2);
  await expect(drawn(page)).toHaveAttribute("data-pistes", "1");
  await page.getByRole("button", { name: "Masquer la carte", exact: true }).click();
  await page.getByRole("button", { name: "Afficher la carte", exact: true }).click();
  await expect(scale).toBeVisible();
  // Laisse finir le vol vers le repère, s'il avait lieu.
  await page.waitForTimeout(3000);
  await expect(scale).toHaveText("1 km");
});

test("domaines : étape quittée pendant que la carte va vers les pistes, elle y est au retour", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await seed(page, fictivePlace, gpx);
  await open(page, "ski");
  await searchSki(page).click();
  await showArea(page).click();
  const scale = drawn(page).locator(".maplibregl-ctrl-scale");
  await expect(scale).toHaveText("500 m");
  await expect(areaMarker(page)).toBeInViewport();
  await showPistes(page).click();
  const steps = page.getByRole("navigation", { name: "Étapes de la préparation" });
  await steps.getByRole("link", { name: /^Lieu et date/ }).click();
  await expect(page.getByRole("button", { name: "Changer de lieu", exact: false })).toBeVisible();
  await steps.getByRole("link", { name: /^Organisation/ }).click();
  await expect(drawn(page)).toHaveAttribute("data-pistes", "1");
  // Laisse finir le déplacement repris.
  await page.waitForTimeout(3000);
  await expect(scale).toHaveText("1 km");
});

test("domaines : changer de lieu efface la réponse, et une réponse tardive ne s'affiche pas", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await seed(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  let hold = false;
  await page.route("**/api/osm?kind=ski*", async (route) => {
    if (hold) await held;
    await route.fallback();
  });
  const reopen = async (name: string) => {
    await change(page, name);
    if (!(await ski(page).evaluate((element: HTMLDetailsElement) => element.open))) await open(page, "ski");
  };
  await open(page, "ski");
  await searchSki(page).click();
  await expect(areas(page)).toHaveCount(2);
  await reopen("Mercantour");
  await expect(searchSki(page)).toBeVisible();
  await expect(areas(page)).toHaveCount(0);
  await expect(drawn(page)).toHaveAttribute("data-pistes", "0");

  hold = true;
  await searchSki(page).click();
  await expect(ski(page).getByRole("status")).toHaveText("Demande à Overpass…");
  await reopen("Écrins");
  const late = page.waitForResponse((response) => response.url().includes("/api/osm?kind=ski"));
  release();
  await (await late).finished();
  await expect(searchSki(page)).toBeVisible();
  await expect(areas(page)).toHaveCount(0);
  await expect(drawn(page)).toHaveAttribute("data-pistes", "0");
});

test("domaines : service occupé, réponse vide et réponse coupée se disent", async ({ page, network }) => {
  await seed(page);
  await open(page, "ski");
  network.down.add("osm-busy");
  await searchSki(page).click();
  await expect(ski(page).getByRole("alert")).toContainText("Overpass est occupé");
  network.down.delete("osm-busy");
  let elements: unknown[] = [];
  await page.route("**/api/osm?kind=ski*", (route) => route.fulfill({ json: { status: "ok", data: { elements } } }));
  await searchSki(page).click();
  await expect(ski(page)).toContainText("Aucun domaine skiable dessiné dans OpenStreetMap dans ce carré.");
  await expect(showPistes(page)).toHaveCount(0);
  elements = Array.from({ length: 800 }, (_, i) => ({ type: "way", id: i + 1, tags: { "piste:type": "downhill" }, geometry: [{ lat: 45.4, lon: 6.8 }, { lat: 45.41, lon: 6.81 }] }));
  await searchSki(page).click();
  await expect(ski(page).getByRole("status")).toContainText("Au moins 800 tronçons");
  // Des pistes sans contour de domaine : le bouton reste.
  await expect(ski(page).getByRole("status")).toContainText("Aucun contour de domaine skiable");
  await expect(showPistes(page)).toBeVisible();
  elements = Array.from({ length: 40 }, (_, i) => ({ type: "way", id: i + 1, tags: { landuse: "winter_sports" }, center: { lat: 45.4, lon: 6.8 } }));
  await searchSki(page).click();
  await expect(ski(page).getByRole("status")).toContainText("Au moins 40 domaines");
  elements = [{ type: "way", id: 1, tags: { "piste:type": "downhill" }, geometry: [{ lat: 45.4, lon: 6.8 }, { lat: 45.41, lon: 6.81 }] }];
  await searchSki(page).click();
  await expect(ski(page).getByRole("status")).toContainText("1 tronçon de piste");
  await expect(ski(page).getByRole("status")).toContainText("Aucun contour");
});

test("domaines à 412 px : au clavier, sans défaut d'accessibilité ni défilement horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 839 });
  await seed(page, fictivePlace, gpx);
  const head = ski(page).locator(":scope > summary");
  await head.focus();
  await page.keyboard.press("Enter");
  await searchSki(page).focus();
  await page.keyboard.press("Enter");
  await expect(areas(page)).toHaveCount(2);
  await expect(searchSki(page)).toBeFocused();
  await showPistes(page).focus();
  await page.keyboard.press("Enter");
  await expect(drawn(page)).toBeInViewport();
  const { violations } = await new AxeBuilder({ page }).include(".prep-nearby").analyze();
  expect(violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
