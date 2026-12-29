/** Données fictives — ne pas utiliser pour une sortie. */
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openLayers, openMap, openSearch, test, type Network } from "./support";

const LIMIT = "Avalanches connues des services depuis le 1er octobre. La liste n’est pas complète : un versant sans avalanche signalée n’est pas un versant sans avalanche.";
const BUBBLE = "Avalanche passée. Ce point n’est ni le bulletin d’avalanche ni une indication du danger. Un versant sans point n’est pas un versant sans avalanche.";
const NOT_SAID = "Cela ne veut pas dire qu’il n’y a pas eu d’avalanche.";
const PEOPLE = /victim|personne impliqu|groupe|décéd|mort|blessé|enseveli/i;
const asked = (network: Network) => network.requests.filter((r) => r.url.includes("/api/avalanche/observations"));
const block = (page: Page) => page.getByTestId("observed-avalanches");

async function searchPlace(page: Page, name: string, lat: number, lng: number) {
  await page.route(/data\.geopf\.fr\/geocodage|photon\.komoot\.io/, (route) => route.fulfill({
    headers: { "access-control-allow-origin": "*" },
    json: { features: [{ geometry: { type: "Point", coordinates: [lng, lat] }, properties: { toponym: name, name, category: ["sommet"], osm_key: "natural", osm_value: "peak" } }] },
  }));
  const search = page.getByRole("search");
  await search.getByRole("searchbox").fill(name);
  await search.getByRole("button", { name: "Chercher", exact: true }).click();
  await search.getByRole("list").getByRole("button", { name: new RegExp(name) }).first().click();
}

async function placeAt(page: Page, name: string, lat: number, lng: number) {
  await page.goto("/fr/meteo/avalanche");
  await searchPlace(page, name, lat, lng);
}

