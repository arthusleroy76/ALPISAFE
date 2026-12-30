import type { Page } from "@playwright/test";
import { chooseSource, expect, openMap, openSearch, test, type Network, openExplorer } from "./support";

const asked = (network: Network) => network.requests.filter((r) => r.url.includes("/api/avalanche"));
const block = (page: Page) => page.getByRole("region", { name: "Bulletin d’avalanche" });

async function takeCenter(page: Page) {
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
}

async function takeMassif(page: Page, massif: RegExp, centered: string) {
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: massif }).click();
  await expect(page.getByTestId("map-center")).toContainText(centered);
  await takeCenter(page);
}

test("au départ, la carte est sur les Alpes françaises du Nord : la source proposée est Météo-France", async ({ page }) => {
  await openMap(page);
  await takeCenter(page);
  await expect(block(page).locator("option").first()).toHaveText("Selon le point : France (Météo-France) — BERA");
  await expect(page.getByTestId("bulletin-uncovered")).toHaveCount(0);
});

test("un seul bloc de bulletin, et les Alpes juliennes côté slovène disent nettement qu'aucun bulletin n'est branché", async ({ page, network }) => {
  await openMap(page);
  await takeMassif(page, /Alpes juliennes/, "46.3700, 13.7900");
  await expect(page.getByRole("region", { name: /Bulletin d’avalanche/ })).toHaveCount(1);
  const uncovered = page.getByTestId("bulletin-uncovered");
  await expect(uncovered).toContainText("Aucun bulletin branché pour ce point (Slovénie).");
  await expect(uncovered).toContainText("cherche le bulletin officiel de la région, s’il en existe un");
  await expect(uncovered.getByRole("link", { name: /Annuaire officiel des bulletins européens/ })).toHaveAttribute("href", "https://www.avalanches.org/about/#members");
  // Ni chargement, ni erreur : aucun bouton de demande tant qu'aucune source n'est choisie, et rien n'est parti.
  await expect(block(page).getByRole("button", { name: /Voir le bulletin|Réessayer/ })).toHaveCount(0);
  await expect(block(page).getByRole("alert")).toHaveCount(0);
  expect(asked(network)).toEqual([]);
  // Le repli reste là : une autre source se choisit à la main.
  await chooseSource(page, "slf");
  await expect(block(page).getByRole("button", { name: "Voir le bulletin pour ce point" })).toBeVisible();
  await expect(page.getByTestId("bulletin-uncovered")).toHaveCount(0);
});

test("la source se propose d'après le point : Suisse, Euregio, France", async ({ page }) => {
  await openMap(page);
  const proposed = (name: string) => expect(block(page).getByLabel("Source du bulletin")).toHaveValue("").then(() => expect(block(page).locator("option").first()).toHaveText(`Selon le point : ${name}`));
  await takeMassif(page, /Oberland/, "46.5500, 7.9900");
  await proposed("Suisse et Liechtenstein (SLF)");
  await expect(block(page).getByRole("button", { name: "Voir le bulletin pour ce point" })).toBeVisible();
  await openExplorer(page);
  await takeMassif(page, /Ortles-Cevedale/, "46.4900, 10.5700");
  await proposed("Tyrol, Haut-Adige, Trentin, Carinthie (Euregio)");
  await expect(block(page).getByRole("button", { name: "Voir le bulletin de l’Euregio pour ce point" })).toBeVisible();
  await openExplorer(page);
  await takeMassif(page, /Mont-Blanc/, "45.8700, 6.9000");
  await proposed("France (Météo-France) — BERA");
  await expect(block(page).getByLabel("Massif")).toHaveValue("3");
  await expect(block(page).getByText("Massif proposé d’après ton lieu", { exact: false })).toBeVisible();
});

test("le degré porte un pictogramme à la teinte de l'échelle, jamais vert, à côté du chiffre et du mot", async ({ page }) => {
  await openMap(page);
  await takeCenter(page);
  await chooseSource(page, "slf");
  await block(page).getByRole("button", { name: "Voir le bulletin pour ce point" }).click();
  const degree = page.locator(".danger-level").first();
  await expect(degree).toContainText("Degré 3− sur 5 : marqué");
  const icon = degree.locator("svg.danger-icon");
  await expect(icon).toBeVisible();
  await expect(icon).toHaveAttribute("aria-hidden", "true");
  // Trois barres pleines sur cinq, orange.
  const orange = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.color = "var(--as-danger-3)";
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
  const fills = await icon.locator("rect").evaluateAll((bars) => bars.map((bar) => getComputedStyle(bar).fill));
  expect(fills).toEqual([orange, orange, orange, "none", "none"]);
});

test("source en panne : message distinct de « non couvert », bouton Réessayer", async ({ page, network }) => {
  network.down.add("avalanche");
  await openMap(page);
  await takeCenter(page);
  await chooseSource(page, "slf");
  await block(page).getByRole("button", { name: "Voir le bulletin pour ce point" }).click();
  await expect(block(page).getByRole("alert")).toContainText("Bulletin indisponible");
  await expect(page.getByTestId("bulletin-uncovered")).toHaveCount(0);
  await expect(block(page).getByRole("button", { name: "Réessayer" })).toBeVisible();
});

test("un col fictif des Vosges : ni renvoi à un bulletin qui n'existe pas, ni absence de danger", async ({ page }) => {
  await page.route((url) => url.hostname === "data.geopf.fr" && url.pathname.startsWith("/geocodage"), (route) => route.fulfill({
    headers: { "access-control-allow-origin": "*" },
    json: { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: [6.88, 48.07] }, properties: { toponym: "Col Fictif des Vosges", category: ["col"], city: ["Lieu fictif"], depcode: ["88"] } }] },
  }));
  await page.goto("/fr/meteo/avalanche");
  await page.getByRole("searchbox").fill("col fictif");
  await page.getByRole("searchbox").press("Enter");
  await page.getByRole("button", { name: /Col Fictif des Vosges/ }).click();
  const uncovered = page.getByTestId("bulletin-uncovered");
  await expect(uncovered).toContainText("Aucun bulletin branché pour ce point (Vosges).");
  await expect(uncovered).toContainText("que pour les Alpes, les Pyrénées et la Corse. Ce n’est pas une absence de danger.");
  await expect(uncovered).toContainText("« coulées de neige », restent possibles");
  await expect(uncovered.getByRole("link")).toHaveCount(1);
  await expect(uncovered.getByRole("link", { name: /Bulletin Sécurité Montagne/ })).toHaveAttribute("href", "https://meteofrance.com/la-fabrique-prototypes/bulletin-securite-montagne");
});
