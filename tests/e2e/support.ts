import { readFileSync } from "node:fs";
import path from "node:path";
import { test as base, expect, type Locator, type Page } from "@playwright/test";

export const fixture = (name: string) => path.join(__dirname, "..", "fixtures", name);
const demTile = readFileSync(fixture("network/dem-1500m.webp"));
const ignTile = readFileSync(fixture("network/tuile-ign.png"));

/** Même longueur que la mention réelle du fournisseur : les sources doivent tenir sur un petit écran. */
const OPENFREEMAP_CREDIT = "OpenFreeMap © OpenMapTiles Data from OpenStreetMap";

export type Network = { requests: Array<{ method: string; url: string }>; down: Set<"ign" | "slopes" | "terrain" | "search" | "search-busy">; unexpected: string[] };

const place = (coordinates: [number, number], properties: Record<string, unknown>) => ({ type: "Feature", geometry: { type: "Point", coordinates }, properties });
/** Lieux inventés pour les parcours : aucun ne correspond à un lieu réel. */
const IGN_PLACES = [
  place([6.4079, 45.0641], { toponym: "Col Fictif", category: ["col", "détail orographique"], city: ["La Grave"], depcode: ["05"] }),
  place([6.36, 44.92], { toponym: "Refuge Fictif", category: ["refuge"], city: ["Vallouise-Pelvoux"], depcode: ["05"] }),
];
const OSM_PLACES = [
  place([7.0436, 45.9996], { name: "Cabane Fictive", osm_key: "tourism", osm_value: "alpine_hut", city: "Orsières", county: "Entremont", state: "Valais", country: "Suisse" }),
];

/** Tous les fournisseurs sont simulés : les tests ne dépendent d'aucun service ni de la connexion. */
export const test = base.extend<{ network: Network }>({
  network: [
    async ({ context, baseURL }, use) => {
      const network: Network = { requests: [], down: new Set(), unexpected: [] };
      await context.route("**/*", async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        network.requests.push({ method: request.method(), url: request.url() });
        if (url.origin === new URL(baseURL!).origin) return route.continue();
        const headers = { "access-control-allow-origin": "*" };
        if (url.hostname === "tiles.openfreemap.org") {
          if (url.pathname === "/planet") {
            return route.fulfill({ headers, json: { tilejson: "3.0.0", tiles: ["https://tiles.openfreemap.org/planet/test/{z}/{x}/{y}.pbf"], maxzoom: 14, attribution: OPENFREEMAP_CREDIT } });
          }
          return route.fulfill({ headers, body: Buffer.alloc(0), contentType: "application/x-protobuf" });
        }
        const geocoding = url.hostname === "data.geopf.fr" && url.pathname.startsWith("/geocodage");
        if (geocoding || url.hostname === "photon.komoot.io") {
          if (network.down.has("search")) return route.abort();
          if (network.down.has("search-busy")) return route.fulfill({ headers, status: 429, json: {} });
          const found = url.searchParams.get("q")?.startsWith("rien") ? [] : geocoding ? IGN_PLACES : OSM_PLACES;
          return route.fulfill({ headers, json: { type: "FeatureCollection", features: found } });
        }
        if (url.hostname === "data.geopf.fr" && url.searchParams.get("LAYER")?.includes("SLOPES")) {
          return network.down.has("slopes") ? route.abort() : route.fulfill({ headers, body: ignTile, contentType: "image/png" });
        }
        if (url.hostname === "data.geopf.fr") {
          return network.down.has("ign") ? route.abort() : route.fulfill({ headers, body: ignTile, contentType: "image/png" });
        }
        if (url.hostname === "tiles.mapterhorn.com") {
          return network.down.has("terrain") ? route.abort() : route.fulfill({ headers, body: demTile, contentType: "image/webp" });
        }
        network.unexpected.push(request.url());
        return route.abort();
      });
      await use(network);
    },
    { auto: true },
  ],
});

export { expect };

export const explorer = (page: Page) => page.locator(".explorer");
export const center = (page: Page) => page.getByTestId("map-center");

export async function readCenter(page: Page) {
  const [lat, lng, zoom] = ((await center(page).textContent())!.match(/-?\d+\.\d+/g) ?? []).map(Number);
  return { lat, lng, zoom };
}

/** Même cadrage à une dizaine de mètres près : le relief 3D réajuste le centre de quelques mètres. */
export async function expectSameFraming(page: Page, before: { lat: number; lng: number; zoom: number }) {
  await expect.poll(async () => {
    const now = await readCenter(page);
    return Math.abs(now.lat - before.lat) < 0.0005 && Math.abs(now.lng - before.lng) < 0.0005 && Math.abs(now.zoom - before.zoom) < 0.15 ? "identique" : JSON.stringify(now);
  }).toBe("identique");
}

export async function openMap(page: Page) {
  await page.goto("/fr/carte");
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
}

export async function importTrack(page: Page, name: string) {
  await page.locator('input[type="file"]').first().setInputFiles(fixture(name));
}

/** Les boutons radio recouvrent leur libellé : cocher le bouton revient à toucher l'option à l'écran. */
export async function choose(page: Page, group: string, label: string) {
  await page.getByRole("group", { name: group }).getByRole("radio", { name: label }).check();
}

/** Vrai si le centre de l'élément n'est recouvert par rien d'autre. */
export const isUncovered = (locator: Locator) =>
  locator.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return !!hit && (element === hit || element.contains(hit));
  });

/** Milieu de la partie de carte que ni l'en-tête ni le panneau ne recouvrent. */
export const visibleCenter = (page: Page) =>
  page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const map = box(".map-area");
    const header = box(".site-header");
    const panel = box(".panel");
    const sheet = panel.width >= map.width * 0.9;
    const left = sheet ? map.left : Math.max(map.left, panel.right);
    const bottom = sheet ? panel.top : map.bottom;
    return { x: (left + map.right) / 2, y: (header.bottom + bottom) / 2 };
  });

/**
 * Passe la souris (ou le doigt) au milieu de la partie visible jusqu'à ce que la trace de `ligne-fictive.gpx`
 * réponde. On attend d'abord que la caméra soit posée : un appui pendant son déplacement l'arrêterait en route.
 */
export async function pointAtVisibleCenter(page: Page, touch = false) {
  await expect(center(page)).toContainText("45.9275, 6.8750", { timeout: 30_000 });
  await expect(async () => {
    const { x, y } = await visibleCenter(page);
    if (touch) await page.touchscreen.tap(x, y);
    else {
      await page.mouse.move(x, y - 40);
      await page.mouse.move(x, y, { steps: 4 });
    }
    await expect(page.getByTestId("profile-readout")).toContainText("altitude", { timeout: 800 });
  }).toPass({ timeout: 15_000 });
}

/** Décalage de la page : la carte doit rester en place, seul le panneau défile. */
export const shift = (page: Page) =>
  page.evaluate(() => {
    const explorer = document.querySelector(".explorer")!;
    return { explorer: explorer.scrollTop, extra: explorer.scrollHeight - explorer.clientHeight, window: window.scrollY };
  });
