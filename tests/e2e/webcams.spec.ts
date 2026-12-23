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
