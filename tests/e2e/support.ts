import { readFileSync } from "node:fs";
import path from "node:path";
import { test as base, expect, type Page } from "@playwright/test";

export const fixture = (name: string) => path.join(__dirname, "..", "fixtures", name);
const demTile = readFileSync(fixture("network/dem-1500m.webp"));
const ignTile = readFileSync(fixture("network/tuile-ign.png"));

export type Network = { requests: Array<{ method: string; url: string }>; down: Set<"ign" | "terrain">; unexpected: string[] };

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
            return route.fulfill({ headers, json: { tilejson: "3.0.0", tiles: ["https://tiles.openfreemap.org/planet/test/{z}/{x}/{y}.pbf"], maxzoom: 14, attribution: "OpenFreeMap © OpenStreetMap" } });
          }
          return route.fulfill({ headers, body: Buffer.alloc(0), contentType: "application/x-protobuf" });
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
