import type { Page } from "@playwright/test";
import { expect, type Network, test } from "./support";

const day = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const main = (page: Page) => page.getByRole("navigation", { name: "Navigation principale" });
const categories = (page: Page) => page.getByRole("navigation", { name: "Catégories météo" });
const weatherCalls = (network: Network) => network.requests.filter(({ url }) => url.includes("api.open-meteo.com/v1/forecast"));
const adding = (page: Page) => page.getByRole("region", { name: "Ajouter à une sortie enregistrée" });

const chooseMassif = (page: Page, name: string) => page.getByLabel("Ou un massif").selectOption({ label: name });

/** Une sortie gardée, sur la Vanoise, avec sa note et, au besoin, sa date. */
async function savedOuting(page: Page, date = "") {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page).toHaveURL(/\?sortie=/);
  if (date) {
    await page.getByRole("radio", { name: "Une date" }).check();
    await page.getByLabel("Jour de la sortie").fill(date);
  }
  await page.getByRole("button", { name: "Enregistrer et continuer" }).click();
  await page.getByLabel("Ce que je surveille").fill("Le vent au col");
  await expect(page.getByText(/Gardée sur cet appareil à/).filter({ visible: true })).toBeVisible();
  return new URL(page.url()).searchParams.get("sortie")!;
}

const kept = (page: Page, id: string) =>
  page.evaluate((key) => new Promise<{ read: { askedAt: number; day: string } | null; note: string }>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const got = request.result.transaction("sorties").objectStore("sorties").get(key);
      got.onsuccess = () => resolve(got.result.prep.weather);
    };
  }), id);

async function pickOuting(page: Page) {
  await page.goto("/fr/meteo");
  await adding(page).getByLabel("Sortie").selectOption({ index: 1 });
}

