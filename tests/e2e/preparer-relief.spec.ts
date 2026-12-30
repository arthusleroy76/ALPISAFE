import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./support";

// Le relief des parcours vaut 1500 m partout : aucun dénivelé.
const slider = (page: Page) => page.getByRole("slider", { name: "Position sur le profil altimétrique" });
const stat = (page: Page, name: "ascent" | "high") => page.getByTestId(`stat-${name}`);
const button = (page: Page) => page.getByRole("button", { name: "Comparer avec le relief" });
/** Sans altitude, il n’y a rien à comparer : le bouton le dit. */
const readButton = (page: Page) => page.getByRole("button", { name: "Lire les altitudes du relief" });
const comparison = (page: Page) => page.getByRole("region", { name: "Comparaison avec le relief" });
const choice = (page: Page, name: string) => comparison(page).getByRole("group", { name: "Altitudes utilisées par la sortie" }).getByRole("radio", { name });
const saved = (page: Page) => expect(page.getByText(/Gardée sur cet appareil à/).filter({ visible: true })).toBeVisible();

/** Sur téléphone, les étapes sont rangées sous « Toutes les étapes ». */
async function go(page: Page, name: string) {
  const bar = page.getByRole("navigation", { name: "Étapes de la préparation" });
  const all = bar.getByRole("button", { name: "Toutes les étapes" });
  const link = new RegExp(name);
  // La barre s’efface pendant la saisie (clavier ouvert) : on quitte le champ d’abord.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await all.click();
    await page.getByRole("dialog", { name: "Toutes les étapes" }).getByRole("link", { name: link }).click();
  } else await bar.getByRole("link", { name: link }).click();
}

async function join(page: Page, file: string) {
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles(`tests/fixtures/${file}`);
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
  await expect(page).toHaveURL(/sortie=/);
}

/** Les lectures de la page : la carte lit les siennes, pour son ombrage, dans un worker. */
async function watchReliefReads(page: Page) {
  await page.addInitScript(() => {
    const reads: string[] = [];
    const original = window.fetch;
    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.includes("tiles.mapterhorn.com")) reads.push(url);
      return original(input, init);
    };
    Object.assign(window, { reliefReads: reads });
  });
  return () => page.evaluate(() => (window as unknown as { reliefReads: string[] }).reliefReads.length);
}

/** Next garde la page : revenu à l'étape, la comparaison est peut-être restée ouverte. */
async function open(page: Page) {
  if ((await button(page).getAttribute("aria-expanded")) === "false") await button(page).click();
}

const axe = async (page: Page) => expect((await new AxeBuilder({ page }).include(".prep-lieu").exclude(".prep-map").analyze()).violations).toEqual([]);

test("une trace avec altitudes : comparer, prendre le relief, le garder, revenir au fichier", async ({ page }) => {
  const reads = await watchReliefReads(page);
  await join(page, "montee-fictive.gpx");
  await expect(stat(page, "ascent")).toContainText("600 m");
  await expect(button(page)).toHaveAttribute("aria-expanded", "false");
  expect(await reads()).toBe(0);
  await button(page).click();
  await expect(button(page)).toHaveAttribute("aria-expanded", "true");
  await expect(comparison(page)).toContainText(/Dénivelé positif : 600\sm dans ton fichier, 0\sm relu sur le relief\./);
  expect(await reads()).toBeGreaterThan(0);
  await axe(page);

  await choice(page, "Altitudes du relief").check();
  await expect(stat(page, "ascent")).toContainText("+ 0 m");
  await expect(stat(page, "high")).toContainText("1 500 m");
  await expect(page.getByText("du relief", { exact: true }).first()).toBeVisible();
  await expect(slider(page)).toBeVisible();
  await expect(comparison(page)).toContainText(/Dénivelé positif : 600\sm dans ton fichier/);
  await saved(page);
  await page.reload();
  await expect(stat(page, "ascent")).toContainText("+ 0 m");
  await expect(page.getByText("du relief", { exact: true }).first()).toBeVisible();

  await button(page).click();
  await choice(page, "Altitudes du fichier").check();
  await expect(stat(page, "ascent")).toContainText("600 m");
  await expect(page.getByText("du fichier", { exact: true }).first()).toBeVisible();
});

test("une trace sans altitude obtient un profil et un horaire", async ({ page }) => {
  await join(page, "sans-altitude-fictif.gpx");
  await expect(stat(page, "high")).toHaveText("Inconnu");
  await expect(slider(page)).toHaveCount(0);
  await expect(button(page)).toHaveCount(0);
  await readButton(page).click();
  await expect(comparison(page)).toContainText("Ta trace n’a pas d’altitude : rien à comparer.");
  await expect(comparison(page)).toContainText("Ta trace n’a pas d’altitude : avec « Altitudes du fichier », il n’y a ni profil, ni dénivelé, ni horaire estimé.");
  await expect(comparison(page)).not.toContainText("Le profil, la raideur du chemin");
  await expect(comparison(page)).toContainText("Le relief n’est lu qu’aux points de ta trace : s’ils sont espacés, bosses, creux et lacets manquent, et le dénivelé comme la durée estimée peuvent être trop faibles.");
  await choice(page, "Altitudes du relief").check();
  await expect(comparison(page)).toContainText("Le choix s’enregistre avec la sortie. Après un changement, relis l’étape Repli : tes heures limites sont gardées, l’horaire estimé change.");
  await expect(stat(page, "high")).toContainText("1 500 m");
  await expect(slider(page)).toBeVisible();
  await saved(page);
  await go(page, "Organisation");
  await page.getByLabel("Heure de départ").fill("07:00");
  await expect(page.getByText(/Gardée sur cet appareil à/).filter({ visible: true })).toBeVisible();
  await go(page, "Repli");
  await expect(page.getByTestId("schedule-arrival")).toContainText(/Arrivée estimée (vers|entre)/);
});

