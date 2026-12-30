import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./support";

const map = (page: Page) => page.locator(".prep-map");
const points = (page: Page) => page.getByRole("list", { name: "Points du tracé" }).getByRole("listitem");
const open = (page: Page) => page.getByRole("button", { name: "Dessiner un tracé" });
const center = (page: Page) => page.getByRole("button", { name: "Ajouter le centre de la carte" });
const finish = (page: Page) => page.getByRole("button", { name: "Terminer le tracé" });
const chosen = (page: Page) => page.getByRole("heading", { name: /Ton lieu/ });
const drawn = (page: Page) => page.getByText("Tracé fait à la main, en lignes droites entre tes points : ce n’est pas un chemin vérifié.");
const elevate = (page: Page) => page.getByRole("button", { name: "Ajouter les altitudes du relief" });
const resume = (page: Page) => page.getByRole("button", { name: "Reprendre ce tracé" });
const slider = (page: Page) => page.getByRole("slider", { name: "Position sur le profil altimétrique" });
const saved = (page: Page) => expect(page.getByText(/Gardée sur cet appareil à/).filter({ visible: true })).toBeVisible();

const addPassagePoint = (page: Page) => page.evaluate(() => new Promise<void>((resolve, reject) => {
  const request = indexedDB.open("alpisafe", 1);
  request.onerror = () => reject(request.error);
  request.onsuccess = () => {
    const store = request.result.transaction("sorties", "readwrite").objectStore("sorties");
    const all = store.getAll();
    all.onsuccess = () => {
      const put = store.put({ ...all.result[0], checkpoints: [{ id: "ajout-1", index: 1, name: "Lac fictif", origin: "ajout" }] });
      put.onsuccess = () => resolve();
    };
  };
}));

const ready = async (page: Page) => expect(map(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });

async function arrive(page: Page) {
  await page.goto("/fr/preparer");
  await ready(page);
}

/** Rapproche la carte, pour un tracé de quelques kilomètres : le relief se lit alors sur peu de tuiles. */
async function atMassif(page: Page) {
  await page.getByRole("button", { name: "Écrins", exact: true }).click();
  await expect.poll(async () => Number(await map(page).getAttribute("data-zoom"))).toBeGreaterThan(10);
  await expect(map(page)).toHaveAttribute("data-center", "44.9200, 6.3300");
}

/** Touche la carte autour du milieu de sa partie visible, à droite du bandeau sur grand écran. */
async function tapMap(page: Page, dx: number, dy: number, touch = false) {
  const box = (await map(page).boundingBox())!;
  const covered = (page.viewportSize()?.width ?? 0) >= 768 ? 392 : 0;
  const x = box.x + covered + (box.width - covered) / 2 + dx;
  const y = box.y + box.height / 2 + dy;
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function draw(page: Page) {
  await open(page).click();
  await expect(page.getByRole("heading", { name: "Tracé en cours" })).toBeVisible();
  await tapMap(page, -60, 20);
  await expect(points(page)).toHaveCount(1);
  await tapMap(page, 40, -30);
  await expect(points(page)).toHaveCount(2);
}

async function go(page: Page, name: string) {
  const bar = page.getByRole("navigation", { name: "Étapes de la préparation" });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await bar.getByRole("button", { name: "Toutes les étapes" }).click();
    await page.getByRole("dialog", { name: "Toutes les étapes" }).getByRole("link", { name: new RegExp(name) }).click();
  } else await bar.getByRole("link", { name: new RegExp(name) }).click();
}

const axe = async (page: Page) => expect((await new AxeBuilder({ page }).include(".prep-lieu").exclude(".prep-map .map-canvas").analyze()).violations).toEqual([]);

