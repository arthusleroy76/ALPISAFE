import { readFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";
import type { Page } from "@playwright/test";
import { massifById, parseBra } from "../../src/features/meteo-avalanches/avalanches/logique/bra";
import { seed, stored } from "./carnet-support";
import { expect, test } from "./support";

/** Versant fictif au format Terrarium, qui monte vers l'est : environ 35°, tourné vers l'ouest. */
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

const HOUR = 3_600_000;
const day = (offset = 0) => {
  const date = new Date(Date.now() + offset * 24 * HOUR);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
/** Traces fictives en ligne droite vers le nord : près de Zermatt, ou dans Belledonne. */
const gpx = (lat: number, lon: number) => `<?xml version="1.0"?><gpx version="1.1" creator="tests" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="${lat}" lon="${lon}"><ele>2000</ele></trkpt><trkpt lat="${lat + 0.012}" lon="${lon}"><ele>2300</ele></trkpt></trkseg></trk></gpx>`;
const SWISS = gpx(45.995, 7.75);
const FRENCH = gpx(45.17, 5.99);

const steps = (page: Page) => page.getByRole("navigation", { name: "Étapes de la préparation" });
const block = (page: Page) => page.getByRole("region", { name: "Le terrain de ta trace" });
const drawn = (page: Page) => page.locator(".prep-mini-map .prep-map");
const card = (page: Page) => page.locator(".prep-mini-map");
const LEGEND = "Le trait élargi marque, sous ta trace, les portions à environ 25° ou plus";

/** `north` : latitude où s'arrête le bulletin suisse. */
async function bulletin(page: Page, problem: Record<string, unknown>, north = 47) {
  const now = Date.now();
  await page.route("**/api/avalanche/ch", (route) => route.fulfill({ json: { status: "ok", receivedAt: now, bulletins: [{
    id: "fictif", publishedAt: now - 48 * HOUR, validFrom: now - 48 * HOUR, validTo: now + 48 * HOUR, nextUpdate: null,
    regions: ["Région fictive"], ratings: [], problems: [{ label: "Neige soufflée", period: "all_day", text: "", ...problem }],
    rings: [[[[6, 45], [9, 45], [9, north], [6, north], [6, 45]]]],
  }] } }));
  await page.route("**/api/avalanche/euregio", (route) => route.fulfill({ json: { status: "ok", receivedAt: now, bulletins: [] } }));
}
const WEST = { elevation: "au-dessus de 500 m", elevationRange: { lower: 500, upper: null, treeline: false }, aspects: ["O"] };

async function toConditions(page: Page, trace = SWISS) {
  await page.route("https://tiles.mapterhorn.com/**", (route) => route.fulfill({ headers: { "access-control-allow-origin": "*" }, contentType: "image/png", body: slopeTile() }));
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles({ name: "fictive.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(trace) });
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.getByLabel("Jour de la sortie").fill(day());
  await steps(page).getByRole("link", { name: /^Conditions/ }).click();
  await expect(block(page)).toBeVisible();
}
const read = async (page: Page) => {
  await block(page).getByRole("button", { name: /Lire le terrain|Relire le terrain/ }).click();
  await expect(block(page)).toContainText("Face au bulletin");
};

test("portions élargies et légende après la lecture ; carte masquée, autre étape ou autre date : rien", async ({ page }) => {
  await bulletin(page, WEST);
  await toConditions(page);
  await expect(drawn(page)).not.toHaveAttribute("data-bulletin-match");
  await expect(card(page)).not.toContainText("trait élargi");
  await read(page);
  await expect(drawn(page)).toHaveAttribute("data-bulletin-match", "1");
  await expect(card(page)).toContainText(LEGEND);
  await expect(card(page)).toContainText("Un trait non élargi ne veut pas dire sans danger");
  await expect(card(page)).toContainText(/Comparaison faite .+ : un bulletin paru ou mis à jour depuis n’y est pas\./);
  await expect(card(page)).not.toContainText("Non comparé à un bulletin");
  await expect(card(page).getByRole("link", { name: "« Terrain de ta trace »" })).toHaveCount(0);
  await expect(block(page)).toContainText("Portions à environ 25° ou plus dont l’orientation et l’altitude sont celles que cite ce bulletin");

  await card(page).getByRole("button", { name: "Masquer la carte" }).click();
  await expect(card(page).getByText(LEGEND)).toBeHidden();
  await card(page).getByRole("button", { name: "Afficher la carte" }).click();

  await steps(page).getByRole("link", { name: /^Organisation/ }).click();
  await expect(page.locator(".prep-map:visible").first()).toBeVisible();
  await expect(page.locator(".prep-map[data-bulletin-match]:visible")).toHaveCount(0);

  await page.goto(page.url().replace("/fr/preparer/organisation", "/fr/preparer"));
  await page.getByLabel("Jour de la sortie").fill(day(1));
  await steps(page).getByRole("link", { name: /^Conditions/ }).click();
  await expect(block(page)).toContainText("Relis le terrain");
  await expect(drawn(page)).not.toHaveAttribute("data-bulletin-match");
  await expect(card(page)).not.toContainText("trait élargi");
});

test("autre trace : le trait élargi part avec l'ancienne", async ({ page }) => {
  await bulletin(page, WEST);
  await toConditions(page);
  await read(page);
  await expect(drawn(page)).toHaveAttribute("data-bulletin-match", "1");
  await steps(page).getByRole("link", { name: /^Lieu/ }).click();
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByLabel("Fichier .gpx").setInputFiles({ name: "autre.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx(46.02, 7.75)) });
  await expect(page.getByText("autre.gpx")).toBeVisible();
  await steps(page).getByRole("link", { name: /^Conditions/ }).click();
  await expect(block(page)).toContainText("La trace a changé");
  await expect(drawn(page)).not.toHaveAttribute("data-bulletin-match");
  await expect(card(page)).not.toContainText("trait élargi");
});

test("aucune portion : la carte et le bloc le disent, sans parler d'absence de danger", async ({ page }) => {
  await bulletin(page, { ...WEST, aspects: ["NE"] });
  await toConditions(page);
  await read(page);
  await expect(card(page)).toContainText("Aucune portion élargie pour ce bulletin. Ce n’est pas une absence de danger.");
  await expect(card(page)).not.toContainText(LEGEND);
  await expect(drawn(page)).toHaveAttribute("data-bulletin-match", "0");
  await expect(block(page)).toContainText("Aucun point comparé ne réunit une pente d’environ 25° ou plus, une orientation citée et une altitude citée.");
});

test("part non comparée et limite de la forêt : dites sous la carte, avec un renvoi au bloc", async ({ page }) => {
  await bulletin(page, { elevation: "au-dessus de la limite de la forêt", elevationRange: { lower: null, upper: null, treeline: true }, aspects: ["O"] }, 46);
  await toConditions(page);
  await read(page);
  await expect(card(page)).toContainText(/Non comparé à un bulletin sur .+ : l’absence de trait élargi n’y dit rien\./);
  await expect(block(page)).toContainText("des portions qu’il vise peuvent manquer ici et sur la carte.");
  // Carte agrandie : le bloc est inaccessible, son nom reste écrit sans lien, et la carte garde la place.
  await card(page).getByRole("button", { name: "Agrandir la carte" }).click();
  await expect(card(page)).toContainText("« Terrain de ta trace »");
  await expect(card(page).getByRole("link", { name: "« Terrain de ta trace »" })).toHaveCount(0);
  expect((await drawn(page).boundingBox())!.height).toBeGreaterThan(page.viewportSize()!.height / 2);
  await card(page).getByRole("button", { name: "Réduire la carte" }).click();
  await card(page).getByRole("link", { name: "« Terrain de ta trace »" }).click();
  await expect(block(page).getByRole("heading", { name: "Le terrain de ta trace" })).toBeInViewport();
});

/** Réécrit la comparaison gardée, comme le ferait une liste coupée ou une copie abîmée, puis revient sur l'étape. */
async function rewrite(page: Page, change: { portions?: unknown[]; portionsTotal: number }) {
  const url = page.url();
  const [outing] = (await stored(page)) as unknown as Array<{ prep: { relief: { bulletin: Record<string, unknown> } } }>;
  Object.assign(outing.prep.relief.bulletin, change);
  await seed(page, [outing]);
  await page.goto(url);
  await expect(block(page)).toContainText("Face au bulletin");
}

test("liste coupée : la carte dit combien de portions plus loin ne sont pas dessinées", async ({ page }) => {
  await bulletin(page, WEST);
  await toConditions(page);
  await read(page);
  await expect(card(page)).not.toContainText("plus loin sur ta trace");
  await rewrite(page, { portionsTotal: 3 });
  await expect(card(page)).toContainText("2 autres portions citées, plus loin sur ta trace, ne sont pas dessinées.");
});

test("copie abîmée, portions illisibles : jamais « aucune portion »", async ({ page }) => {
  await bulletin(page, WEST);
  await toConditions(page);
  await read(page);
  await rewrite(page, { portions: [{ fromM: "x" }], portionsTotal: 3 });
  await expect(block(page)).toContainText("Liste coupée : 3 portions ne sont pas gardées avec la sortie.");
  await expect(block(page)).not.toContainText("Aucun point comparé");
  await expect(drawn(page)).toHaveAttribute("data-bulletin-match", "0");
  await expect(card(page)).not.toContainText(/Aucune portion élargie|trait élargi|Comparaison faite/);
});

test("carte agrandie sur écran bas : la carte garde la moitié de la hauteur", async ({ page }) => {
  await bulletin(page, WEST, 46);
  await toConditions(page);
  await read(page);
  // La légende la plus longue : portions non dessinées, part non comparée et renvoi au bloc.
  await rewrite(page, { portionsTotal: 3 });
  await page.setViewportSize({ width: 667, height: 375 });
  await card(page).getByRole("button", { name: "Agrandir la carte" }).click();
  expect((await drawn(page).boundingBox())!.height).toBeGreaterThanOrEqual(375 / 2);
  await card(page).getByText("Comparaison faite").scrollIntoViewIfNeeded();
  await expect(card(page).getByText("Comparaison faite")).toBeInViewport();
});

test("bulletin français : l'altitude retenue est dite dans le bloc", async ({ page }) => {
  const now = Date.now();
  await page.route("**/api/avalanche/fr**", (route) => {
    const massif = massifById(Number(new URL(route.request().url()).searchParams.get("massif")))!;
    const bra = parseBra(readFileSync("tests/fixtures/bra-belledonne.xml", "utf8"))!;
    return route.fulfill({ json: { status: "ok", receivedAt: now, bulletin: { ...bra, massifId: massif.id, massif: massif.name, publishedAt: now - 48 * HOUR, writtenAt: now - 48 * HOUR, validTo: now + 48 * HOUR } } });
  });
  await toConditions(page, FRENCH);
  await read(page);
  await expect(block(page)).toContainText("Bulletin français : l’altitude retenue est celle de son degré le plus élevé, pas une altitude propre aux pentes citées.");
  await expect(card(page).getByRole("link", { name: "« Terrain de ta trace »" })).toBeVisible();
});
