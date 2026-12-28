import { expect, fixture, importTrack, openMap, openSearch, readCenter, test } from "./support";

type Page = import("@playwright/test").Page;
const START_FOLD = "Parkings et transports";
const section = (page: Page, name: string) => page.getByRole("region", { name });
const asked = (page: Page) => {
  const urls: string[] = [];
  page.on("request", (request) => { if (request.url().includes("/api/osm?kind=parkings")) urls.push(decodeURIComponent(request.url())); });
  return urls;
};

test("avec une trace : rien ne part sans geste, puis liste triée depuis le départ avec ses limites", async ({ page }) => {
  const urls = asked(page);
  await openMap(page);
  await page.getByRole("button", { name: "Essayer avec une trace fictive" }).click();
  const fold = page.getByRole("button", { name: START_FOLD });
  await fold.click();
  const parkings = section(page, START_FOLD);
  await expect(parkings).toContainText("Seul le point de départ");
  expect(urls).toEqual([]);

  await parkings.getByRole("button", { name: "Chercher les parkings" }).click();
  const items = parkings.getByRole("list", { name: "Parkings trouvés" }).getByRole("listitem");
  await expect(items).toHaveCount(2);
  await expect(items.first()).toContainText("Parking fictif du Pré");
  await expect(items.first()).toContainText("du départ à vol d’oiseau");
  await expect(items.first()).toContainText("Places : 40");
  await expect(items.first()).toContainText("Hauteur maximale : 2.1 m");
  await expect(items.first()).toContainText("Objet modifié le 3 juin 2025");
  await expect(items.nth(1)).toContainText("Parking sans nom");
  await expect(items.nth(1)).toContainText("réservé aux clients");
  await expect(items.first().getByRole("link", { name: /OpenStreetMap/ })).toHaveAttribute("href", "https://www.openstreetmap.org/way/910000002");
  await expect(items.first()).toContainText("Horaires déclarés dans OpenStreetMap : Mo-Su 06:00-22:00");
  await expect(items.first()).toContainText("Accès sous condition : no @ (Dec 01-Mar 31)");
  await expect(items.first()).toContainText(/(Moins de 5 min|Au moins ~\d+ min) à pied, à vol d’oiseau : le chemin réel est plus long/);
  const roads = parkings.getByRole("region", { name: "Restrictions saisonnières déclarées sur les routes proches" });
  await expect(roads.getByRole("listitem")).toHaveCount(1);
  await expect(roads).toContainText("Route fictive du Col");
  await expect(roads).toContainText("no @ (Nov 15-May 15)");
  // Les noms de balises d'OpenStreetMap sont dits en français ; les valeurs restent telles quelles.
  await expect(parkings).not.toContainText(":conditional");
  await expect(roads).toContainText("n’est pas pour autant ouverte");
  for (const words of [/places libres/i, /fermées?|fermetures/i, /neige/i, /temps de route/i, "ODbL"]) await expect(parkings).toContainText(words);
  expect(urls).toHaveLength(1);
  expect(new URL(urls[0]).searchParams.get("lat")).toBe("45.0458");
  expect(new URL(urls[0]).searchParams.get("lng")).toBe("6.405");
  expect((await parkings.innerText()).toLowerCase()).not.toContain("sûr ");
  // La réponse dit quand elle a été demandée, comme les autres blocs de données.
  await expect(parkings).toContainText(/Demandé le \d{2}\/\d{2} à \d{2} h \d{2}/);

  await items.first().getByRole("button", { name: /Voir Parking fictif du Pré sur la carte/ }).click();
  await expect(page.getByTestId("map-center")).toContainText("45.046");
  await expect(page.locator(".place-marker")).toContainText("Parking fictif du Pré");
});

test("sans trace : autour du centre de la carte ; Overpass occupé se dit", async ({ page, network }) => {
  await openMap(page);
  await openSearch(page, "Parkings");
  const parkings = section(page, "Parkings");
  await parkings.getByRole("button", { name: "Chercher les parkings" }).click();
  await expect(parkings.getByRole("list", { name: "Parkings trouvés" })).toContainText("du centre cherché à vol d’oiseau");

  network.down.add("osm-busy");
  await parkings.getByRole("button", { name: "Chercher les parkings" }).click();
  await expect(parkings.getByRole("alert")).toContainText("Overpass est occupé");
});

