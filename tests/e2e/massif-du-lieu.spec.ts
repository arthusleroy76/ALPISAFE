import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { chooseSource, expect, info, openExplorer, openMap, openSearch, test, type Network } from "./support";

const PROPOSED = "Massif proposé d’après ton lieu (contours Météo-France), modifiable.";
const OUTSIDE = "Ce lieu n’est dans aucun massif du bulletin : choisis-en un.";

const asked = (network: Network) => network.requests.filter((r) => r.url.includes("/api/avalanche/fr") || r.url.includes("meteofrance"));
const bulletin = (page: Page) => page.getByRole("region", { name: "Bulletin d’avalanche" });
const massif = (page: Page) => bulletin(page).getByRole("combobox", { name: /^Massif/ });
const show = (page: Page) => bulletin(page).getByRole("button", { name: "Voir le bulletin du massif" });

/** La recherche de lieu rend un seul lieu, aux coordonnées voulues. */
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

for (const [zone, name, lat, lng, id] of [["Pyrénées", "Pic Fictif des Pyrénées", 42.897, 0.065, "66"], ["Corse", "Pointe Fictive de Corse", 42.4, 8.95, "40"]] as const) {
  test(`un lieu (${zone}) propose son massif, rien ne part avant le bouton, seul le numéro part`, async ({ page, network }) => {
    await placeAt(page, name, lat, lng);
    await expect(massif(page)).toHaveValue(id);
    await expect(bulletin(page).getByText(PROPOSED)).toBeVisible();
    await info(bulletin(page)).last().click();
    await expect(bulletin(page).getByText("cherché sur ton appareil", { exact: false })).toBeVisible();
    await page.waitForTimeout(400);
    expect(asked(network)).toEqual([]);

    await show(page).click();
    await expect(bulletin(page).getByText(/Degré \d sur 5/).first()).toBeVisible();
    expect(asked(network).map((r) => Object.fromEntries(new URL(r.url).searchParams))).toEqual([{ massif: id }]);
    const coordinates = network.requests.filter((r) => !/geocodage|photon/.test(r.url) && (r.url.includes(String(lat)) || r.url.includes(String(lng))));
    expect(coordinates).toEqual([]);
    expect(network.unexpected).toEqual([]);
  });
}

test("la liste des massifs va jusqu'aux Pyrénées et à la Corse, sans l'Andorre ni doublon", async ({ page, network }) => {
  await page.goto("/fr/meteo/avalanche");
  const list = page.getByLabel("Ou un massif");
  await expect(list.locator("optgroup")).toHaveCount(5);
  expect(await list.locator("optgroup").evaluateAll((groups) => groups.map((g) => g.getAttribute("label")))).toEqual(["Alpes du Nord", "Alpes du Sud", "Pyrénées", "Corse", "Autres massifs des Alpes"]);
  const names = await list.locator("optgroup option").allTextContents();
  expect(new Set(names).size).toBe(names.length);
  expect(names).toEqual(expect.arrayContaining(["Cinto-Rotondo", "Cerdagne-Canigou", "Écrins", "Dolomites", "Mercantour"]));
  expect(names).not.toContain("Andorre");

  await list.selectOption({ label: "Luchonnais" });
  await expect(massif(page)).toHaveValue("68");
  await expect(massif(page).locator("option", { hasText: "Andorre" })).toHaveCount(0);
  await expect(show(page)).toBeEnabled();
  expect(asked(network)).toEqual([]);
});

/** Ouvre la page avalanche sans ses scripts, comme sur un réseau lent, fait `choose`, puis les laisse arriver. */
async function chooseBeforeScripts(page: Page, choose: () => Promise<unknown>) {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await held;
    await route.fallback();
  });
  // « commit » : la page n'a pas fini de charger tant que ses scripts sont retenus.
  await page.goto("/fr/meteo/avalanche", { waitUntil: "commit" });
  await choose();
  release();
}

