import type { Page } from "@playwright/test";
import sharp from "sharp";
import { tilePosition } from "../../src/features/carte/relief/dem";
import { expect, explorer, importTrack, info, openMap, test } from "./support";

const SLOPE = Math.tan((40 * Math.PI) / 180);

/**
 * Relief inventé, au format Terrarium : un versant plan à 40° qui regarde l'ouest. L'altitude vaut 2 200 m sous la trace
 * de la fixture (longitude 6,0), quelle que soit la tuile demandée.
 */
async function slopedTile(url: string) {
  const [z, x] = new URL(url).pathname.replace(/\.\w+$/, "").split("/").slice(-3).map(Number);
  const metersPerPixel = (40_075_017 * Math.cos((45 * Math.PI) / 180)) / (512 * 2 ** z);
  const trackPx = tilePosition(45, 6, z).x === x ? tilePosition(45, 6, z).px : 256;
  const pixels = Buffer.alloc(512 * 512 * 3);
  for (let row = 0; row < 512; row += 1) {
    for (let col = 0; col < 512; col += 1) {
      const value = Math.max(0, 2200 + (col - trackPx) * metersPerPixel * SLOPE) + 32768;
      const at = (row * 512 + col) * 3;
      pixels[at] = Math.floor(value / 256);
      pixels[at + 1] = Math.floor(value % 256);
      pixels[at + 2] = Math.floor((value % 1) * 256);
    }
  }
  return sharp(pixels, { raw: { width: 512, height: 512, channels: 3 } }).png().toBuffer();
}

/** Bulletin inventé, publié il y a deux heures, dont la zone couvre la trace de la fixture (longitude 6,0, latitude 45,0). */
function bulletinOver(problem: Record<string, unknown>) {
  const hour = 3_600_000;
  const now = Date.now();
  return {
    status: "ok", receivedAt: now,
    bulletins: [{
      id: "fictif-croise", publishedAt: now - 2 * hour, validFrom: now - 2 * hour, validTo: now + 22 * hour, nextUpdate: null,
      regions: ["Région fictive du croisement"], ratings: [{ level: 3, word: "marqué", subdivision: "", period: "all_day" }],
      problems: [{ label: "Neige soufflée", period: "all_day", text: "Texte fictif.", ...problem }],
      rings: [[[[5, 44], [7, 44], [7, 46], [5, 46], [5, 44]]]],
    }],
  };
}

async function prepare(page: Page, problem?: Record<string, unknown>) {
  await page.route("https://tiles.mapterhorn.com/**", async (route) => route.fulfill({ body: await slopedTile(route.request().url()), contentType: "image/png", headers: { "access-control-allow-origin": "*" } }));
  if (problem) await page.route("**/api/avalanche/ch", (route) => route.fulfill({ json: bulletinOver(problem) }));
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("button", { name: "Orientations et altitudes citées par le bulletin" }).click();
}
const crossing = (page: Page) => page.getByTestId("bulletin-crossing");
const run = (page: Page) => crossing(page).getByRole("button", { name: "Croiser la trace avec le bulletin" });

test("orientation et altitude citées : portions en évidence, avec date, source et limite, sans verdict", async ({ page, network }) => {
  await prepare(page, { elevation: "au-dessus de 2000 m", elevationRange: { lower: 2000, upper: null, treeline: false }, aspects: ["O", "NO"] });
  const asked = () => network.requests.filter((r) => r.url.includes("/api/avalanche")).length;
  await page.waitForTimeout(400);
  expect(asked()).toBe(0);
  await run(page).click();
  await expect(crossing(page)).toContainText("Orientations et altitudes citées par le bulletin (publié le");
  await expect(crossing(page)).toContainText("source SLF (Suisse)");
  await expect(crossing(page)).toContainText("portion");
  await expect(crossing(page)).toContainText("Neige soufflée");
  await expect(crossing(page)).toContainText("maille d’environ");
  await expect(crossing(page)).toContainText("le bulletin décrit une région, pas ta pente. Relis le bulletin.");
  await expect(crossing(page)).not.toContainText(/Degré|sûr|feu vert|danger élevé/);
  await crossing(page).getByRole("button", { name: "Retirer de la carte" }).click();
  await expect(crossing(page)).not.toContainText("Neige soufflée");
});

