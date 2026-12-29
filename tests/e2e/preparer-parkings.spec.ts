import type { Page } from "@playwright/test";
import { expect, test } from "./support";

const fictivePlace = { kind: "lieu", name: "Col Fictif", where: "", lat: 45.38, lng: 6.83, zoom: 11, source: "ign", url: null };
const massif = { ...fictivePlace, kind: "massif", name: "Massif Fictif", source: "alpisafe" };
const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="45.0458" lon="6.405"><ele>1500</ele></trkpt><trkpt lat="45.05" lon="6.41"><ele>1600</ele></trkpt></trkseg></trk></gpx>`;

async function seed(page: Page, place: Record<string, unknown> = fictivePlace, text: string | null = null) {
  await page.goto("/fr/preparer");
  await expect(page.getByText("Aucun lieu choisi.")).toBeVisible();
  await page.evaluate((outing) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
    request.onsuccess = () => {
      const transaction = request.result.transaction("sorties", "readwrite");
      transaction.objectStore("sorties").put(outing);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  }), {
    version: 1, id: "posee", savedAt: "2026-11-02T10:00:00.000Z", title: "Sortie fictive", prep: { place },
    details: { activity: "randonnee", date: "2026-12-31", days: 1, participants: [] },
    ...(text && { main: { fileName: "fictive.gpx", demo: false, text } }),
  });
  await page.goto("/fr/preparer/organisation?sortie=posee");
}

const asked = (page: Page) => {
  const urls: URL[] = [];
  page.on("request", (request) => { if (request.url().includes("/api/osm?kind=")) urls.push(new URL(request.url())); });
  return urls;
};
const summary = (page: Page) => page.locator(".prep-nearby > summary");
const block = (page: Page) => page.locator(".prep-nearby");
const search = (page: Page) => block(page).getByRole("button", { name: "Chercher les parkings" });
const parkings = (page: Page) => block(page).getByRole("list", { name: "Parkings trouvés" }).getByRole("listitem");
const parkingMarker = (page: Page) => page.getByRole("img", { name: "Repère : Parking fictif du Pré" });
const unmark = (page: Page) => page.getByRole("button", { name: "Retirer le repère", exact: true });

async function change(page: Page, name: string) {
  await page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: /^Lieu et date/ }).click();
  await page.getByRole("button", { name: "Changer de lieu", exact: false }).click();
  await page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: /^Organisation/ }).click();
  // La page est gardée par Next d'une visite à l'autre : on attend qu'elle montre le nouveau lieu.
  await expect(page.getByRole("img", { name: `Repère : ${name}` })).toBeAttached();
  if (!(await block(page).evaluate((element: HTMLDetailsElement) => element.open))) await summary(page).click();
}

test("bloc fermé sous « Accès » : rien ne part à l'ouverture, puis recherche depuis le lieu", async ({ page }) => {
  const urls = asked(page);
  await seed(page);
  await expect(page.getByRole("textbox", { name: "Route, navette, stationnement" })).toBeVisible();
  await expect(summary(page)).toHaveText("Parkings et transports");
  await expect(search(page)).toBeHidden();
  await summary(page).click();
  await expect(block(page)).toContainText("à moins de 1,5 km du lieu choisi");
  await expect(block(page)).toContainText(/seul le point du lieu choisi, arrondi à une dizaine de mètres, part chez Overpass/);
  expect(urls).toEqual([]);

  await search(page).click();
  await expect(parkings(page)).toHaveCount(2);
  await expect(parkings(page).first()).toContainText("du lieu choisi à vol d’oiseau");
  await expect(block(page)).not.toContainText(/centre de la carte|centre cherché/);
  await expect(block(page)).toContainText("ODbL");
  await expect(block(page)).toContainText("Les places libres sont inconnues.");
  expect(urls).toHaveLength(1);
  expect(urls[0].searchParams.get("lat")).toBe("45.38");
  expect(urls[0].searchParams.get("lng")).toBe("6.83");

  await block(page).getByRole("button", { name: "Chercher les arrêts" }).click();
  const stops = block(page).getByRole("list", { name: "Arrêts trouvés" }).getByRole("listitem");
  await expect(stops.first()).toContainText("du lieu choisi à vol d’oiseau");
  // Replier garde les réponses.
  await summary(page).click();
  await summary(page).click();
  await expect(parkings(page)).toHaveCount(2);
});

test("avec une trace lisible : la recherche part de son premier point", async ({ page }) => {
  const urls = asked(page);
  await seed(page, fictivePlace, gpx);
  await summary(page).click();
  await expect(block(page)).toContainText("du départ de ta trace");
  await search(page).click();
  await expect(parkings(page).first()).toContainText("du départ à vol d’oiseau");
  expect(urls[0].searchParams.get("lat")).toBe("45.0458");
  expect(urls[0].searchParams.get("lng")).toBe("6.405");
});

test("trace illisible : la recherche part du lieu, et le bloc le dit", async ({ page }) => {
  const urls = asked(page);
  await seed(page, fictivePlace, "pas une trace");
  await summary(page).click();
  await expect(block(page)).toContainText("La trace jointe n’a pas pu être lue");
  await search(page).click();
  await expect(parkings(page)).toHaveCount(2);
  expect(urls[0].searchParams.get("lat")).toBe("45.38");
});

test("massif : le point est son centre approximatif, avec le lien pour préciser le lieu", async ({ page }) => {
  await seed(page, massif);
  await summary(page).click();
  await expect(block(page)).toContainText("centre approximatif");
  await expect(block(page)).toContainText("peu de chances");
  await expect(block(page).getByRole("link", { name: "Choisir un lieu plus précis" })).toHaveAttribute("href", "/fr/preparer?sortie=posee#changer");
});

test("changer de lieu efface les réponses, et une réponse tardive de l'ancien lieu ne s'affiche pas", async ({ page }) => {
  await seed(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  let hold = false;
  await page.route("**/api/osm?kind=parkings*", async (route) => {
    if (hold) await held;
    await route.fallback();
  });
  await summary(page).click();
  await search(page).click();
  await expect(parkings(page)).toHaveCount(2);

  await change(page, "Mercantour");
  await expect(search(page)).toBeEnabled();
  await expect(parkings(page)).toHaveCount(0);

  hold = true;
  await search(page).click();
  await expect(block(page).getByRole("status").filter({ hasText: "Demande à Overpass" })).toBeVisible();
  await change(page, "Écrins");
  const late = page.waitForResponse((response) => response.url().includes("/api/osm?kind=parkings"));
  release();
  await (await late).finished();
  await expect(search(page)).toBeEnabled();
  await expect(parkings(page)).toHaveCount(0);
});

test("panne, service occupé et liste vide se disent sans conclure", async ({ page, network }) => {
  await seed(page);
  await summary(page).click();
  network.down.add("osm-busy");
  await search(page).click();
  await expect(block(page).getByRole("alert")).toContainText("Overpass est occupé");
  network.down.delete("osm-busy");
  network.down.add("osm");
  await search(page).click();
  await expect(block(page).getByRole("alert")).toContainText("Overpass n’a pas répondu");
  network.down.delete("osm");
  await page.route("**/api/osm?kind=parkings*", (route) => route.fulfill({ json: { status: "ok", data: { elements: [] } } }));
  await search(page).click();
  await expect(block(page)).toContainText("Aucun parking dessiné dans OpenStreetMap ici.");
  await expect(block(page)).toContainText("Ça ne veut pas dire qu’il n’y a nulle part où te garer");
});

test("« Voir sur la carte » : ouvre la carte masquée, pose le parking ou l'arrêt, et le retire", async ({ page }) => {
  await seed(page);
  const map = page.locator(".prep-mini-map");
  await map.getByRole("button", { name: "Masquer" }).click();
  await expect(map.locator(".prep-map")).toHaveCount(0);
  await summary(page).click();
  await search(page).click();
  await expect(unmark(page)).toHaveCount(0);
  await block(page).getByRole("button", { name: "Voir Parking fictif du Pré sur la carte" }).click();
  await expect(parkingMarker(page)).toBeInViewport();
  await unmark(page).click();
  await expect(parkingMarker(page)).toHaveCount(0);

  await block(page).getByRole("button", { name: "Chercher les arrêts" }).click();
  await block(page).getByRole("button", { name: "Voir Quai fictif sur la carte" }).click();
  await expect(page.getByRole("img", { name: "Repère : Quai fictif" })).toBeInViewport();
});

test("sur téléphone : la carte est amenée à l'écran", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 839 });
  await seed(page);
  await summary(page).click();
  await search(page).click();
  const show = block(page).getByRole("button", { name: "Voir Parking sans nom sur la carte" });
  await show.scrollIntoViewIfNeeded();
  await show.click();
  await expect(page.getByRole("img", { name: "Repère : Parking sans nom" })).toBeInViewport();
  await expect(unmark(page)).toBeInViewport();
});

test("le repère disparaît avec son lieu, et ne revient pas avec lui", async ({ page }) => {
  await seed(page);
  await summary(page).click();
  await search(page).click();
  await block(page).getByRole("button", { name: "Voir Parking fictif du Pré sur la carte" }).click();
  await expect(parkingMarker(page)).toBeInViewport();
  await change(page, "Mercantour");
  await expect(parkingMarker(page)).toHaveCount(0);
  await expect(unmark(page)).toHaveCount(0);
});

test("montrer un repère n'ouvre pas la carte des autres étapes, et le retirer garde le focus", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await seed(page);
  await summary(page).click();
  await search(page).click();
  await block(page).getByRole("button", { name: "Voir Parking fictif du Pré sur la carte" }).click();
  await expect(parkingMarker(page)).toBeInViewport();
  expect(await page.evaluate(() => localStorage.getItem("alpisafe:prep-carte") ?? "")).not.toContain('"open":true');
  await unmark(page).focus();
  await page.keyboard.press("Enter");
  await expect(unmark(page)).toHaveCount(0);
  await expect(page.locator(".prep-mini-map").getByRole("button", { name: "Masquer" })).toBeFocused();
});
