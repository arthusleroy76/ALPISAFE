import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { parseC2cRoute } from "../../src/features/itineraires/logique/c2c";
import { seed, stored } from "./carnet-support";
import { expect, fixture, test } from "./support";

const MAIN = readFileSync(fixture("montee-fictive.gpx"), "utf8");
/** La même montée à un kilomètre à l'est : deux traces fictives côte à côte. */
const VARIANT = MAIN.replaceAll('lon="6.0000"', 'lon="6.0130"').replace("montée et descente", "par la combe");
const MAIN_NAME = "Fixture fictive montée et descente";
const VARIANT_NAME = "Fixture fictive par la combe";
const gpxFile = (name: string, text: string) => ({ name, mimeType: "application/gpx+xml", buffer: Buffer.from(text) });

type Kept = { main: { text: string } | null; variant: { text: string; fileName: string; rating?: { grade: string } } | null; nights: string[] };

const outing = (more: object = {}) => ({
  version: 1, id: "v1", savedAt: "2026-12-31T08:00:00.000Z", title: "Sortie fictive", status: "preparation",
  main: { fileName: "montee.gpx", text: MAIN, demo: false },
  prep: { place: { kind: "gpx", name: "Montée fictive", where: "", lat: 45, lng: 6, zoom: 12, source: "gpx", url: null } },
  ...more,
});
const withVariant = (more: object = {}) => outing({ variant: { fileName: "combe.gpx", text: VARIANT }, ...more });

const kept = async (page: Page) => (await stored(page))[0] as unknown as Kept;
/** La variante à une quinzaine de kilomètres : hors de la vue cadrée sur la trace principale. */
const FAR = MAIN.replaceAll('lon="6.0000"', 'lon="6.2000"').replace("montée et descente", "au loin");
/** La même, avec assez de points pour que sa lecture prenne du temps. */
const SLOW = VARIANT.replace("</trkseg>", `${'<trkpt lat="45.0100" lon="6.0130"><ele>1500</ele></trkpt>'.repeat(40_000)}</trkseg>`);
const mini = (page: Page) => page.locator(".prep-mini-map").filter({ visible: true });
const longitude = async (map: Locator) => Number((await map.getAttribute("data-center"))!.split(", ")[1]);
// Next garde la page quittée : sa petite carte reste dans le document.
const map = (page: Page) => page.locator(".prep-map").filter({ visible: true });
const summary = (page: Page) => page.locator("summary").filter({ hasText: /^Variante/ });
const block = (page: Page) => page.locator("details").filter({ has: summary(page) });
const input = (page: Page) => block(page).getByLabel("Comparer avec une variante");
const table = (page: Page) => block(page).getByRole("table");
const swap = (page: Page) => block(page).getByRole("button", { name: "En faire ma trace principale" });
const remove = (page: Page) => block(page).getByRole("button", { name: "Retirer la variante" });

async function organisation(page: Page, saved: object) {
  await seed(page, [saved]);
  await page.goto("/fr/preparer/organisation?sortie=v1");
  await expect(summary(page)).toBeVisible();
}
async function open(page: Page, saved: object) {
  await organisation(page, saved);
  await summary(page).click();
}
/** Répond à chaque question et garde ce qui a été demandé. */
function answering(page: Page, accept: boolean) {
  const asked: string[] = [];
  page.on("dialog", (dialog) => {
    asked.push(dialog.message());
    void (accept ? dialog.accept() : dialog.dismiss());
  });
  return asked;
}
const axe = async (page: Page) => expect((await new AxeBuilder({ page }).include(".prep-kit[open]").analyze()).violations).toEqual([]);

test("sans trace : pas de bloc", async ({ page }) => {
  await seed(page, [outing({ main: null })]);
  await page.goto("/fr/preparer/organisation?sortie=v1");
  await expect(page.getByRole("heading", { name: "Comment s’organise la sortie ?" })).toBeVisible();
  await expect(page.locator(".prep-hutsnotes")).toBeVisible();
  await expect(summary(page)).toHaveCount(0);
});