test("sans lieu : dessiner, nommer, terminer ; le premier point devient le lieu", async ({ page, network }) => {
  await arrive(page);
  await open(page).click();
  await expect(page.getByText("reliés en ligne droite : ce n’est pas un chemin", { exact: false })).toBeVisible();
  await expect(page.getByText("Il est perdu si tu recharges la page", { exact: false })).toBeVisible();
  await expect(page.getByRole("search")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Ou commence par un massif" })).toHaveCount(0);
  await expect(finish(page)).toBeDisabled();

  await tapMap(page, -60, 20);
  await expect(page.getByText(/Point touché/)).toHaveCount(0);
  await tapMap(page, 40, -30);
  await expect(points(page)).toHaveCount(2);
  await expect(page.locator(".prep-map .draw-aim")).toBeVisible();
  await expect(page.getByRole("button", { name: "Zoomer", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Rechercher dans cette zone" })).toHaveCount(0);
  await center(page).click();
  await expect(points(page)).toHaveCount(3);
  await page.getByRole("button", { name: "Annuler le dernier point" }).click();
  await page.getByLabel("Nom du point 2").fill("Col fictif");
  await axe(page);
  await finish(page).click();

  await expect(chosen(page)).toContainText("Tracé à la main");
  await expect(drawn(page)).toBeVisible();
  await expect(page.getByText(/Trace de ton fichier/)).toHaveCount(0);
  await expect(page).toHaveURL(/sortie=/);
  await expect(slider(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Lire les altitudes du relief" })).toHaveCount(0);
  await expect(elevate(page)).toBeVisible();
  await expect(resume(page)).toBeVisible();
  await axe(page);
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
});

test("un point pris sur la carte reste le lieu, sans passer par « Changer de lieu »", async ({ page }) => {
  await arrive(page);
  await tapMap(page, 0, 0);
  await page.getByRole("button", { name: "Prendre ce point" }).click();
  const name = await chosen(page).textContent();
  await draw(page);
  await finish(page).click();
  await expect(drawn(page)).toBeVisible();
  await expect(chosen(page)).toHaveText(name!);
});

test("depuis un massif : le premier point devient le lieu, le massif reste dit", async ({ page }) => {
  await arrive(page);
  await atMassif(page);
  await draw(page);
  await finish(page).click();
  await expect(chosen(page)).toContainText("Tracé à la main");
  await expect(page.getByText("Écrins · Source : point pris sur la carte")).toBeVisible();
});

test("au clavier : ouvrir, déplacer la carte, ajouter son centre, terminer, abandonner", async ({ page }) => {
  await arrive(page);
  await atMassif(page);
  await open(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".prep-panel div.stack[tabindex='-1']")).toBeFocused();
  await center(page).focus();
  await page.keyboard.press("Enter");
  await expect(points(page)).toHaveCount(1);
  const before = await map(page).getAttribute("data-center");
  await page.locator(".prep-map canvas").focus();
  await page.keyboard.press("ArrowRight");
  await expect(map(page)).not.toHaveAttribute("data-center", before!);
  await center(page).focus();
  await page.keyboard.press("Enter");
  await expect(points(page)).toHaveCount(2);
  await finish(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#prep-chosen-title")).toBeFocused();

  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await open(page).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Abandonner" }).focus();
  await page.keyboard.press("Enter");
  await expect(open(page)).toBeFocused();
  await expect(drawn(page)).toBeVisible();
});

test("une autre trace jointe : refuser la confirmation garde le dessin et la trace", async ({ page }) => {
  await arrive(page);
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/montee-fictive.gpx");
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
  await ready(page);
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await draw(page);
  await expect(page.getByText("remplacera la trace jointe", { exact: false })).toBeVisible();
  let asked = "";
  page.once("dialog", (dialog) => {
    asked = dialog.message();
    void dialog.dismiss();
  });
  await finish(page).click();
  expect(asked).toContain("Remplacer la trace jointe ?");
  await expect(points(page)).toHaveCount(2);
  page.once("dialog", (dialog) => void dialog.accept());
  await finish(page).click();
  await expect(drawn(page)).toBeVisible();
});

test("reprendre : rien à perdre, pas de question ; un point ajouté est nommé avant de partir", async ({ page }) => {
  const questions: string[] = [];
  let answer = false;
  page.on("dialog", (dialog) => {
    questions.push(dialog.message());
    void (answer ? dialog.accept() : dialog.dismiss());
  });
  await arrive(page);
  await atMassif(page);
  await open(page).click();
  await tapMap(page, -60, 20);
  await tapMap(page, 40, -30);
  await page.getByLabel("Nom du point 2").fill("Col fictif");
  await finish(page).click();

  await resume(page).click();
  await expect(points(page)).toHaveCount(2);
  await expect(page.getByLabel("Nom du point 2")).toHaveValue("Col fictif");
  await tapMap(page, 80, 40);
  await finish(page).click();
  await expect(drawn(page)).toBeVisible();
  expect(questions).toEqual([]);
  await saved(page);

  // Un point ajouté depuis une autre page : sans altitude, l'étape Repli n'en propose pas.
  await addPassagePoint(page);
  await page.reload();
  await expect(drawn(page)).toBeVisible();

  await elevate(page).click();
  expect(questions.at(-1)).toContain("ne pourra plus être repris point par point, et tu perdras : 1 point de passage ajouté.");
  await expect(elevate(page)).toBeVisible();
  await resume(page).click();
  await expect(page.getByText("tu perdras : 1 point de passage ajouté", { exact: false })).toBeVisible();
  // Repris sans rien changer : rien ne part, aucune question.
  await finish(page).click();
  expect(questions).toHaveLength(1);
  await resume(page).click();
  await page.getByRole("button", { name: "Retirer le point 3" }).click();
  await finish(page).click();
  expect(questions.at(-1)).toContain("Remplacer le tracé par ces points ? Tu perdras : 1 point de passage ajouté.");
  await expect(points(page)).toHaveCount(2);
  answer = true;
  await finish(page).click();
  await expect(drawn(page)).toBeVisible();
});

test("les altitudes du relief donnent un profil, et le tracé reste dit fait à la main", async ({ page }) => {
  await arrive(page);
  await atMassif(page);
  await draw(page);
  await finish(page).click();
  await expect(page.getByText("ne pourra plus être repris point par point", { exact: false })).toBeVisible();
  await elevate(page).click();
  await expect(page.getByText("Altitudes du modèle de relief ajoutées", { exact: false })).toBeVisible();
  await expect(slider(page)).toBeVisible();
  await expect(drawn(page)).toBeVisible();
  await expect(page.getByText("du relief", { exact: true }).first()).toBeVisible();
  await expect(resume(page)).toHaveCount(0);
  await expect(elevate(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /avec le relief|altitudes du relief/ })).toHaveCount(0);
  await axe(page);
  await saved(page);
  await page.reload();
  await expect(drawn(page)).toBeVisible();
  await expect(slider(page)).toBeVisible();
});

test("relief injoignable : c'est dit, le tracé ne change pas", async ({ page, network }) => {
  await arrive(page);
  await atMassif(page);
  await draw(page);
  await finish(page).click();
  network.down.add("terrain");
  await elevate(page).click();
  await expect(page.locator(".prep-panel").getByRole("alert")).toContainText("Altitude introuvable");
  await expect(resume(page)).toBeVisible();
  await expect(slider(page)).toHaveCount(0);
  network.down.delete("terrain");
  await elevate(page).click();
  await expect(slider(page)).toBeVisible();
});

test("le dessin suit d'une étape à l'autre, reste à sa sortie et se perd au rechargement", async ({ page }) => {
  await arrive(page);
  await tapMap(page, 0, 0);
  await page.getByRole("button", { name: "Prendre ce point" }).click();
  await expect(page).toHaveURL(/sortie=/);
  await draw(page);
  await saved(page).catch(() => undefined);
  // Plus d'étapes que Next n'en garde en mémoire.
  for (const step of ["Météo", "Conditions", "Organisation", "Repli", "Lieu et date"]) await go(page, step);
  await expect(points(page)).toHaveCount(2);
  await expect(page.locator(".prep-map .draw-aim")).toBeVisible();
  await page.reload();
  await expect(chosen(page)).toBeVisible();
  await expect(points(page)).toHaveCount(0);
});

test.describe("sur téléphone", () => {
  test.use({ viewport: { width: 412, height: 839 }, hasTouch: true });

  test("la carte et les commandes se voient ensemble, les noms sont dessous, agrandie comprise", async ({ page }) => {
    await arrive(page);
    await open(page).tap();
    const bar = page.getByRole("group", { name: "Commandes du tracé" });
    await expect(bar).toBeFocused();
    await expect(bar).toBeInViewport({ ratio: 1 });
    await expect(map(page)).toBeInViewport({ ratio: 0.9 });
    await tapMap(page, -70, -30, true);
    await tapMap(page, 70, -30, true);
    await expect(points(page)).toHaveCount(2);
    await expect(bar.getByRole("status")).toContainText("2 points");
    await expect(bar).toContainText("en lignes droites, pas un chemin");
    await expect(page.getByRole("button", { name: "Terminer le tracé" })).toHaveCount(1);
    await expect(page.getByTestId("draft-distance")).toHaveCount(1);
    for (const button of await bar.getByRole("button").all()) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const box = (await map(page).boundingBox())!;
    expect((await points(page).first().boundingBox())!.y).toBeGreaterThanOrEqual(box.y + box.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await axe(page);

    await page.getByRole("button", { name: "Agrandir la carte" }).tap();
    await expect(bar).toBeInViewport({ ratio: 1 });
    await bar.getByRole("button", { name: "Ajouter le centre de la carte" }).tap();
    await expect(bar.getByRole("status")).toContainText("3 points");
    await page.getByRole("button", { name: "Réduire la carte" }).tap();
    await bar.getByRole("button", { name: "Annuler le dernier point" }).tap();
    await bar.getByRole("button", { name: "Terminer le tracé" }).tap();
    await expect(drawn(page)).toBeVisible();
    await expect(bar).toHaveCount(0);
  });
});