test("un massif choisi avant l'arrivée des scripts de la page est gardé", async ({ page, network }) => {
  await chooseBeforeScripts(page, () => page.getByLabel("Ou un massif").selectOption({ label: "Luchonnais" }));

  await expect(page.getByRole("heading", { name: "Luchonnais" })).toBeVisible();
  await expect(massif(page)).toHaveValue("68");
  expect(asked(network)).toEqual([]);
});

test("une source choisie avant l'arrivée des scripts de la page est gardée", async ({ page, network }) => {
  await chooseBeforeScripts(page, () => page.getByLabel("Source du bulletin").selectOption("france"));

  await expect(massif(page)).toBeVisible();
  await expect(page.getByLabel("Source du bulletin")).toHaveValue("france");
  expect(asked(network)).toEqual([]);
});

test("un massif choisi à la main reste, même quand on change de source puis qu'on revient", async ({ page, network }) => {
  await placeAt(page, "Pic Fictif des Pyrénées", 42.897, 0.065);
  await expect(massif(page)).toHaveValue("66");
  await massif(page).selectOption({ label: "Aure-Louron" });
  await expect(bulletin(page).getByText(PROPOSED)).toHaveCount(0);
  await chooseSource(page, "slf");
  await chooseSource(page, "france");
  await expect(massif(page)).toHaveValue("67");
  await massif(page).selectOption({ label: "Choisir un massif" });
  await expect(show(page)).toBeDisabled();
  expect(asked(network)).toEqual([]);
});

test("hors de tout contour, rien n'est proposé et c'est dit", async ({ page, network }) => {
  await placeAt(page, "Pic Fictif Hors Massif", 42.3, 9.15);
  await expect(bulletin(page).getByText(OUTSIDE)).toBeVisible();
  await expect(massif(page)).toHaveValue("");
  await expect(show(page)).toBeDisabled();
  expect(asked(network)).toEqual([]);
});

test("sur la carte, un autre point refait la proposition et oublie l'ancien choix", async ({ page, network }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await expect(massif(page)).toHaveValue("5");
  await expect(bulletin(page).getByText(PROPOSED)).toBeVisible();
  await massif(page).selectOption({ label: "Belledonne" });
  await show(page).click();
  await expect(bulletin(page).getByText(/Degré \d sur 5/).first()).toBeVisible();

  await openExplorer(page);
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Mont-Blanc/ }).click();
  await expect(page.getByTestId("map-center")).toContainText("45.8700, 6.9000");
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await expect(massif(page)).toHaveValue("3");
  await expect(bulletin(page).getByText(/Degré \d sur 5/)).toHaveCount(0);
  expect(asked(network)).toHaveLength(1);
});

test("« Avalanches passées » : replié, liens selon le massif, limite écrite, rien ne part", async ({ page, network }) => {
  await page.goto("/fr/meteo/avalanche");
  const past = page.getByTestId("past-avalanches");
  await expect(past).toHaveCount(0);
  await page.getByLabel("Ou un massif").selectOption({ label: "Luchonnais" });
  await expect(past.getByRole("link").first()).toBeHidden();
  await past.locator("summary").click();
  await expect(past.getByRole("link")).toHaveCount(4);
  await expect(past.getByRole("link", { name: /CLPA/ })).toHaveAttribute("rel", "noopener noreferrer");
  await expect(past).toContainText("Une pente absente de ces relevés n’est pas une pente sans avalanche.");
  expect(network.requests.filter((r) => /anena\.org|avalanches\.fr/.test(r.url))).toEqual([]);
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => null))));
  expect((await new AxeBuilder({ page }).include("[data-testid=past-avalanches]").analyze()).violations).toEqual([]);
});

test("« Avalanches passées » en Corse : l'ANENA seule, l'INRAE n'y suit pas les avalanches", async ({ page }) => {
  await placeAt(page, "Pointe Fictive de Corse", 42.4, 8.95);
  const past = page.getByTestId("past-avalanches");
  await past.locator("summary").click();
  await expect(past.getByRole("link")).toHaveCount(2);
  await expect(past.getByRole("link", { name: /INRAE/ })).toHaveCount(0);
});