test("ajouter, comparer, échanger, recharger, revenir, retirer", async ({ page }) => {
  const asked = answering(page, false);
  await organisation(page, outing());
  await expect(summary(page)).toContainText("aucune");
  await expect(map(page).locator("canvas")).toBeVisible({ timeout: 30_000 });
  await expect(map(page)).not.toHaveAttribute("data-variant");

  await summary(page).focus();
  await page.keyboard.press("Enter");
  await input(page).setInputFiles(gpxFile("combe.gpx", VARIANT));
  await expect(block(page).getByRole("status").filter({ hasText: "est posé en variante" })).toBeFocused();
  await expect(summary(page)).toContainText(VARIANT_NAME);
  await expect(table(page).getByRole("row", { name: /Distance/ })).toBeVisible();
  await expect(table(page).getByRole("row", { name: /Arrivée estimée/ })).toHaveCount(0);
  await expect(block(page)).toContainText("AlpiSafe ne classe pas les deux traces");
  await expect(block(page)).not.toContainText("repli plus court");
  await expect(map(page)).toHaveAttribute("data-variant", "1");
  await expect(page.getByText("Trait mixte sur la carte : ta variante.").filter({ visible: true })).toBeVisible();
  await axe(page);

  await swap(page).focus();
  await page.keyboard.press("Enter");
  const said = block(page).getByRole("status").filter({ hasText: "Échange fait" });
  await expect(said).toBeFocused();
  await expect(said).toContainText(VARIANT_NAME);
  await expect(summary(page)).toContainText(MAIN_NAME);
  await expect.poll(async () => (await kept(page)).main?.text).toBe(VARIANT);
  await axe(page);

  await page.reload();
  await summary(page).click();
  await expect(summary(page)).toContainText(MAIN_NAME);
  await swap(page).click();
  await expect.poll(async () => (await kept(page)).main?.text).toBe(MAIN);
  expect((await kept(page)).variant).toEqual({ fileName: "combe.gpx", text: VARIANT });

  await remove(page).click();
  await expect(summary(page)).toContainText("aucune");
  await expect(input(page)).toBeFocused();
  await expect(map(page)).not.toHaveAttribute("data-variant");
  await expect.poll(async () => (await kept(page)).variant).toBeNull();
  expect(asked).toEqual([]);
});

test("changer ou retirer une variante cotée demande avant", async ({ page }) => {
  const rating = { scale: "", grade: "T3", source: "Topo fictif", year: "2025" };
  const asked = answering(page, false);
  await open(page, outing({ variant: { fileName: "combe.gpx", text: VARIANT, rating } }));
  await expect(table(page)).toBeVisible();
  await remove(page).click();
  await input(page).setInputFiles(gpxFile("autre.gpx", MAIN));
  await expect.poll(() => asked.length).toBe(2);
  expect(asked[0]).toContain("Retirer la variante ?");
  expect(asked[1]).toContain("Changer de variante ?");
  expect((await kept(page)).variant).toMatchObject({ fileName: "combe.gpx", rating: { grade: "T3" } });
});

test("fichier illisible : dit, et la variante en place reste ; variante gardée illisible : retirable", async ({ page }) => {
  await open(page, withVariant());
  await expect(table(page)).toBeVisible();
  await input(page).setInputFiles(gpxFile("invalide.gpx", "ceci n'est pas un fichier GPX"));
  await expect(block(page).getByRole("alert")).toBeVisible();
  await expect(table(page)).toBeVisible();
  expect((await kept(page)).variant?.fileName).toBe("combe.gpx");

  await open(page, outing({ variant: { fileName: "abimee.gpx", text: "rien" } }));
  await expect(block(page)).toContainText("La variante gardée (abimee.gpx) ne se lit pas.");
  await expect(input(page)).toBeAttached();
  await axe(page);
  await remove(page).click();
  await expect(summary(page)).toContainText("aucune");
});

test("des nuits placées : l'échange les nomme et attend l'accord", async ({ page }) => {
  const saved = withVariant({
    details: { days: "2" }, dayStarts: ["07:00", "08:00"],
    checkpoints: [{ id: "ajout-1", index: 2, name: "Bivouac fictif", origin: "ajout" }], nights: ["ajout-1"],
  });
  let accept = false;
  const asked: string[] = [];
  page.on("dialog", (dialog) => {
    asked.push(dialog.message());
    void (accept ? dialog.accept() : dialog.dismiss());
  });
  await open(page, saved);
  await swap(page).click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toContain("Bivouac fictif");
  expect((await kept(page)).nights).toEqual(["ajout-1"]);
  accept = true;
  await swap(page).click();
  await expect.poll(async () => (await kept(page)).main?.text).toBe(VARIANT);
  expect((await kept(page)).nights).toEqual([]);
});

test("sortie faite : la comparaison se lit, l'échange n'est pas proposé", async ({ page }) => {
  await open(page, withVariant({ status: "faite", done: { on: "2026-12-30", note: "" } }));
  await expect(table(page)).toBeVisible();
  await expect(swap(page)).toHaveCount(0);
  await expect(block(page)).toContainText("l’échange n’est pas proposé");
});