test("repère du parking : à côté de celui d'un lieu, retirable, effacé avec la trace", async ({ page }) => {
  await openMap(page);
  await openSearch(page);
  const field = page.getByRole("searchbox", { name: /Nom d’un sommet/ });
  await field.fill("col fictif");
  await field.press("Enter");
  await page.getByRole("button", { name: /Col Fictif/ }).click();
  const place = page.getByRole("img", { name: "Repère : Col Fictif" });
  await expect(place).toBeAttached();

  await page.getByRole("tab", { name: "Sortie" }).click();
  await page.getByRole("button", { name: "Essayer avec une trace fictive" }).click();
  await page.getByRole("button", { name: START_FOLD }).click();
  const parkings = section(page, START_FOLD);
  await parkings.getByRole("button", { name: "Chercher les parkings" }).click();
  const show = parkings.getByRole("button", { name: /Voir Parking fictif du Pré/ });
  const marker = page.getByRole("img", { name: "Repère : Parking fictif du Pré" });
  await show.click();
  await expect(marker).toBeAttached();
  await expect(place).toBeAttached();
  await parkings.getByRole("button", { name: "Retirer le repère du parking" }).click();
  await expect(marker).toHaveCount(0);
  await expect(place).toBeAttached();

  await show.click();
  await expect(marker).toBeAttached();
  await page.getByRole("button", { name: "Changer", exact: true }).click();
  await page.getByRole("button", { name: "Retirer la trace" }).click();
  await expect(marker).toHaveCount(0);
});

test("au centre de la carte, une réponse est signalée périmée quand le centre s'éloigne", async ({ page }) => {
  await openMap(page);
  await openSearch(page, "Parkings");
  const parkings = section(page, "Parkings");
  await parkings.getByRole("button", { name: "Chercher les parkings" }).click();
  await expect(parkings.getByRole("list", { name: "Parkings trouvés" })).toBeVisible();
  await expect(parkings).not.toContainText("La carte a bougé");
  const before = await readCenter(page);
  await parkings.getByRole("button", { name: /Voir Parking fictif du Pré/ }).click();
  await expect.poll(async () => Math.abs((await readCenter(page)).lat - before.lat)).toBeGreaterThan(0.01);
  await expect(parkings).toContainText("La carte a bougé");
});

const askedStops = (page: Page) => {
  const urls: string[] = [];
  page.on("request", (request) => { if (request.url().includes("/api/osm?kind=stops")) urls.push(decodeURIComponent(request.url())); });
  return urls;
};