for (const [screen, viewport] of [["ordinateur", { width: 1280, height: 800 }], ["téléphone", { width: 412, height: 839 }], ["tablette", { width: 768, height: 1024 }]] as const) {
  test.describe(screen, () => {
    test.use({ viewport });

    test("au Tyrol : bloc replié, rien avant le clic, seule la région part, aucune donnée de personne", async ({ page, network }) => {
      await placeAt(page, "Pic Fictif du Tyrol", 47.1, 11.1);
      await expect(block(page).locator("summary").first()).toHaveText("Avalanches signalées aux services autour de ce point");
      expect(asked(network)).toEqual([]);
      await block(page).locator("summary").first().click();
      await expect(block(page)).toContainText(LIMIT);
      await expect(block(page).getByRole("listitem").first()).toContainText(/Tyrol : .*Pointe Fictive \(à 1,9\skm, position à 100 m près\), 2\s450\sm \(à 50 m près\), versant NO, avalanche de plaque, taille 2 \(moyenne\), spontanée/);
      await expect(block(page).getByText("Col Inventé")).toBeHidden();
      await block(page).getByText("Plus anciennes, depuis le 1er octobre (1)").click();
      await expect(block(page).getByText(/Col Inventé/)).toBeVisible();
      await expect(block(page)).toContainText("Lawinenwarndienst Tirol");
      await expect(block(page).getByRole("link", { name: "CC BY 4.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
      expect(await page.locator("main").innerText()).not.toMatch(PEOPLE);
      for (const request of asked(network)) expect([...new URL(request.url).searchParams.keys()]).toEqual(["region"]);
      expect(asked(network).map((r) => new URL(r.url).searchParams.get("region"))).toContain("AT-07");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      for (const theme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: theme });
        const { violations } = await new AxeBuilder({ page }).include('[data-testid="observed-avalanches"]').analyze();
        expect(violations).toEqual([]);
      }
      expect(network.unexpected).toEqual([]);
    });
  });
}

test("relais en panne : l'état est dit, rien à la place, et on peut recommencer", async ({ page, network }) => {
  network.down.add("incidents");
  await placeAt(page, "Pic Fictif du Tyrol", 47.1, 11.1);
  await block(page).locator("summary").first().click();
  await expect(block(page).getByRole("alert")).toContainText("indisponible");
  await expect(block(page)).not.toContainText("Pointe Fictive");
  network.down.delete("incidents");
  await expect(block(page)).toContainText("Réessaie dans une minute");
  await block(page).getByRole("button", { name: "Réessayer" }).click();
  await expect(block(page).locator("summary").first()).toBeFocused();
  await expect(block(page)).toContainText("Pointe Fictive");
});

test("une seule région en panne : aucune phrase « rien », la voisine vide ne vaut pas pour le Tyrol", async ({ page }) => {
  await page.route("**/api/avalanche/observations?region=AT-07", (route) => route.fulfill({ status: 502, json: { status: "failed" } }));
  await placeAt(page, "Pic Fictif du Tyrol", 47.1, 11.1);
  await block(page).locator("summary").first().click();
  await expect(block(page).getByRole("alert")).toContainText("indisponible pour le moment (Tyrol)");
  await expect(block(page)).toContainText("Liste lue le");
  await expect(block(page)).not.toContainText(/Rien de publié|Aucune/);
});

test("région du point en panne, voisine avec un événement ancien et proche : il est listé, aucune phrase « rien »", async ({ page }) => {
  await page.route("**/api/avalanche/observations?region=AT-07", (route) => route.fulfill({ status: 502, json: { status: "failed" } }));
  await page.route("**/api/avalanche/observations?region=IT-32-BZ", (route) => route.fulfill({ json: {
    status: "ok", receivedAt: Date.now(), incidents: [southEvent("fictif-ancien", "Arête Ancienne", { at: Date.now() - 20 * 86_400_000, lat: 47.05, lng: 11.1 })],
  } }));
  await placeAt(page, "Pic Fictif du Tyrol", 47.1, 11.1);
  await block(page).locator("summary").first().click();
  await expect(block(page).getByRole("alert")).toContainText("(Tyrol)");
  await expect(block(page).getByText("Plus anciennes, depuis le 1er octobre (1)")).toBeVisible();
  await expect(block(page)).not.toContainText(/Rien de publié|Aucune/);
});

test("des événements dans la région, aucun à moins de 25 km : la phrase des 25 km", async ({ page }) => {
  await placeAt(page, "Pic Fictif de Kitzbühel", 47.45, 12.35);
  await block(page).locator("summary").first().click();
  await expect(block(page)).toContainText(`Rien de publié à moins de 25 km de ce point dans cette source depuis le 1er octobre. ${NOT_SAID}`);
  await expect(block(page)).not.toContainText("Rien de publié par le service");
});

test("région sans rien de publié (Trentin) : la phrase le dit sans conclure", async ({ page }) => {
  await placeAt(page, "Pic Fictif du Trentin", 46.07, 11.12);
  await block(page).locator("summary").first().click();
  await expect(block(page)).toContainText(`Rien de publié par le service (Trentin) dans cette source depuis le 1er octobre. ${NOT_SAID}`);
});

test("des signalements écartés faute de position ou de date lisible : dit, jamais « aucune » toute seule", async ({ page }) => {
  // Le point touche aussi le Haut-Adige voisin : seule la région du Trentin écarte des signalements.
  await page.route("**/api/avalanche/observations*", (route) => {
    const dropped = new URL(route.request().url()).searchParams.get("region") === "IT-32-TN" ? 2 : 0;
    return route.fulfill({ json: { status: "ok", receivedAt: Date.now(), incidents: [], dropped } });
  });
  await placeAt(page, "Pic Fictif du Trentin", 46.07, 11.12);
  await block(page).locator("summary").first().click();
  await expect(block(page)).toContainText("2 signalements sans position ou sans date lisible ne sont pas montrés.");
  await expect(block(page)).not.toContainText(/Rien de publié|Aucune/);
});

test("ancien cache sans le champ des écartés : se lit sans erreur, comme avant", async ({ page }) => {
  await page.route("**/api/avalanche/observations*", (route) => route.fulfill({ json: { status: "ok", receivedAt: Date.now(), incidents: [] } }));
  await placeAt(page, "Pic Fictif du Trentin", 46.07, 11.12);
  await block(page).locator("summary").first().click();
  await expect(block(page)).toContainText(`Rien de publié par le service (Trentin) dans cette source depuis le 1er octobre. ${NOT_SAID}`);
});

test("hors des quatre régions (Mont-Blanc) : aucun bloc", async ({ page }) => {
  await placeAt(page, "Pic Fictif de Savoie", 45.83, 6.86);
  await expect(page.getByTestId("past-avalanches")).toBeVisible();
  await expect(block(page)).toHaveCount(0);
});

/** Seul le fichier des limites administratives porte cette clé suivie d'une liste d'arcs. */
const BOUNDARIES = /pyrenees-atlantiques\\*":\[\d/;

test.describe("chargement des limites", () => {
  // Sans cela, le service worker de l’application peut servir le fichier sans passer par la coupure.
  test.use({ serviceWorkers: "block" });
  // Un fichier encore en route à la fin du test ne le fait pas échouer.
  test.afterEach(({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));
  const past = (page: Page) => page.getByTestId("past-avalanches");

  /** Fait passer le fichier des limites par `decide`, qui le coupe (`false`) ou le laisse venir. */
  const guardBoundaries = (page: Page, decide: () => boolean | Promise<boolean>) =>
    page.route("**/_next/static/**/*.js", async (route) => {
      const response = await route.fetch();
      if (BOUNDARIES.test(await response.text()) && !(await decide())) return route.abort();
      return route.fulfill({ response });
    });

  test("en échec : le bloc des avalanches passées reste, le dit, et « Réessayer » amène les liens", async ({ page }) => {
    let cut = true;
    await guardBoundaries(page, () => !cut);
    await placeAt(page, "Pic Fictif de Savoie", 45.83, 6.86);
    await past(page).locator("summary").click();
    await expect(past(page).getByRole("status")).toContainText("les relevés d’avalanches passées ne peuvent pas être proposés");
    cut = false;
    await past(page).getByRole("button", { name: "Réessayer" }).click();
    await expect(past(page).getByRole("link")).toHaveCount(4);
    // Au mont Blanc, tous ces relevés sont français : rien n'annonce ceux du pays voisin.
    await expect(past(page)).not.toContainText("frontière");
  });

  test("lieu changé pendant le chargement : seule la réponse du nouveau lieu s'affiche", async ({ page }) => {
    let release = () => {};
    const held = new Promise<boolean>((resolve) => { release = () => resolve(true); });
    await guardBoundaries(page, () => held);
    await placeAt(page, "Pic Fictif de Savoie", 45.83, 6.86);
    await past(page).locator("summary").click();
    await expect(past(page).getByRole("status")).toContainText("Chargement des limites");
    await page.getByRole("button", { name: "Changer de lieu" }).click();
    await searchPlace(page, "Pic Fictif du Valais", 46.02, 7.75);
    release();
    await expect(past(page)).toContainText("Aucun site de cette liste à ce point pour : Avalanches passées.");
    await expect(past(page).getByRole("link")).toHaveCount(0);
  });
});

const TOGGLE = "Avalanches signalées (Euregio, Carinthie)";
const toggleIn = (page: Page) => page.getByRole("checkbox", { name: TOGGLE });
const cime = (page: Page) => page.getByRole("button", { name: "Avalanche signalée : Cime Fictive" });

/** Un événement fictif du Haut-Adige, à la forme relayée. */
function southEvent(id: string, place: string, changes: Record<string, unknown> = {}) {
  return {
    id, region: "IT-32-BZ", at: Date.now() - 86_400_000, timeAccuracy: "PT1H", place, lat: 46.495, lng: 10.578,
    locationAccuracyM: 100, elevation: 2900, elevationAccuracyM: null, aspect: "NO", aspectUncertain: false, type: "slab", size: "medium",
    trigger: null, remote: false, status: "InReview", publishedAt: null, url: `https://avalanche.report/incidents?incident=${id}`, ...changes,
  };
}

async function serveSouth(page: Page, incidents: ReturnType<typeof southEvent>[]) {
  await page.route("**/api/avalanche/observations?region=IT-32-BZ", (route) => route.fulfill({ json: { status: "ok", receivedAt: Date.now(), incidents } }));
}

/** Au centre de la vue des massifs d’Ortles : un événement précis, un trop imprécis. */
const southTyrolEvents = (page: Page) =>
  serveSouth(page, [southEvent("fictif-bz", "Cime Fictive"), southEvent("fictif-flou", "Crête Floue", { locationAccuracyM: 2000 })]);

async function atOrtles(page: Page) {
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Ortles-Cevedale/ }).click();
  await expect(page.getByTestId("map-center")).toContainText("46.4900, 10.5700");
}