test("altitude hors des bornes citées : aucune portion, et ce n'est pas dit « sans danger »", async ({ page }) => {
  await prepare(page, { elevation: "au-dessus de 2600 m", elevationRange: { lower: 2600, upper: null, treeline: false }, aspects: ["O"] });
  await run(page).click();
  await expect(crossing(page)).toContainText("Aucune portion de ta trace");
  await expect(crossing(page)).toContainText("Ce n’est pas une absence de danger");
});

test("orientation non citée : aucune portion", async ({ page }) => {
  await prepare(page, { elevation: "au-dessus de 2000 m", elevationRange: { lower: 2000, upper: null, treeline: false }, aspects: ["NE", "N"] });
  await run(page).click();
  await expect(crossing(page)).toContainText("Aucune portion de ta trace");
});

test("bulletin sans orientation : le dit", async ({ page }) => {
  await prepare(page, { elevation: null, aspects: [] });
  await run(page).click();
  await expect(crossing(page)).toContainText("ne cite aucune orientation");
});

test("aucun bulletin sur la zone de la trace : rien n'est mis en évidence, et c'est dit", async ({ page }) => {
  await prepare(page);
  await run(page).click();
  await expect(crossing(page)).toContainText("Aucun bulletin en cours ne couvre cette trace");
});

test("le choix du massif a la taille des autres champs, et son aide reste courte avant le bouton", async ({ page }) => {
  await prepare(page);
  const select = crossing(page).getByRole("combobox", { name: "Massif français (bulletin de Météo-France)", exact: true });
  await expect(select).toBeVisible();
  const label = crossing(page).getByText("Massif français (bulletin de Météo-France)", { exact: true });
  expect(await label.evaluate((el) => getComputedStyle(el).fontSize)).toBe("13.12px");
  await expect(crossing(page)).toContainText("hors de ce massif, le croisement n’a pas de sens");
  await expect(crossing(page).getByText("Seul le numéro du massif part", { exact: false })).toBeHidden();
  await info(crossing(page)).click();
  await expect(crossing(page).getByText("Seul le numéro du massif part", { exact: false })).toBeVisible();
});

test("SLF en échec : la source est nommée, pas dite sans bulletin, et « Réessayer » la redemande", async ({ page, network }) => {
  network.down.add("avalanche");
  await prepare(page);
  await run(page).click();
  await expect(crossing(page)).toContainText("Sans réponse : SLF (Suisse).");
  await expect(crossing(page)).toContainText("Lu : Euregio (Tyrol, Haut-Adige, Trentin) et Carinthie.");
  await expect(crossing(page)).not.toContainText("ne couvre cette trace");
  await expect(crossing(page)).not.toContainText(/sûr|feu vert/);
  // « Réessayer » s'aligne sur le bord des autres boutons, sans retrait.
  const retry = crossing(page).getByRole("button", { name: "Réessayer" });
  expect((await retry.boundingBox())!.x).toBeCloseTo((await crossing(page).getByText("Sans réponse : SLF (Suisse).").boundingBox())!.x, 0);
  network.down.delete("avalanche");
  await retry.click();
  await expect(crossing(page)).toContainText("Aucun bulletin en cours ne couvre cette trace");
  await expect(crossing(page)).not.toContainText("Sans réponse");
});

test("Euregio en échec, SLF lu : les portions du SLF s'affichent et l'Euregio est nommé", async ({ page, network }) => {
  network.down.add("euregio");
  await prepare(page, { elevation: "au-dessus de 2000 m", elevationRange: { lower: 2000, upper: null, treeline: false }, aspects: ["O"] });
  await run(page).click();
  await expect(crossing(page)).toContainText("Neige soufflée");
  await expect(crossing(page)).toContainText("Sans réponse : Euregio (Tyrol, Haut-Adige, Trentin) et Carinthie.");
  await crossing(page).getByRole("button", { name: "Retirer de la carte" }).click();
  await expect(crossing(page)).not.toContainText("Sans réponse");
});

