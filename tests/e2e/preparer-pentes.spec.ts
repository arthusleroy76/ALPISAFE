import type { Page } from "@playwright/test";
import { expect, test, type Network } from "./support";

const igns = (network: Network) => network.requests.filter((r) => r.url.includes("SLOPES.MOUNTAIN"));
const map = (page: Page) => page.locator(".prep-map:visible");
const button = (page: Page) => page.getByRole("button", { name: "Pentes", exact: true });
const notice = (page: Page) => page.getByTestId("slopes-notice");
const key = (page: Page) => page.getByTestId("slopes-key");
const NO_COLOUR = "Sans couleur : moins de 30° sur le modèle, ou pas de donnée. Ce n’est pas une zone sans risque : une avalanche peut venir d’au-dessus ou être déclenchée depuis un replat.";
const FRANCE = "Carte faite pour la France. Au-delà de la frontière, elle est grossière et des pentes raides peuvent rester sans couleur : n’y lis rien.";
const loading = (page: Page) => map(page).getByText("Chargement des pentes…");
const slopeTiles = (url: URL) => url.href.includes("SLOPES.MOUNTAIN");

async function open(page: Page, massif?: string) {
  await page.goto("/fr/preparer");
  await expect(map(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  if (massif) await page.getByRole("button", { name: massif, exact: true }).click();
}

/** Le site n'écrit pas le zoom ici : on zoome jusqu'à ce que la clé des classes remplace le message. */
async function zoomUntilKey(page: Page) {
  await expect(async () => {
    if (!(await key(page).count())) await map(page).getByRole("button", { name: "Zoomer", exact: true }).click();
    await expect(key(page)).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 30_000 });
}

test("éteinte à l'arrivée : aucune image ni calcul de pente", async ({ page, network }) => {
  const workers: string[] = [];
  page.on("worker", (worker) => workers.push(worker.url()));
  await open(page, "Écrins");
  await expect(button(page)).toHaveAttribute("aria-pressed", "false");
  await page.waitForTimeout(1500);
  expect(igns(network)).toEqual([]);
  await expect(key(page)).toHaveCount(0);
  await expect(page.getByText(/source et limites/)).toHaveCount(0);

  const before = workers.length;
  await button(page).click();
  await expect(button(page)).toHaveAttribute("aria-pressed", "true");
  await expect(key(page)).toContainText("Pente du terrain");
  await expect.poll(() => igns(network).length).toBeGreaterThan(0);
  // La couche de l'IGN n'a besoin d'aucun calcul dans le navigateur.
  expect(workers.length).toBe(before);

  await button(page).click();
  await expect(key(page)).toHaveCount(0);
  await expect(page.getByText(/source et limites/)).toHaveCount(0);
});

test("en France, la carte de l'IGN, sa source et ses limites ; trop loin, elle dit de zoomer", async ({ page }) => {
  await open(page, "Écrins");
  await button(page).click();
  for (const words of ["30 à 35° jaune", "plus de 45° mauve", "pas un danger d’avalanche"]) await expect(key(page)).toContainText(words);
  await expect(page.getByText(NO_COLOUR).filter({ visible: true })).toHaveCount(1);
  await expect(page.getByText(FRANCE).filter({ visible: true })).toHaveCount(1);
  await page.getByText("Carte de l’IGN : source et limites").click();
  await expect(page.getByRole("list", { name: "Ce que les pentes ne disent pas" })).toContainText("Carte faite pour la France");
  await expect(page.getByText(/LiDAR HD/)).toBeVisible();
  await expect(map(page).locator(".maplibregl-ctrl-attrib")).toContainText("Pentes : © IGN – Carte des pentes");

  await expect(async () => {
    if (!(await notice(page).count())) await map(page).getByRole("button", { name: "Dézoomer", exact: true }).click();
    await expect(notice(page)).toContainText("à partir du zoom 10,5 : zoome", { timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  await expect(key(page)).toHaveCount(0);
});

test("hors de France, la pente calculée prend le relais et le dit", async ({ page, network }) => {
  const workers: string[] = [];
  page.on("worker", (worker) => workers.push(worker.url()));
  await open(page, "Alpes valaisannes");
  await page.waitForTimeout(800);
  const before = workers.length;
  await button(page).click();
  await expect(notice(page)).toContainText("Pentes calculées : visibles à partir du zoom 12. Zoome pour les lire.");
  await expect(key(page)).toHaveCount(0);
  // Rien n'est colorié : « sans couleur : moins de 30° » se lirait à tort.
  await expect(page.getByText(/^Sans couleur : moins de 30°/).filter({ visible: true })).toHaveCount(0);
  await zoomUntilKey(page);
  await expect(page.getByText(NO_COLOUR).filter({ visible: true })).toHaveCount(1);
  await expect(page.getByText(FRANCE).filter({ visible: true })).toHaveCount(0);
  await expect(notice(page)).toHaveCount(0);
  await expect(key(page)).toContainText("Pente calculée par AlpiSafe sur le relief ; finesse variable selon la région.");
  await expect.poll(() => workers.length).toBeGreaterThan(before);
  expect(igns(network)).toEqual([]);
  await page.getByText("Pentes calculées : source et limites").click();
  const limits = page.getByRole("list", { name: "Ce que les pentes calculées ne disent pas" });
  await expect(limits).toContainText("Mapterhorn");
  await expect(limits).not.toContainText("IGN est aussi allumée");

  // Changer de lieu : la couche suit, sans rien demander à la personne.
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await page.getByRole("button", { name: "Écrins", exact: true }).click();
  await expect(key(page)).toBeVisible();
  await expect(key(page)).not.toContainText("Pente calculée par");
  await expect(page.getByText("Carte de l’IGN : source et limites")).toBeVisible();
});

for (const [name, down, massif] of [["IGN", "slopes", "Écrins"], ["calculées", "terrain", "Alpes valaisannes"]] as const) {
  test(`${name} : panne dite, puis retour après un nouvel essai`, async ({ page, network }) => {
    network.down.add(down);
    await open(page, massif);
    await button(page).click();
    if (down === "terrain") {
      // Arrivée hors de France avant de zoomer : un échec plus bas vient alors de l'annonce, pas du trajet de la carte.
      await expect(notice(page)).toContainText("Pentes calculées : visibles à partir du zoom 12");
      await expect(async () => {
        if (!/n’ont pas chargé/.test((await notice(page).textContent({ timeout: 500 }).catch(() => "")) ?? "")) await map(page).getByRole("button", { name: "Zoomer", exact: true }).click();
        await expect(notice(page)).toContainText("n’ont pas chargé", { timeout: 1500 });
      }).toPass({ timeout: 30_000 });
    }
    await expect(notice(page)).toContainText("un vide ne veut rien dire. Vérifie ta connexion.");
    await expect(page.getByText(/^Sans couleur : moins de 30°/).filter({ visible: true })).toHaveCount(0);
    network.down.delete(down);
    const wanted = () => network.requests.filter((r) => r.url.includes(down === "slopes" ? "SLOPES.MOUNTAIN" : "tiles.mapterhorn.com")).length;
    await page.waitForTimeout(1000);
    const before = wanted();
    await page.getByRole("button", { name: "Recharger les pentes" }).click();
    await expect.poll(wanted).toBeGreaterThan(before);
    await expect(button(page)).toBeFocused();
    await expect(notice(page)).toHaveCount(0);
    await expect(page.getByText(NO_COLOUR).filter({ visible: true })).toHaveCount(1);
    await page.waitForTimeout(1000);
    await expect(notice(page)).toHaveCount(0);
  });
}

test("au clavier, et retour sur la page sans message de panne périmé", async ({ page, network }) => {
  network.down.add("slopes");
  await open(page, "Écrins");
  await button(page).focus();
  await page.keyboard.press("Enter");
  await expect(button(page)).toHaveAttribute("aria-pressed", "true");
  await expect(notice(page)).toContainText("n’ont pas chargé");

  await page.getByRole("button", { name: "Continuer", exact: true }).click();
  await expect(page).toHaveURL(/\/preparer\/meteo/);
  network.down.delete("slopes");
  const before = igns(network).length;
  await page.goBack();
  await expect(map(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await expect(button(page)).toHaveAttribute("aria-pressed", "true");
  await expect(key(page)).toBeVisible();
  await expect.poll(() => igns(network).length).toBeGreaterThan(before);
  await expect(notice(page)).toHaveCount(0);

  await button(page).focus();
  await page.keyboard.press("Space");
  await expect(button(page)).toHaveAttribute("aria-pressed", "false");
  await expect(key(page)).toHaveCount(0);
});

test("à 412 px : la clé tient sur la carte sans couvrir les boutons, le reste passe dessous", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await open(page, "Écrins");
  await button(page).click();
  await expect(key(page)).toBeVisible();
  const area = (await map(page).boundingBox())!;
  const box = (await key(page).boundingBox())!;
  const pressed = (await button(page).boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(pressed.x);
  expect(box.height).toBeLessThan(area.height * 0.4);
  const detail = (await page.getByText("Carte de l’IGN : source et limites").boundingBox())!;
  expect(detail.y).toBeGreaterThanOrEqual(area.y + area.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test("à 768 px : la clé ne déborde pas de son bloc, à côté du bandeau", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await open(page, "Écrins");
  await button(page).click();
  await expect(key(page)).toBeVisible();
  const overflow = await key(page).evaluate((node) => Math.max(...[...node.querySelectorAll("li")].map((item) => item.getBoundingClientRect().right - node.getBoundingClientRect().right)));
  expect(overflow).toBeLessThanOrEqual(0);
  const box = (await key(page).boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual((await button(page).boundingBox())!.x);
});

test("la date changée puis la sortie relue gardent le message de panne", async ({ page, network }) => {
  network.down.add("slopes");
  await open(page, "Écrins");
  await button(page).click();
  await expect(notice(page)).toContainText("n’ont pas chargé");
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.getByLabel("Jour de la sortie").fill("2027-02-14");
  await expect(page.getByText(/^Gardée sur cet appareil/).filter({ visible: true }).first()).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(notice(page)).toContainText("n’ont pas chargé");
  // Retour sur l'onglet : la sortie est relue de l'appareil, avec les mêmes coordonnées dans un nouvel objet.
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.waitForTimeout(1500);
  await expect(notice(page)).toContainText("n’ont pas chargé");
});

test("tuiles lentes : « Chargement des pentes… » et rien sur l'absence de couleur avant qu'elles soient là", async ({ page, context }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await context.route(slopeTiles, async (route) => {
    await held;
    await route.fallback();
  });
  await open(page, "Écrins");
  // La zone annoncée existe avant son texte.
  await expect(map(page).locator(".prep-slopes-box [role=status]")).toHaveCount(1);
  await button(page).click();
  await expect(loading(page)).toBeVisible();
  await expect(page.getByText(NO_COLOUR).filter({ visible: true })).toHaveCount(0);
  await expect(page.getByText(FRANCE).filter({ visible: true })).toHaveCount(1);
  release();
  await expect(loading(page)).toHaveCount(0);
  await expect(page.getByText(NO_COLOUR).filter({ visible: true })).toHaveCount(1);
});

test("le calcul qui tombe est dit, et « Recharger » en relance un", async ({ page }) => {
  await page.addInitScript(() => {
    const Real = window.Worker;
    let broken = true;
    window.Worker = class extends Real {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        if (options?.name !== "relief-calcule" || !broken) return;
        broken = false;
        this.postMessage = () => void setTimeout(() => this.dispatchEvent(new Event("error")), 50);
      }
    };
  });
  await open(page, "Alpes valaisannes");
  await button(page).click();
  await expect(async () => {
    if (!/n’ont pas chargé/.test((await notice(page).textContent({ timeout: 500 }).catch(() => "")) ?? "")) await map(page).getByRole("button", { name: "Zoomer", exact: true }).click();
    await expect(notice(page)).toContainText("n’ont pas chargé", { timeout: 1500 });
  }).toPass({ timeout: 30_000 });
  await expect(loading(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Recharger les pentes" }).click();
  await expect(notice(page)).toHaveCount(0);
  await expect(page.getByText(NO_COLOUR).filter({ visible: true })).toHaveCount(1);
});

/** Un point du massif du Mont-Blanc, près de la frontière, pris par la trace jointe. */
async function nearBorder(page: Page) {
  await open(page);
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles({
    name: "frontiere-fictive.gpx", mimeType: "application/gpx+xml",
    buffer: Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="tests" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="45.9240" lon="7.0250"/><trkpt lat="45.9260" lon="7.0350"/></trkseg></trk></gpx>`),
  });
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
}

test("à la frontière : pente calculée de près, carte de l'IGN entre les zooms 10,5 et 12", async ({ page }) => {
  await nearBorder(page);
  await button(page).click();
  await expect(key(page)).toContainText("Pente calculée par AlpiSafe");
  const igns = page.getByText("Carte de l’IGN : source et limites");
  await expect(async () => {
    if (!(await igns.count())) await map(page).getByRole("button", { name: "Dézoomer", exact: true }).click();
    await expect(igns).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 30_000 });
  await expect(key(page)).toBeVisible();
  await expect(key(page)).not.toContainText("Pente calculée par");
  await expect(page.getByText(FRANCE).filter({ visible: true })).toHaveCount(1);
  // La carte ne bouge pas toute seule : la couche choisie reste.
  await page.waitForTimeout(1500);
  await expect(igns).toBeVisible();
});

for (const width of [360, 412]) {
  test(`à ${width} px, après un appui sur la carte, « Recharger » et le message restent libres`, async ({ page, network }) => {
    network.down.add("slopes");
    await page.setViewportSize({ width, height: 640 });
    await open(page, "Écrins");
    await button(page).click();
    await expect(notice(page)).toBeVisible();
    await page.waitForTimeout(1500);
    const area = (await map(page).boundingBox())!;
    await map(page).locator(".map-canvas").click({ position: { x: area.width - 40, y: area.height - 60 } });
    await expect(page.getByRole("button", { name: "Prendre ce point" })).toBeVisible();
    const touched = (await page.locator(".prep-touched").boundingBox())!;
    for (const part of [notice(page), page.getByRole("button", { name: "Recharger les pentes" })]) {
      await part.evaluate((node) => node.scrollIntoView({ block: "center" }));
      const box = (await part.boundingBox())!;
      const prompt = (await page.locator(".prep-touched").boundingBox())!;
      expect(box.y + box.height <= prompt.y || box.y >= prompt.y + prompt.height, "pas sous le point touché").toBe(true);
      // Rien d'autre ne le couvre non plus : un appui au centre l'atteint.
      expect(await part.evaluate((node) => {
        const r = node.getBoundingClientRect();
        return node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      })).toBe(true);
    }
    expect(touched.height).toBeGreaterThan(0);
  });
}
