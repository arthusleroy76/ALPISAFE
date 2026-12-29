import type { Page } from "@playwright/test";
import { expect, test } from "./support";

const slider = (page: Page) => page.getByRole("slider", { name: "Position sur le profil altimétrique" });
const readout = (page: Page) => page.getByTestId("profile-readout");
const stat = (page: Page, name: "distance" | "ascent" | "descent" | "high") => page.getByTestId(`stat-${name}`);

async function join(page: Page, file: string | { name: string; mimeType: string; buffer: Buffer }) {
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles(typeof file === "string" ? `tests/fixtures/${file}` : file);
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
}

/** Le milieu de la partie de carte que le bandeau laisse voir : la trace y est cadrée. */
async function middleOfMap(page: Page) {
  await expect(page.locator(".prep-map")).toHaveAttribute("data-status", "ready");
  const box = (await page.locator(".prep-map").boundingBox())!;
  const panel = (page.viewportSize()?.width ?? 0) >= 768 ? 392 : 0;
  return { x: box.x + panel + (box.width - panel) / 2, y: box.y + box.height / 2 };
}

/** Deux images identiques de suite : le cadrage est arrivé. */
async function still(page: Page, clip: { x: number; y: number; width: number; height: number }) {
  let last = await page.screenshot({ clip });
  await expect.poll(async () => {
    await page.waitForTimeout(400);
    const next = await page.screenshot({ clip });
    const same = next.equals(last);
    last = next;
    return same;
  }, { timeout: 20_000 }).toBe(true);
  return last;
}