test("la variante se cache pendant un dessin à la main", async ({ page }) => {
  await seed(page, [withVariant()]);
  await page.goto("/fr/preparer?sortie=v1");
  await expect(map(page)).toHaveAttribute("data-variant", "1", { timeout: 30_000 });
  await expect(page.getByText("Trait mixte sur la carte : ta variante.")).toBeVisible();
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await page.getByRole("button", { name: "Dessiner un tracé" }).click();
  await expect(map(page)).not.toHaveAttribute("data-variant");
  await page.getByRole("button", { name: "Abandonner" }).click();
  await expect(map(page)).toHaveAttribute("data-variant", "1");
});

const zone = (page: Page) => page.getByRole("region", { name: "Itinéraires de la zone" });
const asVariant = (page: Page) => page.getByRole("radio", { name: "S’ajoute en variante" });
const row = (page: Page, name: RegExp) => zone(page).getByRole("button", { name });

const read = (name: string): unknown => JSON.parse(readFileSync(fixture(`routes/${name}.json`), "utf8"));
/** La fiche de « Pointe Gravelotte » rend le tracé de la fiche enregistrée ; `held` retient la réponse. */
const withGeometry = (page: Page, held = Promise.resolve()) => page.context().route(
  (url) => url.pathname === "/api/itineraires/c2c" && url.searchParams.get("id") === "161148",
  async (route) => {
    await held;
    await route.fulfill({ json: { status: "ok", route: parseC2cRoute(read("c2c-itineraire"), read("c2c-historique")) } });
  },
);

async function searchZone(page: Page) {
  await seed(page, [outing()]);
  await page.goto("/fr/preparer?sortie=v1");
  await expect(map(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await page.locator(".prep-map canvas").first().focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Rechercher dans cette zone" }).click();
  await expect(asVariant(page)).toBeVisible();
}

test("un itinéraire en ligne se pose en variante, avec sa source, sans toucher à la trace ni au lieu", async ({ page }) => {
  const asked = answering(page, false);
  await searchZone(page);
  await asVariant(page).check();
  await row(page, /Col de la Bête/).click();
  await expect(page.getByText("Cet itinéraire n’a pas de tracé : il ne peut pas être une variante.")).toBeVisible();
  expect((await kept(page)).variant ?? null).toBeNull();

  await withGeometry(page);
  await row(page, /Pointe Gravelotte/).click();
  const posed = page.getByText(/est posé en variante\. Ta trace principale ne change pas\./);
  await expect(posed).toBeVisible({ timeout: 30_000 });
  // La ligne touchée est loin sous le message : il revient à l'écran.
  await expect(posed).toBeInViewport({ ratio: 1 });
  await expect(posed).toBeFocused();
  await expect.poll(async () => (await kept(page)).variant?.fileName).toMatch(/\.gpx$/);
  expect((await kept(page)).main?.text).toBe(MAIN);
  await expect(map(page)).toHaveAttribute("data-variant", /\d/);
  await expect(page.getByRole("heading", { name: /Ton lieu/ })).toContainText("Montée fictive");
  // La carte du Lieu montre les deux traces : elle ne reste pas cadrée sur la principale.
  await expect.poll(async () => Math.abs((await longitude(map(page))) - 6) + Math.abs(Number((await map(page).getAttribute("data-center"))!.split(", ")[0]) - 45)).toBeGreaterThan(0.2);
  await expect(page.getByRole("button", { name: "Rechercher dans cette zone" })).toHaveCount(0);
  expect(asked).toEqual([]);

  await page.getByRole("link", { name: "Comparer à l’étape Organisation" }).click();
  await summary(page).click();
  await expect(block(page).getByRole("group", { name: "Provenance du tracé" })).toContainText(/camptocamp/i);
});

test("trace retirée pendant la lecture : rien n'est posé", async ({ page }) => {
  answering(page, true);
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await searchZone(page);
  await asVariant(page).check();
  await withGeometry(page, held);
  const answered = page.waitForResponse((response) => response.url().includes("id=161148"));
  await row(page, /Pointe Gravelotte/).click();
  await expect(page.getByText("Lecture de la fiche…")).toBeVisible();
  await page.getByRole("button", { name: "Retirer la trace" }).click();
  await expect(asVariant(page)).toHaveCount(0);
  release();
  await answered;
  await expect(page.getByText("Lecture de la fiche…")).toHaveCount(0, { timeout: 30_000 });
  await expect.poll(async () => (await kept(page)).main).toBeNull();
  expect((await kept(page)).variant).toBeNull();
});

test("deux fichiers choisis vite : le dernier l'emporte", async ({ page }) => {
  await open(page, outing());
  await input(page).setInputFiles(gpxFile("lent.gpx", SLOW));
  await input(page).setInputFiles(gpxFile("combe.gpx", VARIANT));
  await expect(table(page)).toBeVisible();
  // Le temps que la première lecture finisse aussi.
  await page.waitForTimeout(3000);
  expect((await kept(page)).variant?.fileName).toBe("combe.gpx");
});

test("étape quittée pendant la lecture : aucune question ailleurs", async ({ page }) => {
  const asked = answering(page, false);
  await open(page, outing({ variant: { fileName: "combe.gpx", text: VARIANT, rating: { scale: "", grade: "T3", source: "Topo fictif", year: "2025" } } }));
  await expect(table(page)).toBeVisible();
  // Le fichier n'est rendu qu'une fois l'étape quittée : sur une machine rapide, la lecture finissait avant.
  await page.evaluate(() => {
    const text = File.prototype.text;
    const left = new Promise((resolve) => window.addEventListener("step-left", resolve, { once: true }));
    File.prototype.text = function () {
      document.documentElement.dataset.held = "";
      return left.then(() => text.call(this));
    };
  });
  await input(page).setInputFiles(gpxFile("autre.gpx", FAR));
  await expect(page.locator("html[data-held]")).toHaveCount(1);
  await page.locator('a[href*="/preparer/repli"]').filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/repli/);
  await expect(summary(page)).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event("step-left")));
  await page.waitForTimeout(3000);
  expect(asked).toEqual([]);
  expect((await kept(page)).variant?.fileName).toBe("combe.gpx");
});