test("carte : éteinte par défaut, allumée hors zone rien ne part, puis repères et bulle au clavier", async ({ page, network }) => {
  await southTyrolEvents(page);
  await openMap(page);
  await openLayers(page, "Avalanches signalées");
  await expect(toggleIn(page)).not.toBeChecked();
  await toggleIn(page).check();
  await expect(page.getByText("Approche la carte des quatre régions (zoom 7 ou plus)")).toBeVisible();
  await page.waitForTimeout(500);
  expect(asked(network)).toEqual([]);
  await atOrtles(page);
  await openLayers(page);
  await expect(page.getByText("Des avalanches passées, pas une carte du danger. Depuis le 1er octobre.")).toBeVisible();
  const status = page.getByRole("status").filter({ hasText: "posée" });
  await expect(status).toContainText("1 avalanche signalée posée. Un endroit sans point n’est pas un endroit sans avalanche.");
  await expect(status).toContainText("1 avalanche à position trop imprécise n’est pas posée.");
  await expect(status).toContainText("Liste lue le");
  await expect(page.getByRole("button", { name: "Avalanche signalée : Crête Floue" })).toHaveCount(0);
  await cime(page).focus();
  await page.keyboard.press("Enter");
  const bubble = page.locator(".map-bubble");
  await expect(bubble).toContainText(BUBBLE);
  await expect(bubble).toContainText("versant NO, avalanche de plaque, taille 2 (moyenne), déclenchement inconnu, fiche en cours de vérification");
  await expect(bubble).toContainText("Lawinenwarndienst Südtirol");
  await page.keyboard.press("Escape");
  await expect(bubble).toHaveCount(0);
  await expect(cime(page)).toBeFocused();
  await toggleIn(page).uncheck();
  await expect(cime(page)).toHaveCount(0);
});

