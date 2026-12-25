import type { Page } from "@playwright/test";
import { expect, isUncovered, type Network, test } from "./support";

/** La carte réduite (/fr/carte, 24/12/2026) : une recherche de lieu, le zoom, les crédits, rien d'autre. */

const map = (page: Page) => page.locator(".carte-simple");
const card = (page: Page) => page.getByRole("region", { name: "Lieu choisi" });
const search = (page: Page) => page.getByRole("searchbox", { name: "Chercher un lieu" });
const prepare = (page: Page) => page.getByRole("button", { name: "Préparer une sortie ici" });
const searches = (network: Network) => network.requests.filter(({ url }) => url.includes("geocodage") || url.includes("photon"));

async function open(page: Page, path = "/fr/carte") {
  await page.goto(path);
  await expect(map(page)).toHaveAttribute("data-status", /ready|no-webgl/, { timeout: 30_000 });
}

async function chooseColFictif(page: Page) {
  await search(page).fill("col fictif");
  await search(page).press("Enter");
  await page.getByRole("button", { name: /^Col Fictif/ }).click();
  await expect(card(page)).toBeVisible();
}

const kept = (page: Page) =>
  page.evaluate(() => new Promise<Array<{ id: string; prep: { place: Record<string, unknown> } }>>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const got = request.result.transaction("sorties").objectStore("sorties").getAll();
      got.onsuccess = () => resolve(got.result);
    };
  }));

/** Le repère et son nom sont entiers à l'écran : ni le bandeau ni l'encart ne les couvrent. */
async function expectMarkerFree(page: Page) {
  const label = page.locator(".place-marker span");
  await expect(label).toBeVisible();
  await expect.poll(() => isUncovered(label)).toBe(true);
}

for (const [name, viewport] of [["ordinateur", { width: 1280, height: 800 }], ["téléphone", { width: 375, height: 812 }]] as const) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: name === "téléphone" });

    test("la carte, la recherche, le zoom, les crédits, et rien d'autre", async ({ page }) => {
      await open(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Carte des Alpes");
      await expect(search(page)).toBeVisible();
      await expect(page.getByRole("button", { name: "Zoomer", exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Dézoomer" })).toBeVisible();
      await expect(map(page).locator(".maplibregl-ctrl-attrib")).toBeVisible();
      for (const gone of [page.getByRole("tab"), page.locator(".panel"), page.locator('input[type="file"]'), page.getByRole("button", { name: /3D|Couches|Vue/ })]) {
        await expect(gone).toHaveCount(0);
      }
      await expect(card(page)).toHaveCount(0);
    });

    test("rien ne part avant Chercher, aucune demande camptocamp, météo ou avalanche", async ({ page, network }) => {
      await open(page);
      await search(page).fill("col fictif");
      expect(searches(network)).toHaveLength(0);
      await page.getByRole("button", { name: "Chercher", exact: true }).click();
      await expect(page.getByRole("button", { name: /^Col Fictif/ })).toBeVisible();
      // L'IGN se demande en deux fois : les Alpes et les Pyrénées.
      expect(searches(network).length).toBeGreaterThan(0);
      expect(network.requests.filter(({ url }) => /camptocamp|open-meteo|avalanche|refuges\.info|overpass/.test(url))).toHaveLength(0);
    });

    test("toucher la carte ne propose rien", async ({ page }) => {
      await open(page);
      const box = (await map(page).boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(card(page)).toHaveCount(0);
      await expect(prepare(page)).toHaveCount(0);
    });

    test("un lieu choisi range la liste, pose le repère et ouvre l'encart ; la fermeture rend la recherche", async ({ page }) => {
      await open(page);
      await chooseColFictif(page);
      await expect(card(page).getByRole("heading", { name: "Col Fictif" })).toBeFocused();
      await expect(card(page)).toContainText("La Grave");
      await expect(card(page)).toContainText("Source : IGN");
      await expect(page.getByRole("list", { name: "Lieux trouvés" })).toHaveCount(0);
      await expect(page.getByRole("status").filter({ hasText: "Lieu choisi : Col Fictif" })).toHaveCount(1);
      await expectMarkerFree(page);
      expect(await isUncovered(map(page).locator(".maplibregl-ctrl-attrib")), "crédits").toBe(true);
      expect(await kept(page)).toHaveLength(0);
      await card(page).getByRole("button", { name: "Fermer" }).click();
      await expect(card(page)).toHaveCount(0);
      await expect(page.locator(".place-marker")).toHaveCount(0);
      await expect(search(page)).toBeFocused();
    });

    test("« Préparer une sortie ici » crée une seule sortie et ouvre Préparer, sans le lieu dans l'adresse", async ({ page }) => {
      await open(page);
      await chooseColFictif(page);
      await prepare(page).dblclick();
      await expect(page).toHaveURL(/\/fr\/preparer\?sortie=[^&]+$/);
      expect(page.url()).not.toMatch(/45\.0|6\.40|Fictif/);
      await expect(page.getByRole("heading", { name: /Col Fictif/ })).toBeVisible();
      const outings = await kept(page);
      expect(outings).toHaveLength(1);
      expect(outings[0].prep.place).toMatchObject({ kind: "lieu", name: "Col Fictif", lat: 45.0641, lng: 6.4079, source: "ign", url: null });
      expect(new URL(page.url()).searchParams.get("sortie")).toBe(outings[0].id);
    });
  });
}

test("enregistrement impossible : l'encart le dit et la carte reste", async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("Fictif", "QuotaExceededError");
    };
  });
  await open(page);
  await chooseColFictif(page);
  await prepare(page).click();
  await expect(card(page).getByRole("alert")).toContainText("enregistrement a échoué");
  await expect(page).toHaveURL(/\/fr\/carte$/);
  await expect(prepare(page)).toBeEnabled();
});

