import { crc32, deflateSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./support";

/**
 * Tuile de relief fictive au format Terrarium : monte d'environ 9 m par pixel vers l'est, soit à peu près 35°
 * à la latitude de la trace. PNG écrit à la main, sans dépendance.
 */
function slopeTile() {
  const size = 512;
  const row = Buffer.alloc(1 + size * 3);
  for (let x = 0; x < size; x++) {
    const value = 1000 + x * 9 + 32768;
    row[1 + x * 3] = Math.floor(value / 256);
    row[2 + x * 3] = value % 256;
  }
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const [length, crc] = [Buffer.alloc(4), Buffer.alloc(4)];
    length.writeUInt32BE(data.length);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", deflateSync(Buffer.concat(Array(size).fill(row)))), chunk("IEND", Buffer.alloc(0))]);
}

/** Contour fictif posé en travers de `ligne-fictive.gpx` (45,92 à 45,935 N sur 6,875 E). */
const glacier = {
  type: "Feature",
  properties: { cleabs: "FICTIF1", nature: "Glacier, névé", cpx_toponyme_de_plan_d_eau: "Glacier fictif", date_modification: "2024-06-05T00:00:00Z" },
  geometry: { type: "Polygon", coordinates: [[[6.87, 45.925], [6.88, 45.925], [6.88, 45.929], [6.87, 45.929], [6.87, 45.925]]] },
};

async function mockGlaciers(page: Page, answer: "ok" | "down" | "truncated") {
  const asked: URL[] = [];
  await page.route("https://data.geopf.fr/wfs/ows**", (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("TYPENAMES") !== "BDTOPO_V3:surface_hydrographique") return route.fallback();
    asked.push(url);
    const headers = { "access-control-allow-origin": "*" };
    if (answer === "down") return route.fulfill({ headers, status: 502, body: "" });
    return route.fulfill({ headers, json: { type: "FeatureCollection", features: [glacier], numberMatched: answer === "truncated" ? 90_000 : 1, numberReturned: 1 } });
  });
  return asked;
}

const day = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const steps = (page: Page) => page.getByRole("navigation", { name: "Étapes de la préparation" });
const block = (page: Page) => page.getByRole("region", { name: "Le terrain de ta trace" });
const readButton = (page: Page) => block(page).getByRole("button", { name: /Lire le terrain|Relire le terrain/ });

async function toConditions(page: Page, { dated = true } = {}) {
  await page.route("https://tiles.mapterhorn.com/**", (route) => route.fulfill({ headers: { "access-control-allow-origin": "*" }, contentType: "image/png", body: slopeTile() }));
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/ligne-fictive.gpx");
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
  if (dated) {
    await page.getByRole("radio", { name: "Une date" }).check();
    await page.getByLabel("Jour de la sortie").fill(day());
  }
  await steps(page).getByRole("link", { name: /^Conditions/ }).click();
  await expect(block(page)).toBeVisible();
}

test("portions raides, glacier et bulletin lus au clic, gardés avec la sortie et résumés dans Relire", async ({ page, network }) => {
  const asked = await mockGlaciers(page, "ok");
  await toConditions(page);
  expect(asked).toEqual([]);
  await readButton(page).click();

  await expect(block(page)).toContainText("1 portion à 30° ou plus");
  await expect(block(page)).toContainText(/jusqu’à environ 3\d°, versant ouest/);
  await expect(block(page)).toContainText("Les pentes au-dessus et autour ne sont pas comptées. Une avalanche peut venir de plus haut.");
  await expect(block(page)).toContainText(/Ta trace traverse un contour de glacier ou de névé, Glacier fictif \(IGN, BD TOPO®, fiche modifiée en 2024, année du relevé non publiée\) : km \d,\d\d à \d,\d\d, \d+\s?m au total\./);
  await expect(block(page)).toContainText("Face au bulletin");
  // Le rectangle arrondi part, pas la trace.
  expect(asked[0].searchParams.get("CQL_FILTER")).toContain("BBOX(geometrie,6.87,45.92,6.88,45.94,'CRS:84')");
  expect(network.unexpected).toEqual([]);

  // Sans attendre : le résultat d'un clic est gardé tout de suite.
  await page.reload();
  await expect(block(page)).toContainText("Glacier fictif");
  const results = await new AxeBuilder({ page }).include(".prep-track-terrain").analyze();
  expect(results.violations).toEqual([]);
  await steps(page).getByRole("link", { name: /^Relire/ }).click();
  const filled = page.getByRole("region", { name: "Renseigné" });
  await expect(filled).toContainText("1 portion à 30° ou plus");
  await expect(filled).toContainText("Contour de glacier ou de névé traversé : Glacier fictif (IGN, BD TOPO®, fiche modifiée en 2024, année du relevé non publiée).");
});