test("carte : relais en panne, rien n’est dit « vide », et un déplacement redemande", async ({ page, network }) => {
  network.down.add("incidents");
  await openMap(page);
  await atOrtles(page);
  await openLayers(page, "Avalanches signalées");
  await toggleIn(page).check();
  const status = page.getByRole("status").filter({ hasText: /Liste/ });
  await expect(status).toContainText("Liste indisponible");
  await expect(status).not.toContainText("Rien de publié");
  network.down.delete("incidents");
  await page.getByRole("button", { name: "Zoomer", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Liste lue le" })).toContainText(`Rien de publié dans cette source pour les régions à l’écran depuis le 1er octobre. ${NOT_SAID}`);
});

test("carte : signalements écartés faute de position ou de date lisible, jamais « vide » toute seule", async ({ page }) => {
  await page.route("**/api/avalanche/observations?region=IT-32-BZ", (route) => route.fulfill({ json: { status: "ok", receivedAt: Date.now(), incidents: [], dropped: 3 } }));
  await openMap(page);
  await atOrtles(page);
  await openLayers(page, "Avalanches signalées");
  await toggleIn(page).check();
  const status = page.getByRole("status").filter({ hasText: /Liste lue le/ });
  await expect(status).toContainText("3 signalements sans position ou sans date lisible ne sont pas montrés.");
  await expect(status).not.toContainText("Rien de publié");
});

test("carte : deux repères serrés, toucher le disque de l’un ouvre bien le sien", async ({ page }) => {
  // À ce zoom, 0,0055° de longitude font une quinzaine de pixels.
  await serveSouth(page, [southEvent("fictif-ouest", "Cime Ouest"), southEvent("fictif-est", "Cime Est", { lng: 10.5835 })]);
  await openMap(page);
  await atOrtles(page);
  await openLayers(page, "Avalanches signalées");
  await toggleIn(page).check();
  for (const name of ["Cime Ouest", "Cime Est"]) {
    const box = (await page.getByRole("button", { name: `Avalanche signalée : ${name}` }).boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator(".map-bubble")).toContainText(name);
  }
  // Un seul repère MapLibre par avalanche, et un appui un peu à côté va au disque le plus proche.
  await expect(page.locator(".maplibregl-marker")).toHaveCount(2);
  const west = (await page.getByRole("button", { name: "Avalanche signalée : Cime Ouest" }).boundingBox())!;
  await page.mouse.click(west.x + west.width / 2 + 5, west.y + west.height / 2);
  await expect(page.locator(".map-bubble")).toContainText("Cime Ouest");
});

test("carte : trois avalanches à la même position, toutes dans la bulle, chacune avec son bouton", async ({ page }) => {
  const day = 86_400_000;
  await serveSouth(page, [
    southEvent("fictif-ancienne", "Couloir Répété", { at: Date.now() - 20 * day, size: "small" }),
    southEvent("fictif-recente", "Couloir Répété", { at: Date.now() - day, size: "large" }),
    southEvent("fictif-moyenne", "Couloir Répété", { at: Date.now() - 10 * day, size: "medium" }),
  ]);
  await openMap(page);
  await atOrtles(page);
  await openLayers(page, "Avalanches signalées");
  await toggleIn(page).check();
  await expect(page.getByRole("status").filter({ hasText: "posée" })).toContainText("3 avalanches signalées posées.");
  const buttons = page.getByRole("button", { name: "Avalanche signalée : Couloir Répété" });
  await expect(buttons).toHaveCount(3);
  const disc = (await buttons.first().boundingBox())!;
  await page.mouse.click(disc.x + disc.width / 2, disc.y + disc.height / 2);
  const bubble = page.getByRole("dialog", { name: "3 avalanches signalées à la même position" });
  await expect(bubble.getByRole("listitem")).toHaveText([/taille 3 \(grande\)/, /taille 2 \(moyenne\)/, /taille 1 \(petite\)/]);
  await expect(bubble.getByRole("link", { name: "Voir la fiche" })).toHaveCount(3);
  await expect(bubble).toContainText("Avalanches passées. Ce point n’est ni le bulletin d’avalanche");
  expect((await bubble.innerText()).split("Avalanches passées.")).toHaveLength(2);
  await bubble.getByRole("button", { name: "Fermer" }).click();

  await buttons.nth(2).focus();
  await page.keyboard.press("Enter");
  await expect(bubble.getByRole("listitem")).toHaveCount(3);
  await expect(bubble).toBeFocused();
  // Bulle défilée jusqu'en bas : « Fermer » reste à portée.
  await bubble.evaluate((box) => { box.scrollTop = box.scrollHeight; });
  expect(await bubble.evaluate((box) => box.scrollHeight > box.clientHeight)).toBe(true);
  await expect(bubble.getByRole("button", { name: "Fermer" })).toBeInViewport();
  // Bulle restée ouverte : un autre bouton du même point lui rend le focus, et Échap revient à ce bouton.
  await buttons.nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(bubble).toBeFocused();
  expect(await bubble.evaluate((box) => box.scrollTop)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(buttons.nth(1)).toBeFocused();
});

test("carte : le point météo posé à côté ne prend pas l’appui destiné à l’avalanche", async ({ page }) => {
  // Une vingtaine de pixels au nord du centre de la carte : sous le libellé du point météo posé au centre.
  await serveSouth(page, [southEvent("fictif-bz", "Cime Fictive", { lat: 46.4947, lng: 10.57 })]);
  await openMap(page);
  await atOrtles(page);
  await openLayers(page, "Avalanches signalées");
  await toggleIn(page).check();
  await expect(cime(page)).toBeAttached();
  await page.getByRole("button", { name: "Revenir à la sortie" }).click();
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  const weather = page.getByRole("img", { name: "Repère : Point météo" });
  await expect(weather).toBeVisible();
  // Le cas n’a de sens que si le libellé recouvre le centre du disque, une fois les repères en place.
  await expect.poll(async () => {
    const label = (await weather.boundingBox())!;
    const disc = (await cime(page).boundingBox())!;
    const x = disc.x + disc.width / 2;
    const y = disc.y + disc.height / 2;
    return x > label.x && x < label.x + label.width && y > label.y && y < label.y + label.height;
  }).toBe(true);
  // La pastille apparaît en grandissant : on attend qu’elle ait sa taille avant de regarder ce qui est dessus.
  await page.waitForTimeout(1500);
  const disc = (await cime(page).boundingBox())!;
  const [x, y] = [disc.x + disc.width / 2, disc.y + disc.height / 2];
  expect(await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.className, [x, y])).toContain("incident-marker");
  await page.mouse.click(x, y);
  await expect(page.locator(".map-bubble")).toContainText("Cime Fictive");
});

test("carte : sous le zoom 7 la bulle se ferme et ne revient pas seule", async ({ page }) => {
  await southTyrolEvents(page);
  await openMap(page);
  await atOrtles(page);
  await openLayers(page, "Avalanches signalées");
  await toggleIn(page).check();
  await cime(page).click();
  const bubble = page.locator(".map-bubble");
  await expect(bubble).toBeVisible();
  const zoom = async (name: "Zoomer" | "Dézoomer", until: number) => {
    for (let step = 0; step < 8; step += 1) {
      const now = Number((await page.getByTestId("map-center").textContent())!.split("zoom ")[1]);
      if (name === "Dézoomer" ? now <= until : now >= until) return;
      await page.getByRole("button", { name, exact: true }).click();
      await page.waitForTimeout(400);
    }
  };
  await zoom("Dézoomer", 6);
  await expect(cime(page)).toHaveCount(0);
  await zoom("Zoomer", 10);
  await expect(cime(page)).toBeAttached();
  await expect(bubble).toHaveCount(0);
});

test("carte : une région lente ne cache pas l’échec des autres, demandées en même temps", async ({ page }) => {
  let answerTyrol = () => {};
  const tyrol = new Promise<void>((resolve) => { answerTyrol = resolve; });
  await page.route("**/api/avalanche/observations?region=IT-32-*", (route) => route.fulfill({ status: 502, json: { status: "failed" } }));
  const asked: string[] = [];
  page.on("request", (request) => { if (request.url().includes("/api/avalanche/observations")) asked.push(request.url().split("region=")[1]); });
  await page.route("**/api/avalanche/observations?region=AT-07", async (route) => {
    await tyrol;
    await route.fulfill({ json: { status: "ok", receivedAt: Date.now(), incidents: [] } });
  });
  await openMap(page);
  await atOrtles(page);
  // Les deux pays sont à l’écran avant d’allumer la couche : une seule vague de demandes.
  await page.getByRole("button", { name: "Dézoomer", exact: true }).click();
  await page.waitForTimeout(600);
  await openLayers(page, "Avalanches signalées");
  await toggleIn(page).check();
  await expect.poll(() => asked).toContain("AT-07");
  const status = page.getByRole("status").filter({ hasText: /Liste|Lecture/ });
  await expect(status).toContainText("Liste indisponible pour le moment (Haut-Adige");
  answerTyrol();
  await expect(status).toContainText("Liste lue le");
  await expect(status).toContainText("Liste indisponible pour le moment (Haut-Adige");
});

test("carte : deux lectures en vol, la seconde n’efface pas l’échec de la première", async ({ page }) => {
  let failSouth = () => {};
  let answerTyrol = () => {};
  const south = new Promise<void>((resolve) => { failSouth = resolve; });
  const tyrol = new Promise<void>((resolve) => { answerTyrol = resolve; });
  await page.route("**/api/avalanche/observations?region=IT-32-*", async (route) => {
    await south;
    await route.fulfill({ status: 502, json: { status: "failed" } });
  });
  let tyrolAsked = false;
  await page.route("**/api/avalanche/observations?region=AT-07", async (route) => {
    tyrolAsked = true;
    await tyrol;
    await route.fulfill({ json: { status: "ok", receivedAt: Date.now(), incidents: [] } });
  });
  await openMap(page);
  await atOrtles(page);
  await openLayers(page, "Avalanches signalées");
  await toggleIn(page).check();
  for (let step = 0; step < 4 && !tyrolAsked; step += 1) {
    await page.getByRole("button", { name: "Dézoomer", exact: true }).click();
    await page.waitForTimeout(600);
  }
  expect(tyrolAsked).toBe(true);
  failSouth();
  const status = page.getByRole("status").filter({ hasText: /Liste|Lecture/ });
  await expect(status).toContainText("Liste indisponible");
  answerTyrol();
  await expect(status).toContainText("Liste lue le");
  await expect(status).toContainText("Liste indisponible pour le moment (Haut-Adige");
  await expect(status).not.toContainText("Lecture des avalanches");
});

test.describe("rotation", () => {
  test.use({ viewport: { width: 412, height: 839 }, hasTouch: true });

  test("carte : bulle fermée en paysage, un panneau replié à la main le reste ensuite", async ({ page }) => {
    await southTyrolEvents(page);
    await openMap(page);
    await atOrtles(page);
    await page.getByRole("button", { name: "Revenir aux lieux et couches" }).click();
    await openLayers(page, "Avalanches signalées");
    await toggleIn(page).check();
    const explorer = page.locator(".explorer");
    const bubble = page.locator(".map-bubble");
    // Panneau à mi-hauteur : la carte reste en partie visible, et c’est la bulle qui le repliera.
    if ((await explorer.getAttribute("data-sheet")) === "full") await page.getByRole("button", { name: "Réduire le panneau" }).click();
    await expect(explorer).toHaveAttribute("data-sheet", "half");
    await cime(page).tap();
    await expect(explorer).toHaveAttribute("data-sheet", "peek");
    await page.setViewportSize({ width: 844, height: 390 });
    await bubble.getByRole("button", { name: "Fermer" }).tap();
    await page.setViewportSize({ width: 412, height: 839 });
    await page.getByRole("button", { name: "Revenir aux lieux et couches" }).click();
    await expect(explorer).not.toHaveAttribute("data-sheet", "peek");
    await page.getByRole("button", { name: "Voir la carte" }).click();
    await cime(page).tap();
    await bubble.getByRole("button", { name: "Fermer" }).tap();
    await page.waitForTimeout(400);
    await expect(explorer).toHaveAttribute("data-sheet", "peek");
  });
});

for (const [width, height] of [[412, 839], [360, 740]] as const) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test("carte : l’appui sur un repère ouvre la bulle au-dessus du panneau sans poser de point", async ({ page }) => {
      await southTyrolEvents(page);
      await openMap(page);
      await atOrtles(page);
      // Le choix d'un massif replie le panneau sur téléphone.
      await page.getByRole("button", { name: "Revenir aux lieux et couches" }).click();
      await openLayers(page, "Avalanches signalées");
      await toggleIn(page).check();
      await expect(cime(page)).toBeAttached();
      await page.getByRole("button", { name: "Revenir à la sortie" }).click();
      await page.getByRole("button", { name: "Tracer à la main" }).click();
      await page.getByRole("button", { name: "Voir la carte" }).click();
      await cime(page).tap();
      const bubble = page.locator(".map-bubble");
      await expect(bubble).toBeInViewport();
      const box = (await bubble.boundingBox())!;
      const panel = (await page.locator("section.panel").boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(panel.y);
      expect(box.height).toBeGreaterThan(200);
      const zoom = (await page.getByRole("button", { name: "Dézoomer" }).boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(zoom.x);
      for (const theme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: theme });
        // Les couleurs passent d’un thème à l’autre en fondu.
        await page.waitForTimeout(1200);
        const { violations } = await new AxeBuilder({ page }).include(".map-bubble").analyze();
        expect(violations).toEqual([]);
      }
      await bubble.getByRole("button", { name: "Fermer" }).tap();
      await expect(page.getByRole("list", { name: "Points du tracé" }).getByRole("listitem")).toHaveCount(0);
      // La personne avait replié le panneau elle-même : fermer la bulle ne le rouvre pas.
      const explorer = page.locator(".explorer");
      await page.waitForTimeout(400);
      await expect(explorer).toHaveAttribute("data-sheet", "peek");

      // Panneau déplié bulle ouverte : la bulle se ferme au lieu de rester invisible.
      await cime(page).tap();
      await expect(bubble).toBeVisible();
      await page.getByRole("button", { name: "Revenir à la sortie" }).click();
      await expect(explorer).not.toHaveAttribute("data-sheet", "peek");
      await expect(bubble).toHaveCount(0);
    });
  });
}