test("arrêts près du départ : rien ne part avant le bouton, puis liste par distance avec ses limites", async ({ page }) => {
  const urls = askedStops(page);
  await openMap(page);
  await page.getByRole("button", { name: "Essayer avec une trace fictive" }).click();
  await page.getByRole("button", { name: START_FOLD }).click();
  const stops = section(page, "Transports en commun");
  await expect(stops).toBeVisible();
  await stops.getByRole("button", { name: "Chercher les arrêts" }).scrollIntoViewIfNeeded();
  expect(urls).toEqual([]);

  await stops.getByRole("button", { name: "Chercher les arrêts" }).click();
  const items = stops.getByRole("list", { name: "Arrêts trouvés" }).getByRole("listitem");
  await expect(items).toHaveCount(4);
  await expect(items.first()).toContainText("Arrêt fictif du Hameau");
  await expect(items.first()).toContainText("Arrêt de bus");
  await expect(items.first()).toContainText("du départ à vol d’oiseau");
  await expect(items.first()).toContainText("Lignes déclarées : N2, S7");
  await expect(stops).not.toContainText("Jul-Aug");
  await expect(items.first()).toContainText("Réseau : Réseau fictif");
  await expect(items.first()).toContainText("Exploitant : Autocars fictifs");
  await expect(items.first()).toContainText("Objet modifié le 7 avril 2025");
  await expect(items.nth(1)).toContainText("Arrêt sans nom");
  await expect(items.nth(1)).toContainText("Aucune ligne rattachée à cet arrêt dans OpenStreetMap");
  await expect(items.nth(2)).toContainText("Halte ferroviaire");
  await expect(items.nth(2)).toContainText("TER fictif");
  await expect(items.nth(3)).toContainText("Quai fictif");
  await expect(items.nth(3)).toContainText("Lignes déclarées : Q4");
  const site = items.first().getByRole("link", { name: /Site déclaré/ });
  await expect(site).toHaveAttribute("href", "https://autocars.example/");
  const osm = items.first().getByRole("link", { name: "Voir ou corriger dans OpenStreetMap" });
  await expect(osm).toHaveAttribute("href", "https://www.openstreetmap.org/node/920000001");
  for (const link of [site, osm]) {
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
  for (const words of [/pas d’horaires/, /navette saisonnière/, /ne suit pas le chemin/, /lignes de train ne sont souvent pas rattachées à la gare/]) await expect(stops).toContainText(words);
  await expect(stops).toContainText(/Demandé le \d{2}\/\d{2} à \d{2} h \d{2}/);
  // Cibles tactiles des liens d'un arrêt, à la largeur d'un téléphone.
  await page.setViewportSize({ width: 412, height: 915 });
  for (const link of [site, osm]) {
    await link.scrollIntoViewIfNeeded();
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  expect((await stops.innerText()).toLowerCase()).not.toMatch(/sûr |tu peux y aller/);
  expect(urls).toHaveLength(1);
  expect(new URL(urls[0]).searchParams.get("lat")).toBe("45.0458");
  // Un nom très long ne fait pas défiler le panneau de côté.
  expect(await stops.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0);
});

test("arrêts : source en panne puis nouvel essai, le reste du bloc tient ; liste vide", async ({ page, network }) => {
  await openMap(page);
  await openSearch(page, "Parkings");
  const parkings = section(page, "Parkings");
  await parkings.getByRole("button", { name: "Chercher les parkings" }).click();
  await expect(parkings.getByRole("list", { name: "Parkings trouvés" })).toBeVisible();

  network.down.add("osm-busy");
  const stops = section(page, "Transports en commun");
  await stops.getByRole("button", { name: "Chercher les arrêts" }).click();
  await expect(stops.getByRole("alert")).toContainText("Overpass est occupé");
  await expect(parkings.getByRole("list", { name: "Parkings trouvés" })).toBeVisible();

  network.down.delete("osm-busy");
  network.down.add("stops-empty");
  await stops.getByRole("button", { name: "Réessayer" }).click();
  await expect(stops).toContainText("Aucun arrêt de bus ou de tram, gare, halte, gare routière, gare de remontée ni embarcadère déclaré dans OpenStreetMap à moins de 1,5 km du centre cherché.");
  expect(await stops.innerText()).not.toMatch(/aucun transport/i);
});

test("arrêts : vingt au plus sont listés, avec le total ; la carte déplacée le dit", async ({ page, network }) => {
  network.down.add("stops-many");
  await openMap(page);
  await openSearch(page, "Parkings");
  const stops = section(page, "Transports en commun");
  await stops.getByRole("button", { name: "Chercher les arrêts" }).click();
  await expect(stops.getByRole("list", { name: "Arrêts trouvés" }).getByRole("listitem")).toHaveCount(20);
  await expect(stops).toContainText("20 arrêts listés sur 25 : toutes les gares, haltes et gares routières, puis les arrêts les plus proches.");
  await expect(stops).not.toContainText("La carte a bougé");

  const parkings = section(page, "Parkings");
  await parkings.getByRole("button", { name: "Chercher les parkings" }).click();
  await parkings.getByRole("button", { name: /Voir Parking fictif du Pré/ }).click();
  await expect(stops).toContainText("La carte a bougé");
});

test("arrêts : une autre trace efface la réponse de la précédente", async ({ page }) => {
  await openMap(page);
  await page.getByRole("button", { name: "Essayer avec une trace fictive" }).click();
  await page.getByRole("button", { name: START_FOLD }).click();
  const stops = section(page, "Transports en commun");
  await stops.getByRole("button", { name: "Chercher les arrêts" }).click();
  await expect(stops.getByRole("list", { name: "Arrêts trouvés" })).toBeVisible();

  await page.getByRole("button", { name: "Changer", exact: true }).click();
  await page.locator('input[type="file"]').first().setInputFiles(fixture("montee-fictive.gpx"));
  await expect(stops.getByRole("list", { name: "Arrêts trouvés" })).toHaveCount(0);
  await expect(stops.getByRole("button", { name: "Chercher les arrêts" })).toBeVisible();
});

test("sur téléphone, chaque parking se lit d'un bloc : actions sur une ligne, séparées du parking suivant", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openMap(page);
  await page.getByRole("button", { name: "Essayer avec une trace fictive" }).click();
  await page.getByRole("button", { name: START_FOLD }).click();
  const parkings = section(page, START_FOLD);
  await parkings.getByRole("button", { name: "Chercher les parkings" }).click();
  const items = parkings.getByRole("list", { name: "Parkings trouvés" }).getByRole("listitem");
  await expect(items).toHaveCount(2);
  const first = items.first();
  const show = (await first.getByRole("button", { name: /Voir .* sur la carte/ }).boundingBox())!;
  const link = (await first.getByRole("link", { name: /OpenStreetMap/ }).boundingBox())!;
  // Le lien tient sur une ligne et commence au même bord que le texte du parking.
  expect(link.height).toBeLessThan(30);
  expect(Math.abs(show.x - (await first.boundingBox())!.x)).toBeLessThan(2);
  await expect(first).toHaveCSS("border-bottom-style", "solid");
});

/** Un arrêt suisse (Arolla) et un arrêt français, pour le même point cherché. */
async function swissStops(page: Page) {
  await page.route("**/api/osm?kind=stops*", (route) => route.fulfill({ json: { status: "ok", data: { elements: [
    { type: "node", id: 930000001, lat: 46.0246, lon: 7.4811, tags: { highway: "bus_stop", name: "Arolla, poste" } },
    { type: "node", id: 930000002, lat: 45.9237, lon: 6.8694, tags: { highway: "bus_stop", name: "Arrêt français" } },
    { type: "relation", id: 930000003, tags: { type: "route", route: "bus", ref: "382", url: "https://autocars.example/lignes/382" } },
    { type: "node", id: 930000001 },
  ] } } }));
}

test("arrêt suisse : fiche de la ligne, puis passages du jour à la demande, avec leurs limites", async ({ page }) => {
  await swissStops(page);
  const sent: URL[] = [];
  let down = true;
  await page.route("https://transport.opendata.ch/**", async (route) => {
    const url = new URL(route.request().url());
    sent.push(url);
    if (down) return route.fulfill({ status: 503, json: {} });
    if (url.pathname.endsWith("/locations")) {
      return route.fulfill({ json: { stations: [{ id: "1", name: "Arolla, poste (horaire)", icon: "bus", coordinate: { x: 46.0246, y: 7.4811 } }] } });
    }
    const day = url.searchParams.get("datetime")!.slice(0, 10);
    const name = "Arolla, poste (horaire)";
    const row = (time: string, to: string, extra: object = {}) => ({ stop: { departure: `${day}T${time}:00+0100`, delay: null }, category: "B", number: "382", to, cancelled: false, ...extra });
    const stationboard = url.searchParams.get("type") === "arrival" ? [row("09:00", name)] : [row("09:11", "Les Haudères, centre"), row("16:15", "Les Haudères, centre", { cancelled: true }), row("18:11", "Sion, poste/gare")];
    await route.fulfill({ json: { station: { name }, stationboard } });
  });
  await openMap(page);
  await openSearch(page, "Parkings");
  const stops = section(page, "Transports en commun");
  await stops.getByRole("button", { name: "Chercher les arrêts" }).click();
  const list = stops.getByRole("list", { name: "Arrêts trouvés" });
  await expect(list).toContainText("Fiche de la ligne 382, déclarée dans OpenStreetMap : vérifie ses dates.");
  await expect(list.getByRole("link", { name: "Fiche de la ligne 382" })).toHaveAttribute("href", "https://autocars.example/lignes/382");
  await expect(stops).toContainText("Les départs ne sont affichés que pour la Suisse.");
  // Un seul bouton : l'arrêt français n'en a pas.
  await expect(stops.getByRole("button", { name: /Départs du jour/ })).toHaveCount(1);
  await stops.getByRole("button", { name: "Départs du jour : Arolla, poste" }).click();
  await expect(stops).toContainText("La position de cet arrêt part vers transport.opendata.ch, qui garde les demandes 30 jours.");
  expect(sent).toEqual([]);

  await stops.getByRole("button", { name: "Demander les départs" }).click();
  await expect(stops.getByRole("alert")).toContainText("n’a pas répondu");
  await expect(stops.getByRole("link", { name: "Voir sur search.ch" })).toHaveAttribute("href", "https://search.ch/fahrplan/Arolla%2C%20poste");
  down = false;
  await stops.getByRole("button", { name: "Réessayer" }).click();
  const passages = stops.getByRole("list", { name: "Passages" }).getByRole("listitem");
  await expect(passages).toHaveCount(4);
  await expect(passages.nth(0)).toContainText("09:00 · Bus 382 · arrivée");
  await expect(passages.nth(1)).toContainText("09:11 · Bus 382 · vers Les Haudères, centre");
  await expect(passages.nth(2)).toContainText("supprimé");
  await expect(passages.nth(3)).toContainText("vers Sion, poste/gare");
  await expect(stops).toContainText("Arrêt retenu dans l’horaire suisse : Arolla, poste (horaire)");
  for (const words of [/pas une garantie de passage/, /se réservent, parfois la veille/, /opentransportdata\.swiss, via transport\.opendata\.ch\. Demandé le/]) await expect(stops).toContainText(words);
  expect(sent.every((url) => url.origin === "https://transport.opendata.ch")).toBe(true);

  await stops.getByLabel("Jour", { exact: true }).fill("2035-07-01");
  await stops.getByRole("button", { name: "Demander les départs" }).click();
  await expect(stops).toContainText("Date à plus de 80 jours : AlpiSafe ne demande pas ces horaires.");
  await page.setViewportSize({ width: 412, height: 915 });
  expect(await stops.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0);
  for (const control of [stops.getByRole("button", { name: /Départs du jour/ }), stops.getByRole("button", { name: "Demander les départs" }), stops.getByLabel("Jour", { exact: true })]) {
    await control.scrollIntoViewIfNeeded();
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test("arrêt suisse dans la synthèse de sortie : mêmes départs, au jour proposé", async ({ page }) => {
  await swissStops(page);
  const days: string[] = [];
  await page.route("https://transport.opendata.ch/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/locations")) return route.fulfill({ json: { stations: [{ id: "1", name: "Arolla, poste", icon: "bus", coordinate: { x: 46.0246, y: 7.4811 } }] } });
    days.push(url.searchParams.get("datetime")!);
    await route.fulfill({ json: { station: { name: "Arolla, poste" }, stationboard: [] } });
  });
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  const synthesis = page.getByTestId("synthesis");
  await synthesis.getByRole("button", { name: /^Synthèse de la sortie/ }).click();
  const rubric = page.getByTestId("synthesis-parkings");
  await rubric.getByRole("button", { name: /^Parkings et transports/ }).click();
  await rubric.getByRole("button", { name: "Chercher les arrêts" }).click();
  await rubric.getByRole("button", { name: "Départs du jour : Arolla, poste" }).click();
  await rubric.getByRole("button", { name: "Demander les départs" }).click();
  await expect(rubric).toContainText("Aucun départ renvoyé pour ce jour. Cela ne dit pas s’il en passe : vérifie auprès de l’exploitant.");
  expect(days[0]).toMatch(/^\d{4}-\d{2}-\d{2} 04:00$/);
});

type Board = (url: URL) => object | null;
const horaire = "Arolla, poste";
const row = (at: string, to: string, extra: object = {}) => ({ stop: { departure: `${at}:00+0100`, delay: null }, category: "B", number: "382", to, ...extra });
const nextDayOf = (day: string) => new Date(Date.parse(day) + 86_400_000).toISOString().slice(0, 10);

/** `board` rend `null` pour un service en panne ; `hold` retient la première demande de tableau jusqu'à `release`. */
async function swissService(page: Page, board: Board, { matched = true, hold = false } = {}) {
  const sent: URL[] = [];
  let release = () => {};
  let waiting = hold ? new Promise<void>((done) => (release = done)) : null;
  await page.route("https://transport.opendata.ch/**", async (route) => {
    const url = new URL(route.request().url());
    sent.push(url);
    if (url.pathname.endsWith("/locations")) {
      return route.fulfill({ json: { stations: matched ? [{ id: "1", name: horaire, icon: "bus", coordinate: { x: 46.0246, y: 7.4811 } }] : [] } });
    }
    if (waiting) {
      const gate = waiting;
      waiting = null;
      await gate;
    }
    const answer = board(url);
    return answer ? route.fulfill({ json: answer }) : route.fulfill({ status: 503, json: {} });
  });
  return { sent, release: () => release() };
}
async function openDepartures(page: Page) {
  await openMap(page);
  await openSearch(page, "Parkings");
  const stops = section(page, "Transports en commun");
  await stops.getByRole("button", { name: "Chercher les arrêts" }).click();
  await stops.getByRole("button", { name: "Départs du jour : Arolla, poste" }).click();
  return stops;
}
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

for (const [label, late] of [["liste vide", { station: { name: horaire }, stationboard: [] }], ["échec", null]] as const) {
  test(`départs : réponse en retard (${label}), rien sous un autre jour`, async ({ page }) => {
    await swissStops(page);
    const service = await swissService(page, (url) => {
      const day = url.searchParams.get("datetime")!.slice(0, 10);
      if (day === inDays(10)) return late;
      return { station: { name: horaire }, stationboard: url.searchParams.get("type") ? [] : [row(`${day}T09:11`, "Les Haudères")] };
    }, { hold: true });
    const stops = await openDepartures(page);
    const field = stops.getByLabel("Jour", { exact: true });
    const ask = stops.getByRole("button", { name: /Demander les départs|Réessayer/ });
    await field.fill(inDays(10));
    await ask.click();
    await expect.poll(() => service.sent.length).toBe(2);
    await field.fill(inDays(20));
    await ask.click();
    await expect(stops.getByRole("list", { name: "Passages" })).toBeVisible();
    service.release();
    await page.waitForTimeout(1500);
    await expect(stops.getByRole("list", { name: "Passages" })).toContainText("09:11");
    await expect(stops).not.toContainText("Aucun départ renvoyé");
    await expect(stops.getByRole("alert")).toHaveCount(0);

    await field.fill(inDays(30));
    await expect(stops.getByRole("list", { name: "Passages" })).toHaveCount(0);
  });
}

test("départs : une date vide ou passée est refusée avec un message ; le bouton garde le focus", async ({ page }) => {
  await swissStops(page);
  const service = await swissService(page, () => ({ station: { name: horaire }, stationboard: [] }), { hold: true });
  const stops = await openDepartures(page);
  const field = stops.getByLabel("Jour", { exact: true });
  const ask = stops.getByRole("button", { name: "Demander les départs" });
  await expect(stops).toContainText("Journée comptée de 04:00 à 04:00 le lendemain, heure suisse.");
  for (const value of [inDays(-3), ""]) {
    await field.fill(value);
    await expect(stops).toContainText("Choisis une date à partir du");
    await ask.click({ force: true });
    await expect(field).toHaveValue(value);
  }
  expect(service.sent).toEqual([]);
  await field.fill(inDays(5));
  await ask.focus();
  await page.keyboard.press("Enter");
  await expect(stops).toContainText("Demande à transport.opendata.ch");
  await expect(ask).toBeFocused();
  service.release();
  // La réponse vide nomme son jour.
  await expect(stops).toContainText("Aucun départ renvoyé pour ce jour");
  await expect(stops).toContainText(/Passages du \S+ \d{1,2} \S+ \d{4}/);
  await expect(ask).toBeFocused();
  // Aligné à gauche, comme le reste de l'arrêt.
  const toggle = (await stops.getByRole("button", { name: /Départs du jour/ }).boundingBox())!;
  const item = (await stops.getByRole("list", { name: "Arrêts trouvés" }).locator(":scope > li").first().boundingBox())!;
  expect(Math.abs(toggle.x - item.x)).toBeLessThan(2);
});

test("départs : le jour proposé suit la date de la sortie tant que la personne ne l'a pas changé", async ({ page }) => {
  await swissStops(page);
  const service = await swissService(page, () => ({ station: { name: horaire }, stationboard: [] }));
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  const synthesis = page.getByTestId("synthesis");
  await synthesis.getByRole("button", { name: /^Synthèse de la sortie/ }).click();
  const rubric = page.getByTestId("synthesis-parkings");
  await rubric.getByRole("button", { name: /^Parkings et transports/ }).click();
  await rubric.getByRole("button", { name: "Chercher les arrêts" }).click();
  await rubric.getByRole("button", { name: "Départs du jour : Arolla, poste" }).click();
  const field = rubric.getByLabel("Jour", { exact: true });
  const date = page.getByLabel("Date de départ");
  await date.fill(inDays(10));
  await expect(field).toHaveValue(inDays(10));
  await rubric.getByRole("button", { name: "Demander les départs" }).click();
  await expect(rubric).toContainText("Aucun départ renvoyé");
  expect(service.sent.at(-1)!.searchParams.get("datetime")).toBe(`${inDays(10)} 04:00`);
  await date.fill(inDays(12));
  await expect(field).toHaveValue(inDays(12));
  await expect(rubric).not.toContainText("Aucun départ renvoyé");
  await field.fill(inDays(3));
  await date.fill(inDays(15));
  await expect(field).toHaveValue(inDays(3));
});

test("départs : liste coupée, nuit suivante et passage supprimé se lisent", async ({ page }) => {
  await swissStops(page);
  await swissService(page, (url) => {
    const from = url.searchParams.get("datetime")!.replace(" ", "T");
    const day = from.slice(0, 10);
    if (url.searchParams.get("type")) return { station: { name: horaire }, stationboard: [] };
    // Un départ par minute à partir de 06:00, et un car de nuit.
    const all = Array.from({ length: 400 }, (_, i) => row(`${day}T${String(6 + Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}`, `Terminus ${i}`, i === 0 ? { cancelled: true } : {}));
    const night = row(`${nextDayOf(day)}T00:11`, "Sion");
    return { station: { name: horaire }, stationboard: day === inDays(5) ? all.filter((r) => r.stop.departure >= from).slice(0, 101) : [all[0], night] };
  });
  const stops = await openDepartures(page);
  const field = stops.getByLabel("Jour", { exact: true });
  await field.fill(inDays(5));
  await stops.getByRole("button", { name: "Demander les départs" }).click();
  await expect(stops).toContainText("Liste coupée : à « Arolla, poste », des passages après 11:00 manquent.");
  await field.fill(inDays(6));
  await stops.getByRole("button", { name: "Demander les départs" }).click();
  const passages = stops.getByRole("list", { name: "Passages" }).getByRole("listitem");
  await expect(passages.first()).toContainText("supprimé");
  await expect(passages.last()).toContainText("00:11 (nuit suivante)");
});

test("départs : aucun arrêt correspondant se dit, avec le jour ; en panne, le lien porte le nom", async ({ page }) => {
  await swissStops(page);
  await swissService(page, () => null, { matched: false });
  const stops = await openDepartures(page);
  await stops.getByRole("button", { name: "Demander les départs" }).click();
  await expect(stops).toContainText("Aucun arrêt correspondant à moins de 50 m dans l’horaire suisse.");
  await expect(stops).toContainText(/Passages du /);
});

test.describe("appareil réglé sur un autre fuseau", () => {
  test.use({ timezoneId: "America/Montreal" });

  test("à 00 h 30 en Suisse, le jour proposé est la veille et l'heure de la demande est suisse", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2027-01-16T23:30:00Z"));
    await swissStops(page);
    await swissService(page, () => ({ station: { name: horaire }, stationboard: [] }));
    const stops = await openDepartures(page);
    await expect(stops.getByLabel("Jour", { exact: true })).toHaveValue("2027-01-16");
    await stops.getByRole("button", { name: "Demander les départs" }).click();
    await expect(stops).toContainText("Demandé le 17/01 à 00 h 30.");
  });
});

test.describe("code des départs en panne", () => {
// Le service worker servirait le code depuis son cache, sans passer par la route coupée.
test.use({ serviceWorkers: "block" });
test("départs : pendant le chargement de leur code, la rubrique reste, et elle tient s'il échoue", async ({ page }) => {
  await swissStops(page);
  await openMap(page);
  await openSearch(page, "Parkings");
  const stops = section(page, "Transports en commun");
  await stops.getByRole("button", { name: "Chercher les arrêts" }).click();
  const list = stops.getByRole("list", { name: "Arrêts trouvés" });
  await expect(list).toBeVisible();
  let release = () => {};
  const gate = new Promise<void>((done) => (release = done));
  await page.route("**/_next/static/**/*.js", async (route) => {
    await gate;
    await route.abort();
  });
  await stops.getByRole("button", { name: "Départs du jour : Arolla, poste" }).click();
  await expect(stops.getByRole("status").filter({ hasText: "Chargement" })).toBeVisible();
  await expect(list).toBeVisible();
  release();
  await expect(stops.getByRole("alert")).toContainText("Ce bloc n’a pas pu être chargé");
  await expect(list).toBeVisible();
});
});