test("IGN en panne : dit que les contours ne sont pas lus, les pentes restent", async ({ page }) => {
  await mockGlaciers(page, "down");
  await toConditions(page);
  await readButton(page).click();
  await expect(block(page)).toContainText("Contours pas lus : IGN, BD TOPO® n’a pas répondu.");
  await expect(block(page)).not.toContainText("Aucun contour de glacier lu");
  await expect(block(page)).toContainText("1 portion à 30° ou plus");
  await steps(page).getByRole("link", { name: /^Relire/ }).click();
  await expect(page.getByRole("region", { name: /À vérifier/ })).toContainText("Contours pas lus : IGN, BD TOPO® n’a pas répondu.");
});

test("réponse de l'IGN tronquée : la liste est dite incomplète", async ({ page }) => {
  await mockGlaciers(page, "truncated");
  await toConditions(page);
  await readButton(page).click();
  await expect(block(page)).toContainText("La réponse de l’IGN est coupée : des glaciers peuvent manquer dans cette liste.");
});

test("sans date, aucun bulletin n'est demandé", async ({ page, network }) => {
  await mockGlaciers(page, "ok");
  await toConditions(page, { dated: false });
  await readButton(page).click();
  await expect(block(page)).toContainText("Aucun jour précis noté : aucun bulletin n’a été demandé.");
  expect(network.requests.filter(({ url }) => url.includes("/api/avalanche/fr"))).toEqual([]);
});

test("sans trace, une phrase et un lien, pas de bouton", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page).toHaveURL(/\?sortie=/);
  await steps(page).getByRole("link", { name: /^Conditions/ }).click();
  await expect(block(page)).toContainText("Cette sortie n’a pas de trace");
  await expect(block(page).getByRole("link", { name: "Ajouter une trace" })).toBeVisible();
  await expect(block(page).getByRole("button")).toHaveCount(0);
});

test("trace qui part hors zone : la zone traversée plus haut est lue, gardée et citée", async ({ page, network }) => {
  await mockGlaciers(page, "ok");
  const now = Date.now();
  const asked: string[] = [];
  await page.route("**/api/avalanche/it**", (route) => {
    asked.push(new URL(route.request().url()).search);
    return route.fulfill({ json: { status: "ok", receivedAt: now, bulletins: [{
      id: "fictif", publishedAt: now - 3_600_000, validFrom: now - 3_600_000, validTo: now + 48 * 3_600_000, nextUpdate: null, regions: ["Zone fictive"],
      attribution: [], ratings: [{ level: 2, word: "limité", subdivision: "", period: "all_day", elevation: "au-dessus de 2000 m" }], problems: [], sections: [],
      rings: [[[[-1, 41], [15, 41], [15, 48], [-1, 48], [-1, 41]]]],
    }] } });
  });
  await page.route("**/api/avalanche/ch", (route) => route.fulfill({ json: { status: "ok", receivedAt: now, bulletins: [] } }));
  await page.route("https://tiles.mapterhorn.com/**", (route) => route.fulfill({ headers: { "access-control-allow-origin": "*" }, contentType: "image/png", body: slopeTile() }));
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="test"><trk><name>Trace fictive</name><trkseg><trkpt lat="46.15" lon="9.87"><ele>300</ele></trkpt><trkpt lat="46.35" lon="9.9"><ele>3000</ele></trkpt></trkseg></trk></gpx>`;
  await page.getByLabel("Fichier .gpx").setInputFiles({ name: "trace-fictive.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx) });
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.getByLabel("Jour de la sortie").fill(day());
  await steps(page).getByRole("link", { name: /^Conditions/ }).click();
  const uncovered = page.getByTestId("bulletin-uncovered");
  await expect(uncovered).toContainText("Ta trace peut entrer dans une zone de bulletin plus loin");
  expect(asked).toEqual([]);

  await readButton(page).click();
  const sentence = "Le départ de ta trace est hors des zones de bulletin. Plus haut, elle traverse : AINEVA, Italie, Zone fictive. Lis le bulletin de chacune.";
  await expect(block(page)).toContainText(sentence);
  await expect(uncovered).toContainText(sentence);
  const zone = block(page).getByTestId("bulletin-zone");
  await expect(zone).toContainText("zone du point haut");
  await expect(zone).toContainText("Degré 2 sur 5 : limité");
  await expect(zone.getByRole("link", { name: "https://bollettini.aineva.it" })).toBeVisible();
  await expect(block(page)).toContainText(/Aucun bulletin branché sur .+ de ta trace/);
  expect(asked).toEqual(["?region=IT-25"]);
  expect(network.unexpected).toEqual([]);
  expect((await new AxeBuilder({ page }).include(".prep-track-terrain").analyze()).violations).toEqual([]);

  await page.reload();
  await expect(block(page).getByTestId("bulletin-zone")).toContainText("Zone fictive");
  await steps(page).getByRole("link", { name: /^Relire/ }).click();
  const kept = page.getByRole("region", { name: "Bulletin d’avalanche" });
  await expect(kept.getByTestId("bulletin-zone")).toContainText("Degré 2 sur 5 : limité");
  await expect(kept).toContainText(sentence);
  await expect(kept).not.toContainText("Aucun bulletin d’avalanche");
});