test("trace principale illisible : le retrait laisse le focus sur l'annonce", async ({ page }) => {
  await open(page, withVariant({ main: { fileName: "abimee.gpx", text: "rien", demo: false } }));
  await remove(page).click();
  await expect(block(page).getByRole("status").filter({ hasText: "Variante retirée." })).toBeFocused();
});

test("deux fichiers de même nom : la carte recadre après l'échange", async ({ page }) => {
  await open(page, outing({ variant: { fileName: "montee.gpx", text: FAR } }));
  await expect(mini(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await expect.poll(() => longitude(mini(page))).toBeLessThan(6.05);
  await swap(page).click();
  await expect.poll(() => longitude(mini(page))).toBeGreaterThan(6.15);
});

test("une variante lointaine posée : la carte montre les deux traces, une fois", async ({ page }) => {
  await open(page, outing());
  await expect(mini(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await expect.poll(() => longitude(mini(page))).toBeLessThan(6.05);
  await input(page).setInputFiles(gpxFile("loin.gpx", FAR));
  await expect.poll(() => longitude(mini(page))).toBeGreaterThan(6.05);
  await expect.poll(() => longitude(mini(page))).toBeLessThan(6.15);
  await page.reload();
  await expect(mini(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await expect.poll(() => longitude(mini(page))).toBeLessThan(6.05);
});

test("une demande dépassée par une autre ne change plus rien à l'écran", async ({ page }) => {
  await searchZone(page);
  await asVariant(page).check();
  await withGeometry(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  let asked = 0;
  await page.context().route((url) => url.hostname === "tiles.mapterhorn.com", async (route) => {
    asked++;
    await held;
    await route.fallback();
  });
  await row(page, /Pointe Gravelotte/).click();
  await expect.poll(() => asked).toBeGreaterThan(0);
  await row(page, /Col de la Bête/).click();
  const said = page.getByText("Cet itinéraire n’a pas de tracé : il ne peut pas être une variante.");
  await expect(said).toBeVisible();
  release();
  await page.waitForTimeout(3000);
  await expect(said).toBeVisible();
  expect((await kept(page)).variant ?? null).toBeNull();
});

test.describe("téléphone", () => {
  test.use({ viewport: { width: 412, height: 839 }, isMobile: true, hasTouch: true });

  test("le bloc s'ouvre au doigt, sans défilement de travers, et l'échange se fait", async ({ page }) => {
    await organisation(page, withVariant());
    await summary(page).tap();
    await expect(table(page)).toBeVisible();
    await swap(page).tap();
    await expect.poll(async () => (await kept(page)).main?.text).toBe(VARIANT);
    await expect(table(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await axe(page);
  });
});
