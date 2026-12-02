import type { Page } from "@playwright/test";
import { expect, importTrack, openMap, readCenter, test, type Network } from "./support";

const asked = (network: Network) => network.requests.filter((r) => r.url.startsWith("https://www.refuges.info")).map((r) => new URL(r.url));
const section = (page: Page) => page.getByRole("region", { name: "Refuges et cabanes" });
const around = (page: Page) => section(page).getByRole("button", { name: "Autour du centre de la carte" });
const results = (page: Page) => section(page).getByRole("list", { name: "Hébergements trouvés" }).getByRole("button");

async function openPlaces(page: Page) {
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
}

test("autour du centre : rien ne part avant le bouton, et l'inconnu reste inconnu", async ({ page, network }) => {
  await openPlaces(page);
  await expect(section(page).getByText("un rectangle autour de la zone part chez refuges.info", { exact: false })).toBeVisible();
  await expect(section(page).getByRole("button", { name: "Le long de ma trace" })).toHaveCount(0);
  await page.waitForTimeout(600);
  expect(asked(network)).toEqual([]);

  await around(page).click();
  await expect(results(page)).toHaveCount(2);
  // Au plus près d'abord ; ce qui est hors de portée n'est pas listé.
  await expect(results(page).nth(0)).toContainText("Cabane Inventée");
  await expect(results(page).nth(0)).toContainText("État indiqué : Fermée");
  await expect(results(page).nth(0)).toContainText("0 place indiquée, à vérifier");
  await expect(results(page).nth(0)).toContainText("altitude inconnue");
  await expect(results(page).nth(1)).toContainText("Gîte d'étape · 2 100 m");
  await expect(results(page).nth(1)).toContainText("État inconnu");
  await expect(section(page).getByRole("status")).toContainText("2 hébergements à 8 km ou moins du centre 46,0000, 9,6000");
  await expect(section(page).getByText("ne rend pas son accès praticable", { exact: false })).toBeVisible();
  await expect(section(page).getByText("© Les contributeurs de Refuges.info", { exact: false })).toBeVisible();
  await expect(section(page).getByRole("link", { name: "CC BY-SA 2.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/2.0/deed.fr");
  await around(page).click();
  await expect(results(page)).toHaveCount(2);
  expect(asked(network).map((url) => url.pathname)).toEqual(["/api/bbox"]);
  expect(network.unexpected).toEqual([]);
});

test("la fiche : texte des contributeurs, date, lien, et le repère sur la carte", async ({ page, network }) => {
  await openPlaces(page);
  await around(page).click();
  await results(page).filter({ hasText: "Gîte Imaginaire" }).click();
  const sheet = section(page).getByRole("article", { name: "Gîte Imaginaire" });
  await expect(sheet).toContainText("Commune fictive");
  // Le texte est montré tel quel : aucun balisage n'est interprété.
  await expect(sheet).toContainText("Par le sentier fictif <b>sans balisage</b>.");
  await expect(sheet).toContainText("Eau à moins de 100m");
  await expect(sheet).toContainText("Fiche modifiée le 11 juin 2025");
  await expect(sheet).toContainText("période d’ouverture, les tarifs et la réservation");
  await expect(sheet.getByRole("link", { name: /Voir la fiche sur refuges.info/ })).toHaveAttribute("href", "https://www.refuges.info/point/1/fictif/");
  expect(asked(network).map((url) => url.searchParams.get("id"))).toEqual([null, "1"]);

  await sheet.getByRole("button", { name: "Voir sur la carte" }).click();
  await expect(page.getByRole("img", { name: "Repère : Gîte Imaginaire" })).toBeVisible();
  await expect.poll(async () => {
    const { lat, zoom } = await readCenter(page);
    return Math.abs(lat - 46.005) < 0.002 && Math.round(zoom) === 14;
  }).toBe(true);
  await sheet.getByRole("button", { name: "Revenir à la liste" }).click();
  await expect(results(page)).toHaveCount(2);
});

test("le long de la trace : un rectangle part, jamais ses points", async ({ page, network }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Explorer" }).click();
  expect(asked(network)).toEqual([]);
  await section(page).getByRole("button", { name: "Le long de ma trace" }).click();
  await expect(results(page)).toHaveCount(2);
  await expect(section(page).getByRole("status")).toContainText("à 3 km ou moins de ta trace");
  await expect(results(page).nth(0)).toContainText("de la trace");
  const [url] = asked(network);
  const [west, south, east, north] = url.searchParams.get("bbox")!.split(",").map(Number);
  expect(west < 5.97 && south < 44.98 && east > 6.03 && north > 45.06).toBe(true);
  expect([...url.searchParams.keys()].sort()).toEqual(["bbox", "detail", "nb_points", "type_points"]);
});

test("zone vide ou service en panne : la page le dit, sans rien inventer", async ({ page, network }) => {
  await openPlaces(page);
  network.down.add("refuges");
  await around(page).click();
  await expect(section(page).getByRole("alert")).toContainText("n’a pas répondu");
  await expect(section(page).getByRole("link", { name: /refuges.info/ })).toBeVisible();
  await expect(results(page)).toHaveCount(0);
  network.down.delete("refuges");
  network.down.add("refuges-empty");
  await around(page).click();
  await expect(section(page).getByRole("status")).toContainText("Ça ne prouve pas qu’il n’y en a pas");
  await expect(results(page)).toHaveCount(0);
});
