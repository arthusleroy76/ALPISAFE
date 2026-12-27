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

async function placeAt(page: Page, name: string, lat: number, lng: number) {
  await page.route(/data\.geopf\.fr\/geocodage|photon\.komoot\.io/, (route) => route.fulfill({
    headers: { "access-control-allow-origin": "*" },
    json: { features: [{ geometry: { type: "Point", coordinates: [lng, lat] }, properties: { toponym: name, name, category: ["sommet"], osm_key: "natural", osm_value: "peak" } }] },
  }));
  await page.goto("/fr/meteo/avalanche");
  const search = page.getByRole("search");
  await search.getByRole("searchbox").fill(name);
  await search.getByRole("button", { name: "Chercher", exact: true }).click();
  await search.getByRole("list").getByRole("button", { name: new RegExp(name) }).first().click();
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

test("région sans rien de publié (Trentin) : la phrase le dit sans conclure", async ({ page }) => {
  await placeAt(page, "Pic Fictif du Trentin", 46.07, 11.12);
  await block(page).locator("summary").first().click();
  await expect(block(page)).toContainText(`Rien de publié par le service (Trentin) dans cette source depuis le 1er octobre. ${NOT_SAID}`);
});

test("hors des quatre régions (Mont-Blanc) : aucun bloc", async ({ page }) => {
  await placeAt(page, "Pic Fictif de Savoie", 45.83, 6.86);
  await expect(page.getByTestId("past-avalanches")).toBeVisible();
  await expect(block(page)).toHaveCount(0);
});

const TOGGLE = "Avalanches signalées (Euregio, Carinthie)";
const toggleIn = (page: Page) => page.getByRole("checkbox", { name: TOGGLE });
const cime = (page: Page) => page.getByRole("button", { name: "Avalanche signalée : Cime Fictive" });

/** Deux événements fictifs au Haut-Adige, au centre de la vue des massifs d’Ortles : un précis, un trop imprécis. */
async function southTyrolEvents(page: Page) {
  const event = (id: string, place: string, locationAccuracyM: number) => ({
    id, region: "IT-32-BZ", at: Date.now() - 86_400_000, timeAccuracy: "PT1H", place, lat: 46.495, lng: 10.578,
    locationAccuracyM, elevation: 2900, elevationAccuracyM: null, aspect: "NO", aspectUncertain: false, type: "slab", size: "medium",
    trigger: null, remote: false, status: "InReview", publishedAt: null, url: `https://avalanche.report/incidents?incident=${id}`,
  });
  await page.route("**/api/avalanche/observations?region=IT-32-BZ", (route) => route.fulfill({ json: {
    status: "ok", receivedAt: Date.now(), incidents: [event("fictif-bz", "Cime Fictive", 100), event("fictif-flou", "Crête Floue", 2000)],
  } }));
}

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
    });
  });
}