test("une trace jointe montre ses chiffres calculés, leur provenance et son profil", async ({ page }) => {
  await join(page, "ligne-fictive.gpx");
  await expect(stat(page, "distance")).toHaveText(/^1,7\skm$/);
  await expect(stat(page, "ascent")).toHaveText(/^\+ 200\sm$/);
  await expect(stat(page, "descent")).toHaveText(/^− 0\sm$/);
  await expect(stat(page, "high")).toHaveText(/^1\s200\sm$/);
  await expect(page.getByText("calculée", { exact: true })).toHaveCount(3);
  await expect(page.getByText("du fichier", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("3 points, 1 segment.")).toBeVisible();
  await page.getByRole("button", { name: "Calcul du dénivelé : plus d’infos" }).click();
  await expect(page.getByText("Le dénivelé compte les variations d’au moins 5 m.")).toBeVisible();
  await expect(slider(page)).toBeVisible();
});

/** Une ligne droite de 101 points : les pas du clavier tombent sur des points distincts. */
const dense = () => Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="tests" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${
  Array.from({ length: 101 }, (_, i) => `<trkpt lat="${(45.92 + i * 0.00015).toFixed(5)}" lon="6.8750"><ele>${1000 + i * 2}</ele></trkpt>`).join("")
}</trkseg></trk></gpx>`);

test("au clavier sur le profil, le point choisi apparaît sur la carte", async ({ page }) => {
  await join(page, { name: "dense-fictive.gpx", mimeType: "application/gpx+xml", buffer: dense() });
  const { x, y } = await middleOfMap(page);
  const clip = { x: x - 40, y: y - 40, width: 80, height: 80 };
  const before = await still(page, clip);
  await slider(page).focus();
  await page.keyboard.press("Home");
  await expect(readout(page)).toContainText(/altitude 1\s000\sm/);
  for (let i = 0; i < 5; i += 1) await page.keyboard.press("PageUp");
  await expect(readout(page)).toContainText(/altitude 1\s100\sm/);
  await expect.poll(async () => (await page.screenshot({ clip })).equals(before)).toBe(false);
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await page.screenshot({ clip })).equals(before)).toBe(true);
});

test("un clic sur la trace choisit le point du profil, sans proposer un autre lieu", async ({ page }) => {
  await join(page, "ligne-fictive.gpx");
  const { x, y } = await middleOfMap(page);
  await still(page, { x: x - 40, y: y - 40, width: 80, height: 80 });
  await page.mouse.click(x, y);
  await expect(readout(page)).toContainText(/altitude 1\s100\sm/);
  await expect(page.getByRole("button", { name: "Prendre ce point" })).toHaveCount(0);
});

test("hors de la trace, un autre lieu reste proposé ; un appui sur la trace le retire", async ({ page }) => {
  await join(page, "ligne-fictive.gpx");
  const { x, y } = await middleOfMap(page);
  await still(page, { x: x - 40, y: y - 40, width: 80, height: 80 });
  await page.mouse.click(x + 200, y);
  const take = page.getByRole("button", { name: "Prendre ce point" });
  await expect(take).toBeVisible();
  await page.mouse.move(x, y);
  await expect(take).toBeVisible();
  await page.mouse.click(x, y);
  await expect(take).toHaveCount(0);
  await expect(page.getByText(/^Point touché/)).toHaveCount(0);
});

test("trace de trois points : les flèches et Page haut/bas passent d’un point à l’autre", async ({ page }) => {
  await join(page, "ligne-fictive.gpx");
  await slider(page).focus();
  const press = async (key: string, altitude: RegExp) => {
    await page.keyboard.press(key);
    await expect(readout(page)).toContainText(altitude);
  };
  await press("Home", /altitude 1\s000\sm/);
  await press("ArrowRight", /altitude 1\s100\sm/);
  await press("PageUp", /altitude 1\s200\sm/);
  await press("ArrowLeft", /altitude 1\s100\sm/);
  await press("PageDown", /altitude 1\s000\sm/);
});

test.describe("code du profil introuvable", () => {
  // Le service worker rendrait le morceau gardé : le refus de la route ne l'atteindrait pas.
  test.use({ serviceWorkers: "block" });

  test("tant que le profil n’est pas arrivé, un appui sur la trace propose le lieu ; recharger ne parle pas de trace perdue", async ({ page }) => {
    await page.goto("/fr/preparer");
    await expect(page.locator(".prep-map")).toHaveAttribute("data-status", "ready");
    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    await page.getByText("Importer un GPX").click();
    await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/ligne-fictive.gpx");
    const failed = page.getByRole("alert").filter({ hasText: "pas pu se charger" });
    await expect(failed).toBeVisible();
    const { x, y } = await middleOfMap(page);
    await still(page, { x: x - 40, y: y - 40, width: 80, height: 80 });
    await page.mouse.click(x, y);
    await expect(page.getByRole("button", { name: "Prendre ce point" })).toBeVisible();
    await failed.getByRole("button", { name: "Réessayer" }).click();
    await expect(page.getByRole("button", { name: "Recharger la page" })).toBeVisible();
    await expect(page.getByText(/Recharger ferme la trace/)).toHaveCount(0);
  });
});

test("sans altitude, rien n’est inventé et aucun profil n’est dessiné", async ({ page }) => {
  await join(page, "sans-altitude-fictif.gpx");
  await expect(stat(page, "distance")).toHaveText(/m$/);
  await expect(stat(page, "ascent")).toHaveText("Inconnue");
  await expect(stat(page, "descent")).toHaveText("Inconnue");
  await expect(stat(page, "high")).toHaveText("Inconnu");
  await expect(page.getByText("Pas d'altitude dans ce fichier : ni profil ni dénivelé.")).toBeVisible();
  await expect(slider(page)).toHaveCount(0);
});

test("plusieurs segments : la coupure est dite", async ({ page }) => {
  await join(page, "deux-segments-fictif.gpx");
  await expect(page.getByText("6 points, 2 segments.")).toBeVisible();
  await expect(page.getByText(/marquent une coupure/)).toBeVisible();
});

test("la trace revient avec la sortie ; retirée, ses chiffres partent avec elle", async ({ page }) => {
  await join(page, "ligne-fictive.gpx");
  await expect(page).toHaveURL(/sortie=/);
  await expect(slider(page)).toBeVisible();
  await expect(page.locator(".prep-saved")).toContainText(/\d/);
  await page.reload();
  await expect(slider(page)).toBeVisible();
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Retirer la trace" }).click();
  await expect(slider(page)).toHaveCount(0);
  await expect(stat(page, "distance")).toHaveCount(0);
});

test.describe("sur téléphone", () => {
  test.use({ viewport: { width: 412, height: 839 }, hasTouch: true });

  test("un appui au doigt sur la trace choisit le point du profil", async ({ page }) => {
    await join(page, "ligne-fictive.gpx");
    await expect(slider(page)).toBeVisible();
    await page.locator(".prep-map").scrollIntoViewIfNeeded();
    const { x, y } = await middleOfMap(page);
    await still(page, { x: x - 40, y: y - 40, width: 80, height: 80 });
    await expect(readout(page)).toHaveText("Choisis un point sur le profil.");
    await page.touchscreen.tap(x, y);
    await expect(readout(page)).toContainText(/altitude 1\s100\sm/);
    await expect(page.getByRole("button", { name: "Prendre ce point" })).toHaveCount(0);
  });

  test("le profil se tient sous la carte : les deux se voient ensemble, au doigt", async ({ page }) => {
    await join(page, "ligne-fictive.gpx");
    const map = page.locator(".prep-map");
    await expect(slider(page)).toBeVisible();
    await slider(page).scrollIntoViewIfNeeded();
    const chart = (await slider(page).boundingBox())!;
    const area = (await map.boundingBox())!;
    expect(chart.y).toBeGreaterThanOrEqual(area.y + area.height);
    await page.evaluate((top) => window.scrollBy(0, top - 80), area.y);
    await expect(map).toBeInViewport({ ratio: 0.8 });
    await expect(slider(page)).toBeInViewport({ ratio: 0.9 });
    await slider(page).tap();
    await expect(readout(page)).toContainText(/altitude/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
});
