import type { Page } from "@playwright/test";
import { expect, openMap, openSearch, test, type Network } from "./support";

const asked = (network: Network) => network.requests.filter((r) => r.url.includes("/api/webcams") || r.url.includes("windy.com"));
const section = (page: Page) => page.getByRole("region", { name: "Webcams" });
const around = (page: Page) => section(page).getByRole("button", { name: "Voir les webcams autour du centre" });
const items = (page: Page) => section(page).getByRole("list", { name: "Webcams trouvées" }).getByRole("listitem");

async function openPlaces(page: Page) {
  await openMap(page);
  await openSearch(page, "Webcams");
}

test("rien ne part avant le bouton ; chaque image est datée, liée à Windy et mentionnée", async ({ page, network }) => {
  await openPlaces(page);
  await expect(section(page).getByText("part chez Windy par le serveur d’AlpiSafe", { exact: false })).toBeVisible();
  await page.waitForTimeout(600);
  expect(asked(network)).toEqual([]);

  await around(page).click();
  await expect(items(page)).toHaveCount(2);
  // Au plus près d'abord.
  await expect(items(page).nth(0)).toContainText("Webcam Fictive");
  await expect(items(page).nth(0)).toContainText("Ville Fictive · à 1,1 km du centre");
  await expect(items(page).nth(0)).toContainText("Image du");
  await expect(items(page).nth(0)).not.toContainText("Image ancienne");
  await expect(items(page).nth(1)).toContainText("Image ancienne");
  await expect(items(page).nth(0).getByRole("link", { name: /Webcam Fictive/ })).toHaveAttribute("href", "https://www.windy.com/webcams/1");
  const image = items(page).nth(0).getByRole("img");
  await expect(image).toBeVisible();
  // Jamais agrandie.
  expect(await image.evaluate((img: HTMLImageElement) => img.getBoundingClientRect().width <= img.naturalWidth + 1)).toBe(true);
  await expect(section(page).getByRole("link", { name: "windy.com", exact: true })).toHaveAttribute("href", "https://www.windy.com/");
  await expect(section(page).getByRole("link", { name: "add a webcam" })).toHaveAttribute("href", "https://www.windy.com/webcams/add");
  await expect(section(page).getByText("ni une observation du terrain ni un feu vert", { exact: false })).toBeVisible();

  const [relay] = network.requests.filter((r) => r.url.includes("/api/webcams")).map((r) => new URL(r.url));
  expect(Object.fromEntries(relay.searchParams)).toEqual({ lat: "45.55", lng: "6.55" });
  expect(network.requests.some((r) => r.url.includes("cle-factice"))).toBe(false);
  expect(network.unexpected).toEqual([]);
});

test("liste vide ou panne : la page le dit, sans image de remplacement", async ({ page, network }) => {
  await openPlaces(page);
  network.down.add("webcams");
  await around(page).click();
  await expect(section(page).getByRole("alert")).toContainText("indisponibles");
  await expect(section(page).getByRole("img")).toHaveCount(0);
  network.down.delete("webcams");
  network.down.add("webcams-empty");
  await around(page).click();
  await expect(section(page).getByRole("status")).toContainText("Cela ne prouve pas qu’il n’y en a pas");
});

test("le relais refuse un point hors des Alpes et des Pyrénées", async ({ request }) => {
  expect((await request.get("/api/webcams?lat=48.85&lng=2.35")).status()).toBe(400);
});

const relayed = (network: Network) => network.requests.filter((r) => r.url.includes("/api/webcams")).map((r) => Object.fromEntries(new URL(r.url).searchParams));
const chooseMassif = (page: Page, name: string) => page.getByLabel("Ou un massif").selectOption({ label: name });
const aroundMassif = (page: Page) => section(page).getByRole("button", { name: "Voir les webcams autour du centre du massif" });
const changePlace = (page: Page) => page.getByRole("button", { name: "Changer de lieu" });
const categories = (page: Page) => page.getByRole("navigation", { name: "Catégories météo" });

test("« Aller à » mène à la page Météo des webcams ; rien ne part avant le clic", async ({ page, network }) => {
  await page.goto("/fr/sources");
  await page.getByRole("button", { name: "Aller à" }).click();
  await page.getByRole("combobox").fill("webcam");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.getByRole("option", { name: "Webcams" }).click();
  await expect(page).toHaveURL(/\/fr\/meteo\/webcams$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Webcams de montagne");
  await expect(categories(page).getByRole("link", { name: "Webcams" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Choisis un lieu ou un massif.")).toBeVisible();

  await chooseMassif(page, "Vanoise");
  await expect(section(page).getByText("le centre approximatif du massif", { exact: false })).toBeVisible();
  await page.waitForTimeout(600);
  expect(asked(network)).toEqual([]);

  await aroundMassif(page).click();
  await expect(items(page)).toHaveCount(2);
  await expect(items(page).nth(0)).toContainText("du centre du massif");
  // Sur ordinateur, les webcams se rangent côte à côte.
  const [left, right] = [await items(page).nth(0).boundingBox(), await items(page).nth(1).boundingBox()];
  expect(right!.x).toBeGreaterThan(left!.x + left!.width);
  await expect(items(page).nth(1)).toContainText("Image ancienne");
  await expect(section(page).getByRole("status")).toContainText("autour du centre du massif Vanoise");
  await expect(section(page)).not.toContainText("carte");
  await expect(items(page).nth(0).getByRole("link", { name: /Webcam Fictive/ })).toHaveAttribute("href", "https://www.windy.com/webcams/1");
  await expect(section(page).getByRole("link", { name: "add a webcam" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  expect(relayed(network)).toHaveLength(1);

  await changePlace(page).click();
  await chooseMassif(page, "Mont-Blanc");
  await expect(items(page)).toHaveCount(0);
  await expect(section(page).getByRole("status")).toBeEmpty();
  expect(relayed(network)).toHaveLength(1);
  await aroundMassif(page).click();
  await expect(items(page)).toHaveCount(2);
  expect(relayed(network)[1]).not.toEqual(relayed(network)[0]);
  expect(network.unexpected).toEqual([]);
});

test("page Météo : panne dite, et réponse tardive d’un ancien lieu jamais affichée", async ({ page, network }) => {
  await page.goto("/fr/meteo/webcams");
  await chooseMassif(page, "Vanoise");
  network.down.add("webcams");
  await aroundMassif(page).click();
  await expect(section(page).getByRole("alert")).toContainText("indisponibles");
  await expect(section(page).getByRole("img")).toHaveCount(0);
  network.down.delete("webcams");

  let answer = () => {};
  const held = new Promise<void>((resolve) => { answer = resolve; });
  await page.route(/\/api\/webcams/, async (route) => {
    await held;
    await route.fallback();
  });
  await aroundMassif(page).click();
  await changePlace(page).click();
  await chooseMassif(page, "Mont-Blanc");
  const late = page.waitForResponse(/\/api\/webcams/);
  answer();
  await (await late).finished();
  await page.waitForTimeout(300);
  await expect(items(page)).toHaveCount(0);
  await expect(section(page).getByRole("status")).toBeEmpty();
});
