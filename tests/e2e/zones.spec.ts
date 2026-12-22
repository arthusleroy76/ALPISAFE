import { expect, openMap, test } from "./support";

type Page = import("@playwright/test").Page;

// Ces parcours interceptent les services eux-mêmes : un service worker les contournerait.
test.use({ serviceWorkers: "block" });

const square = (lng: number, lat: number) => ({
  type: "MultiPolygon",
  coordinates: [[[[lng - 0.005, lat - 0.005], [lng + 0.005, lat - 0.005], [lng + 0.005, lat + 0.005], [lng - 0.005, lat + 0.005], [lng - 0.005, lat - 0.005]]]],
});
const swiss = (id: number, name: string, kanton: string, lng: number, lat: number) => ({
  featureId: id, geometry: square(lng, lat),
  properties: { wrz_name: name, kanton, schutzs_fr: "contraignant", best_fr: "Interdiction fictive.", schutzzeit: "10.01. - 31.07.", url_kanton: null },
});
const french = (code: string, nom: string, idLocal: string, lng: number, lat: number) => ({
  id: code, geometry: square(lng, lat), properties: { id_mnhn: code, id_local: idLocal, nom, url: `https://inpn.mnhn.fr/espace/protege/${code}` },
});

/** Une trace inventée à la frontière : les deux services sont interrogés. */
const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Trace fictive frontière</name><trkseg>
<trkpt lat="46.00123" lon="6.90123"/><trkpt lat="46.04" lon="6.95"/></trkseg></trk></gpx>`;

async function services(page: Page, down: Set<string> = new Set(), swissZones?: unknown[]) {
  const asked: string[] = [];
  const headers = { "access-control-allow-origin": "*" };
  await page.route("https://api3.geo.admin.ch/**", (route) => {
    asked.push(decodeURIComponent(route.request().url()));
    if (down.has("ch")) return route.fulfill({ headers, status: 500, json: {} });
    return route.fulfill({ headers, json: { results: swissZones ?? [
      swiss(1, "Tranquillité Fictive", "VS", 6.95, 46.04),
      swiss(2, "Zone Vaudoise Fictive", "VD", 6.95, 46.04),
      swiss(3, "Zone Éloignée Fictive", "VS", 6.87, 46.04),
    ] } });
  });
  await page.route("https://apicarto.ign.fr/**", (route) => {
    const url = route.request().url();
    asked.push(decodeURIComponent(url));
    const features = url.includes("/nature/rnn") ? [french("FR3600999", "Réserve Fictive", "x", 6.90123, 46.00123)]
      : url.includes("/nature/pn") ? [french("FR3400999", "Parc Fictif [Aire D'Adhésion]", "AA_X", 6.90123, 46.00123)] : [];
    return route.fulfill({ headers, json: { type: "FeatureCollection", features } });
  });
  return asked;
}

async function loadTrace(page: Page) {
  await openMap(page);
  await page.locator('input[type="file"]').first().setInputFiles({ name: "frontiere.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(GPX) });
  await page.getByRole("button", { name: "Zones protégées sur la trace" }).click();
  return page.getByRole("region", { name: "Zones protégées sur la trace" });
}

test("rien ne part sans geste, puis zones touchées avec leurs limites et repère sur la carte", async ({ page }) => {
  const asked = await services(page);
  const zones = await loadTrace(page);
  await expect(zones).toContainText("le rectangle qui entoure ta trace");
  expect(asked).toEqual([]);

  await zones.getByRole("button", { name: "Chercher les zones" }).click();
  const items = zones.getByRole("list", { name: "Zones traversées ou touchées" }).getByRole("listitem");
  await expect(items).toHaveCount(2);
  await expect(items.first()).toContainText("Réserve Fictive");
  await expect(items.first()).toContainText("Réserve naturelle nationale");
  await expect(items.first()).toContainText("Règle : non fournie par la source");
  await expect(items.first().getByRole("link", { name: "Fiche et réglementation" })).toHaveAttribute("href", "https://inpn.mnhn.fr/espace/protege/FR3600999");
  await expect(items.nth(1)).toContainText("Tranquillité Fictive");
  await expect(items.nth(1)).toContainText("Statut : contraignant");
  await expect(items.nth(1)).toContainText("Règle : Interdiction fictive.");
  await expect(items.nth(1)).toContainText("Période déclarée : 10.01. - 31.07.");
  for (const hidden of ["Zone Vaudoise", "Zone Éloignée", "Aire D'Adhésion"]) await expect(zones).not.toContainText(hidden);
  for (const words of [/ne veut pas dire aucune restriction/, /biotope/, /escalade/, /chasse/, /arrêtés communaux/, /Italie, Autriche/, /Vaud, Nidwald, Obwald et Saint-Gall/, /Demandé le \d{2}\/\d{2} à/]) await expect(zones).toContainText(words);
  expect((await zones.innerText()).toLowerCase()).not.toMatch(/\bsûr\b|autorisé/);
  expect(asked).toHaveLength(4);
  expect(asked.join(" ")).not.toContain("6.90123");

  await items.first().getByRole("button", { name: "Voir Réserve Fictive sur la carte" }).click();
  await expect(page.locator(".place-marker")).toContainText("Réserve Fictive");
  await zones.getByRole("button", { name: "Retirer le repère de la zone" }).click();
  await expect(page.locator(".place-marker")).toHaveCount(0);
});

test("une source en échec est dite, jamais lue comme « aucune zone »", async ({ page }) => {
  await services(page, new Set(["ch"]));
  const zones = await loadTrace(page);
  await zones.getByRole("button", { name: "Chercher les zones" }).click();
  await expect(zones.getByRole("alert")).toContainText("Suisse : la source n’a pas répondu");
  await expect(zones.getByRole("list", { name: "Zones traversées ou touchées" }).getByRole("listitem")).toHaveCount(1);
});

test("une zone d'un canton non affiché est signalée sans détail, jamais « aucune zone »", async ({ page }) => {
  await services(page, new Set(), [swiss(2, "Zone Vaudoise Fictive", "VD", 6.95, 46.04)]);
  const zones = await loadTrace(page);
  await page.route("https://apicarto.ign.fr/**", (route) => route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { features: [] } }));
  await zones.getByRole("button", { name: "Chercher les zones" }).click();
  await expect(zones.getByRole("alert")).toContainText("une zone d’un canton non affiché est touchée, ouvre la carte officielle");
  await expect(zones).not.toContainText("Aucune zone trouvée dans");
  await expect(zones).not.toContainText("Zone Vaudoise");
  await expect(zones.getByRole("link", { name: "Carte officielle suisse des zones de tranquillité" })).toBeVisible();
});

test("au clavier sur téléphone, et la réponse disparaît avec une autre trace", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await services(page);
  const zones = await loadTrace(page);
  await zones.getByRole("button", { name: "Chercher les zones" }).press("Enter");
  await expect(zones.getByRole("list", { name: "Zones traversées ou touchées" })).toBeVisible();
  await page.locator('input[type="file"]').first().setInputFiles({ name: "autre.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(GPX.replace("frontière", "deux")) });
  await expect(page.getByRole("list", { name: "Zones traversées ou touchées" })).toHaveCount(0);
});