test("au clavier, le choix garde le focus et la comparaison reste ouverte", async ({ page }) => {
  await join(page, "sans-altitude-fictif.gpx");
  await readButton(page).focus();
  await page.keyboard.press("Enter");
  await choice(page, "Altitudes du relief").focus();
  await page.keyboard.press("Space");
  await expect(stat(page, "high")).toContainText("1 500 m");
  await expect(choice(page, "Altitudes du relief")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(stat(page, "high")).toContainText("Inconnu");
  await expect(choice(page, "Altitudes du fichier")).toBeFocused();
  // Le nom du bouton ne change pas avec le choix.
  await expect(readButton(page)).toHaveAttribute("aria-expanded", "true");
});

/** Plus de 200 Ko : la trace est relue hors du fil principal, et le choix ne doit pas revenir en attendant. */
const heavy = () => Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="tests" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${
  Array.from({ length: 20_000 }, (_, i) => `<trkpt lat="${(45 + i * 0.000002).toFixed(6)}" lon="6.000000"><ele>${1000 + (i % 100)}</ele></trkpt>`).join("")
}</trkseg></trk></gpx>`);

test("une grosse trace garde le choix pendant qu’elle est relue", async ({ page }) => {
  const buffer = heavy();
  expect(buffer.length).toBeGreaterThan(200 * 1024);
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles({ name: "lourde-fictive.gpx", mimeType: "application/gpx+xml", buffer });
  await button(page).click();
  for (const name of ["Altitudes du relief", "Altitudes du fichier"]) {
    await expect(choice(page, name)).toBeEnabled();
    await choice(page, name).click();
    // Sans attendre : le choix vaut dès le clic.
    expect(await choice(page, name).isChecked()).toBe(true);
    await expect(page.getByText(name === "Altitudes du relief" ? "du relief" : "du fichier", { exact: true }).first()).toBeVisible();
  }
});

test("un point de décision reste, et le repli demande à être relu", async ({ page }) => {
  await join(page, "montee-fictive.gpx");
  await go(page, "Repli");
  await page.getByLabel("Nom du point").fill("Col fictif");
  await page.getByLabel("Au kilomètre").fill("2");
  await page.getByRole("button", { name: "Ajouter ce point" }).click();
  await page.getByLabel("Ajouter un point de décision").selectOption({ label: "Col fictif" });
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  const point = page.getByRole("group", { name: "Point de décision : Col fictif" });
  await point.getByLabel("Ce que je regarde ici").fill("Le vent au col");
  await point.getByLabel("Heure limite à ce point").fill("11:00");
  await saved(page);

  await go(page, "Lieu et date");
  await open(page);
  await choice(page, "Altitudes du relief").check();
  await expect(stat(page, "ascent")).toContainText("+ 0 m");
  await go(page, "Repli");
  await expect(point.getByLabel("Ce que je regarde ici")).toHaveValue("Le vent au col");
  await expect(point.getByLabel("Heure limite à ce point")).toHaveValue("11:00");
  await expect(page.getByTestId("horaire-orphans")).toHaveCount(0);
  await expect(page.getByText("La trace a changé depuis tes heures limites et points de décision.").first()).toBeVisible();

  await go(page, "Lieu et date");
  await open(page);
  await choice(page, "Altitudes du fichier").check();
  await expect(stat(page, "ascent")).toContainText("600 m");
  await go(page, "Repli");
  await expect(point.getByLabel("Ce que je regarde ici")).toHaveValue("Le vent au col");
  await expect(page.getByText("La trace a changé depuis tes heures limites et points de décision.")).toHaveCount(0);
});

test("relief injoignable : rien n’est comparé, les altitudes du fichier restent", async ({ page, network }) => {
  await join(page, "montee-fictive.gpx");
  network.down.add("terrain");
  await button(page).click();
  await expect(comparison(page).getByRole("alert")).toContainText("rien n’est comparé");
  await expect(comparison(page).getByRole("radio")).toHaveCount(0);
  await expect(stat(page, "ascent")).toContainText("600 m");
  network.down.delete("terrain");
  await comparison(page).getByRole("button", { name: "Réessayer" }).click();
  await expect(comparison(page)).toContainText("relu sur le relief");
});

test.describe("sur téléphone", () => {
  test.use({ viewport: { width: 412, height: 839 }, hasTouch: true });

  test("sans altitude, le bouton est sous la carte, à la portée du doigt", async ({ page }) => {
    await join(page, "sans-altitude-fictif.gpx");
    const map = (await page.locator(".prep-map").boundingBox())!;
    expect((await readButton(page).boundingBox())!.y).toBeGreaterThanOrEqual(map.y + map.height);
    await readButton(page).tap();
    await choice(page, "Altitudes du relief").tap();
    await expect(slider(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
});