test("?massif= cadre la carte, sans encart", async ({ page }) => {
  await open(page, "/fr/carte?massif=ecrins");
  await expect.poll(async () => Number(await map(page).getAttribute("data-zoom"))).toBeCloseTo(10.8, 1);
  await expect(card(page)).toHaveCount(0);
});

test("sans WebGL, la recherche et la préparation restent possibles", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith("webgl") ? null : (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await open(page);
  await expect(page.getByText("La carte ne s’affiche pas sur cet appareil", { exact: false })).toBeVisible();
  await chooseColFictif(page);
  await prepare(page).click();
  await expect(page).toHaveURL(/\/fr\/preparer\?sortie=/);
});

test("les anciennes adresses à onglet mènent aux outils, paramètres gardés", async ({ page, request }) => {
  const response = await request.get("/fr/carte?onglet=sortie&suivi=abc", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers().location).toBe("/fr/carte/outils?onglet=sortie&suivi=abc");
  await page.goto("/fr/carte?onglet=explorer&section=refuges");
  await expect(page).toHaveURL(/\/fr\/carte\/outils\?onglet=explorer&section=refuges$/);
  await expect(page.locator(".explorer")).toBeVisible();
});

test("les outils restent hors des moteurs de recherche", async ({ page }) => {
  await page.goto("/fr/carte/outils");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("à 320 px, rien ne déborde et le repère reste visible", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  const overflow = () => page.evaluate(() => [document.documentElement.scrollWidth - window.innerWidth, document.documentElement.scrollHeight - window.innerHeight]);
  expect(await overflow()).toEqual([0, 0]);
  await search(page).fill("col fictif");
  await search(page).press("Enter");
  await expect(page.getByRole("button", { name: /^Col Fictif/ })).toBeVisible();
  expect(await overflow()).toEqual([0, 0]);
  await page.getByRole("button", { name: /^Col Fictif/ }).click();
  await expectMarkerFree(page);
  await expect(prepare(page)).toBeInViewport({ ratio: 1 });
  expect(await isUncovered(prepare(page))).toBe(true);
  expect(await overflow()).toEqual([0, 0]);
});

test("recherche sans réponse : le message ne parle pas de massifs que cette carte n'a pas", async ({ page, network }) => {
  await open(page);
  network.down.add("search");
  await search(page).fill("col fictif");
  await search(page).press("Enter");
  const alert = page.getByRole("search").getByRole("alert");
  await expect(alert).toContainText("La recherche n’a pas répondu.");
  await expect(alert).not.toContainText("massifs");
});
