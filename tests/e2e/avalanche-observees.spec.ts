/** Données fictives — ne pas utiliser pour une sortie. */
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openLayers, openMap, openSearch, test, type Network } from "./support";

const LIMIT = "Avalanches connues du service. La liste n’est pas complète : un versant sans point n’est pas un versant sans avalanche.";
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
      await expect(block(page).locator("summary").first()).toHaveText("Avalanches signalées au service (Tyrol)");
      expect(asked(network)).toEqual([]);
      await block(page).locator("summary").first().click();
      await expect(block(page)).toContainText(LIMIT);
      await expect(block(page).getByRole("listitem").first()).toContainText(/Pointe Fictive \(à 1,9\skm, position à 100 m près\), 2\s450\sm \(à 50 m près\), versant NO, plaque, taille 2 \(moyenne\), spontanée/);
      await expect(block(page).getByText("Col Inventé")).toBeHidden();
      await block(page).getByText("Plus anciennes (1)").click();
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
  await block(page).getByRole("button", { name: "Réessayer" }).click();
  await expect(block(page)).toContainText("Pointe Fictive");
});

test("hors des quatre régions (Mont-Blanc) : aucun bloc", async ({ page }) => {
  await placeAt(page, "Pic Fictif de Savoie", 45.83, 6.86);
  await expect(page.getByTestId("past-avalanches")).toBeVisible();
  await expect(block(page)).toHaveCount(0);
});

test("carte : couche éteinte par défaut, demandée seulement allumée et dans la zone, bulle au clavier", async ({ page, network }) => {
  // La vue des massifs d'Ortles est au Haut-Adige : un événement fictif y est posé.
  await page.route("**/api/avalanche/observations?region=IT-32-BZ", (route) => route.fulfill({ json: {
    status: "ok", receivedAt: Date.now(),
    incidents: [{
      id: "fictif-bz", region: "IT-32-BZ", at: Date.now() - 86_400_000, timeAccuracy: "PT1H", place: "Cime Fictive", lat: 46.5, lng: 10.6,
      locationAccuracy: "within100m", elevation: 2900, elevationAccuracy: null, aspect: "NO", aspectUncertain: false, type: "slab", size: "medium",
      trigger: null, publishedAt: null, url: "https://avalanche.report/incidents?incident=fictif-bz",
    }],
  } }));
  await openMap(page);
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Ortles-Cevedale/ }).click();
  await expect(page.getByTestId("map-center")).toContainText("46.4900, 10.5700");
  await openLayers(page, "Avalanches signalées");
  const toggle = page.getByRole("checkbox", { name: "Avalanches signalées (Euregio, Carinthie)" });
  await expect(toggle).not.toBeChecked();
  expect(asked(network)).toEqual([]);

  await toggle.check();
  await expect(page.getByText(LIMIT)).toBeVisible();
  const marker = page.getByRole("button", { name: "Avalanche signalée : Cime Fictive" });
  await expect(marker).toBeAttached();
  await marker.focus();
  await page.keyboard.press("Enter");
  const popup = page.locator(".map-bubble");
  await expect(popup).toContainText("versant NO, plaque, taille 2 (moyenne)");
  await expect(popup).toContainText("Lawinenwarndienst Südtirol");
  await page.keyboard.press("Escape");
  await expect(popup).toHaveCount(0);
  await toggle.uncheck();
  await expect(marker).toHaveCount(0);
});