test("le menu mène à la météo sans charger la carte, et rien ne part avant un geste", async ({ page, network }) => {
  await page.goto("/fr/sources");
  await main(page).getByRole("link", { name: "Météo" }).click();
  await expect(page).toHaveURL(/\/fr\/meteo$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Météo en montagne");
  await expect(main(page).getByRole("link", { name: "Météo" })).toHaveAttribute("aria-current", "page");
  await chooseMassif(page, "Vanoise");
  await expect(page.getByRole("button", { name: "Lire la prévision" })).toBeVisible();
  expect(weatherCalls(network)).toHaveLength(0);
  expect(network.requests.filter(({ url }) => /openfreemap|data\.geopf\.fr|mapterhorn/.test(url))).toHaveLength(0);
  await expect(page.getByRole("link", { name: "Ouvrir sur la carte" })).toHaveAttribute("href", "/fr/carte?onglet=meteo");

  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();
  await expect(page.getByText(/^Prévision lue le/)).toBeVisible();
  expect(weatherCalls(network)).toHaveLength(1);
  await expect(page).toHaveURL(/\/fr\/meteo$/);
  await page.getByText("Heure par heure", { exact: true }).click();
  await page.getByRole("button", { name: "Comparer les modèles" }).click();
  await expect(page.getByRole("table", { name: /^Comparaison heure par heure/ })).toBeVisible();
});

test("la recherche de lieu ne part qu’au bouton", async ({ page, network }) => {
  await page.goto("/fr/meteo");
  const searches = () => network.requests.filter(({ url }) => url.includes("geocodage") || url.includes("photon"));
  await page.getByRole("searchbox").fill("Col Fictif");
  expect(searches()).toHaveLength(0);
  await page.getByRole("searchbox").press("Enter");
  await page.getByRole("button", { name: /^Col Fictif/ }).click();
  await expect(page.getByRole("heading", { name: "Lieu : Col Fictif" })).toBeVisible();
  expect(network.requests.filter(({ url }) => url.includes("camptocamp"))).toHaveLength(0);
});

test("le lieu reste choisi d’une catégorie à l’autre", async ({ page, network }) => {
  await page.goto("/fr/meteo");
  await chooseMassif(page, "Vanoise");
  await categories(page).getByRole("link", { name: "Avalanche" }).click();
  await expect(page).toHaveURL(/\/fr\/meteo\/avalanche$/);
  await expect(categories(page).getByRole("link", { name: "Avalanche" })).toHaveAttribute("aria-current", "page");
  await expect(main(page).getByRole("link", { name: "Météo" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Lieu : Vanoise" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Bulletin d’avalanche" })).toBeVisible();
  expect(network.requests.filter(({ url }) => url.includes("/api/avalanche"))).toHaveLength(0);

  await categories(page).getByRole("link", { name: "Retours" }).click();
  await expect(page).toHaveURL(/\/fr\/meteo\/retours$/);
  await expect(page.getByRole("heading", { name: "Lieu : Vanoise" })).toBeVisible();
  await expect(page.getByRole("link", { name: "camptocamp" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Préparer une sortie pour noter un retour" })).toHaveAttribute("href", "/fr/preparer");

  await categories(page).getByRole("link", { name: "Météo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Lieu : Vanoise" })).toBeVisible();
});

test("ajouter un bulletin : les deux heures, rien d’écrit avant de confirmer, note gardée", async ({ page, network }) => {
  const id = await savedOuting(page, day(1));
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByText(/^Prévision lue le/)).toBeVisible();
  await expect.poll(async () => (await kept(page, id)).read?.askedAt ?? 0).toBeGreaterThan(0);
  const before = (await kept(page, id)).read!.askedAt;

  await pickOuting(page);
  await expect(adding(page).getByText(/^Bulletin gardé : lu le/)).toBeVisible();
  const sent = weatherCalls(network).length;
  await adding(page).getByRole("button", { name: /^Demander un bulletin/ }).click();
  await expect(adding(page).getByText(/^Nouveau bulletin : lu le/)).toBeVisible();
  expect(weatherCalls(network)).toHaveLength(sent + 1);
  expect((await kept(page, id)).read!.askedAt).toBe(before);

  await adding(page).getByRole("button", { name: "Remplacer le bulletin gardé" }).click();
  await expect(adding(page).getByText("Bulletin enregistré dans la sortie.")).toBeVisible();
  const after = await kept(page, id);
  expect(after.read!.askedAt).toBeGreaterThan(before);
  expect(after.read!.day).toBe(day(1));
  expect(after.note).toBe("Le vent au col");
});

test("la demande part au lieu de la sortie, pas au point affiché", async ({ page, network }) => {
  await savedOuting(page);
  await page.goto("/fr/meteo");
  await chooseMassif(page, "Mont-Blanc");
  await adding(page).getByLabel("Sortie").selectOption({ index: 1 });
  expect(weatherCalls(network)).toHaveLength(0);
  await adding(page).getByRole("button", { name: /^Demander un bulletin/ }).click();
  await expect(adding(page).getByText(/^Nouveau bulletin : lu le/)).toBeVisible();
  const latitude = new URL(weatherCalls(network).at(-1)!.url).searchParams.get("latitude");
  await adding(page).getByRole("button", { name: "Ne rien ajouter" }).click();
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await chooseMassif(page, "Vanoise");
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByText(/^Prévision lue le/)).toBeVisible();
  expect(latitude).toBe(new URL(weatherCalls(network).at(-1)!.url).searchParams.get("latitude"));
});

for (const [name, offset, message] of [["passée", -1, "La date de cette sortie est passée"], ["au-delà de sept jours", 12, "La prévision s’arrête à 7 jours"]] as const) {
  test(`date ${name} : aucune demande`, async ({ page, network }) => {
    await savedOuting(page, day(offset));
    await pickOuting(page);
    await expect(adding(page).getByText(message, { exact: false })).toBeVisible();
    await expect(adding(page).getByRole("button", { name: /^Demander un bulletin/ })).toHaveCount(0);
    expect(weatherCalls(network)).toHaveLength(0);
  });
}

test("échec du réseau : l’ancien bulletin reste et l’écran le dit", async ({ page, network }) => {
  const id = await savedOuting(page, day(1));
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect.poll(async () => (await kept(page, id)).read?.askedAt ?? 0).toBeGreaterThan(0);
  const before = (await kept(page, id)).read;

  await pickOuting(page);
  network.down.add("weather");
  await adding(page).getByRole("button", { name: /^Demander un bulletin/ }).click();
  await expect(adding(page).getByRole("alert")).toContainText("Le bulletin gardé n’a pas changé.");
  expect((await kept(page, id)).read).toEqual(before);
});

test("à 375 px de large, les trois pages ne débordent pas", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/fr/meteo");
  await chooseMassif(page, "Vanoise");
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  for (const name of ["Avalanche", "Retours"]) {
    await categories(page).getByRole("link", { name }).click();
    await expect(categories(page).getByRole("link", { name })).toHaveAttribute("aria-current", "page");
    expect(await overflow()).toBeLessThanOrEqual(0);
  }
});

test("Avalanche et Retours mènent à l’étape Conditions de la sortie gardée", async ({ page }) => {
  const id = await savedOuting(page);
  for (const [address, name] of [["avalanche", "Lire et garder le bulletin dans « Vanoise »"], ["retours", "Noter un retour dans « Vanoise »"]]) {
    await page.goto(`/fr/meteo/${address}`);
    await expect(page.getByRole("link", { name })).toHaveAttribute("href", `/fr/preparer/conditions?sortie=${id}`);
  }
});
