import { expect, openMap, openSearch, readCenter, test } from "./support";

type Page = import("@playwright/test").Page;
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
  const fold = page.getByRole("button", { name: "Parkings près du départ" });
  await fold.click();
  const parkings = section(page, "Parkings près du départ");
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
  await page.getByRole("button", { name: "Parkings près du départ" }).click();
  const parkings = section(page, "Parkings près du départ");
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

test("sur téléphone, chaque parking se lit d'un bloc : actions sur une ligne, séparées du parking suivant", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openMap(page);
  await page.getByRole("button", { name: "Essayer avec une trace fictive" }).click();
  await page.getByRole("button", { name: "Parkings près du départ" }).click();
  const parkings = section(page, "Parkings près du départ");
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