test("Météo-France en échec et les autres aussi : les trois sont nommés, rien n'est dit lu", async ({ page, network }) => {
  network.down.add("avalanche").add("euregio").add("bra");
  await prepare(page);
  await crossing(page).getByRole("combobox").selectOption({ label: "Belledonne" });
  await run(page).click();
  await expect(crossing(page)).toContainText("Sans réponse : SLF (Suisse), Euregio (Tyrol, Haut-Adige, Trentin) et Carinthie, Météo-France.");
  await expect(crossing(page)).toContainText("Lu : aucune source.");
  await expect(crossing(page)).not.toContainText("ne couvre cette trace");
});

/** Trace fictive en Lombardie. */
const LOMBARDY = `<?xml version="1.0"?><gpx version="1.1" creator="tests" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="46.3000" lon="10.3000"><ele>2000</ele></trkpt><trkpt lat="46.3090" lon="10.3000"><ele>2300</ele></trkpt></trkseg></trk></gpx>`;

test("trace en Lombardie : AINEVA est croisé ; sans réponse, il est nommé à part", async ({ page, network }) => {
  network.down.add("italie-aran");
  // Les faux bulletins suisse et de l'Euregio couvrent aussi la trace : vidés pour ne lire que le cas d'AINEVA.
  await page.route(/\/api\/avalanche\/(ch|euregio)$/, (route) => route.fulfill({ json: { status: "ok", receivedAt: Date.now(), bulletins: [] } }));
  await openMap(page);
  await page.locator('input[type="file"]').first().setInputFiles({ name: "lombardie.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(LOMBARDY) });
  await page.getByRole("button", { name: "Orientations et altitudes citées par le bulletin" }).click();
  await run(page).click();
  await expect(crossing(page)).toContainText("Sans réponse : AINEVA (ARPA Lombardia, CC BY 4.0).");
  network.down.delete("italie-aran");
  await crossing(page).getByRole("button", { name: "Réessayer" }).click();
  await expect(crossing(page)).toContainText("Aucun bulletin en cours ne couvre cette trace");
  // Le SLF et l'Euregio sont demandés pour toute trace : les nommer ici n'apprendrait rien.
  await expect(crossing(page)).toContainText("Sans bulletin en cours sur ta trace : AINEVA (ARPA Lombardia, CC BY 4.0).");
  await expect(crossing(page)).not.toContainText("Sans réponse");
  expect(network.requests.filter((r) => r.url.endsWith("/api/avalanche/it?region=IT-25"))).toHaveLength(2);
  expect(network.requests.some((r) => r.url.includes("/api/avalanche/aran"))).toBe(false);
});

test("trace changée pendant le croisement : les portions de l'ancienne ne sont pas dessinées", async ({ page }) => {
  await prepare(page, { elevation: "au-dessus de 2000 m", elevationRange: { lower: 2000, upper: null, treeline: false }, aspects: ["O", "NO"] });
  await run(page).click();
  await expect(explorer(page)).toHaveAttribute("data-bulletin-match", /\d/);
  await crossing(page).getByRole("button", { name: "Retirer de la carte" }).click();
  await expect(explorer(page)).not.toHaveAttribute("data-bulletin-match");

  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  // Les bulletins du SLF et de l'Euregio sont gardés : celui de Météo-France est redemandé à chaque croisement.
  await page.route("**/api/avalanche/fr**", async (route) => {
    await held;
    await route.fulfill({ json: { status: "none" } });
  });
  await crossing(page).getByRole("combobox").selectOption({ label: "Belledonne" });
  const sent = page.waitForRequest("**/api/avalanche/fr**");
  await run(page).click();
  await sent;
  await page.locator('input[type="file"]').first().setInputFiles({ name: "autre.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(LOMBARDY) });
  await expect(crossing(page)).not.toContainText("Croisement en cours");
  release();
  await page.waitForTimeout(3000);
  await expect(explorer(page)).not.toHaveAttribute("data-bulletin-match");
});
