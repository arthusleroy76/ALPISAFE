import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, settled, test } from "./support";

/** Le catalogue publié est lu tel quel : il est servi par le site, aucun service tiers n'entre en jeu. */
const GOUTER = { id: "rfa813d3e9000", name: "Refuge du Goûter" };

const view = (page: Page) => page.locator(".catalogue");
const rows = (page: Page) => page.locator(".catalogue-list li button");
const search = (page: Page) => page.getByRole("searchbox", { name: "Chercher un refuge ou un abri" });
const row = (page: Page, name: string) => rows(page).filter({ hasText: name }).first();
const title = (page: Page, name: string) => page.getByRole("heading", { level: 2, name });

async function open(page: Page, address = "/fr/refuges") {
  await page.goto(address);
  await expect(view(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await expect(page.getByText("Chargement du catalogue…")).toHaveCount(0);
}

test("l'onglet mène à la page, qui le signale et dit qu'un abri n'est pas garanti", async ({ page }) => {
  await page.goto("/fr/sources");
  const nav = page.getByRole("navigation", { name: "Navigation principale" });
  await nav.getByRole("link", { name: "Refuges & Abris" }).click();
  await expect(page).toHaveURL(/\/fr\/refuges$/);
  await expect(nav.locator('[aria-current="page"]')).toHaveText("Refuges & Abris");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Refuges & Abris");
  await expect(page.getByText("n’est jamais une solution de secours garantie")).toBeVisible();
  await expect(page.getByText(/© les contributeurs d’OpenStreetMap, ODbL, données du/)).toBeVisible();
});

test("la liste suit la carte, trente lignes puis la suite ; une recherche porte sur tout le catalogue", async ({ page }) => {
  await open(page);
  await expect(page.getByText(/dans la partie visible de la carte/)).toBeVisible();
  await expect(rows(page)).toHaveCount(30);
  await page.getByRole("button", { name: "Afficher la suite" }).click();
  await expect(rows(page)).toHaveCount(60);
  await search(page).fill("gouter");
  await expect(page.getByText(/dans tout le catalogue/)).toBeVisible();
  await expect(row(page, GOUTER.name)).toBeVisible();
  await search(page).fill("zzzz introuvable");
  await expect(rows(page)).toHaveCount(0);
  await expect(page.getByText("Ce n’est pas la preuve")).toBeVisible();
});

test("filtre par pays ; les états inconnus sont dits, sans filtre qui viderait la carte", async ({ page }) => {
  await open(page);
  await search(page).fill("refuge");
  await page.getByRole("button", { name: /^Filtres/ }).click();
  await page.getByRole("combobox", { name: "Pays" }).selectOption("AD");
  await expect(rows(page).first()).toContainText("Andorre");
  for (const text of await rows(page).allTextContents()) expect(text).toContain("Andorre");
  await expect(page.getByText("sont connus pour aucune structure aujourd’hui.")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Ouverture" })).toHaveCount(0);
  await page.getByRole("button", { name: "Effacer les filtres" }).click();
  await expect(page.getByRole("combobox", { name: "Pays" })).toHaveValue("");
});

test("fiche ouverte depuis la liste : six états, source et date ; retour à la ligne, et « précédent » respecté", async ({ page }) => {
  await open(page);
  await search(page).fill("gouter");
  await row(page, GOUTER.name).click();
  await expect(page).toHaveURL(new RegExp(`\\?fiche=${GOUTER.id}$`));
  await expect(title(page, GOUTER.name)).toBeFocused();
  const sheet = page.getByRole("region", { name: "Voir la fiche" });
  await expect(sheet.locator(".sheet-state h4")).toHaveText(["Ouverture", "Gardiennage", "Présence du gardien", "Espace hiver", "Accès", "Réservation"]);
  await expect(sheet).toContainText("Dernière information : Obligatoire, OpenStreetMap, fiche modifiée le");
  await expect(sheet).not.toContainText("confirmé le");
  await expect(sheet).toContainText("Aucune confirmation datée.");
  await expect(sheet.getByRole("link", { name: "OpenStreetMap" })).toHaveAttribute("href", /^https:\/\/www\.openstreetmap\.org\//);
  await page.getByRole("button", { name: "Revenir à la liste" }).click();
  await expect(page).toHaveURL(/\/fr\/refuges$/);
  await expect(row(page, GOUTER.name)).toBeFocused();

  await row(page, GOUTER.name).click();
  await expect(title(page, GOUTER.name)).toBeVisible();
  await page.goBack();
  await expect(title(page, GOUTER.name)).toHaveCount(0);
  await expect(search(page)).toHaveValue("gouter");
  await page.goForward();
  await expect(title(page, GOUTER.name)).toBeVisible();
});

test("fiche ouverte par son adresse, puis un point touché sur la carte la rouvre", async ({ page }) => {
  await open(page, `/fr/refuges?fiche=${GOUTER.id}`);
  await expect(title(page, GOUTER.name)).toBeFocused();
  await expect(page.getByRole("img", { name: `Repère : ${GOUTER.name}` })).toBeVisible();
  await page.getByRole("button", { name: "Revenir à la liste" }).click();
  await expect(page).toHaveURL(/\/fr\/refuges$/);
  await expect(view(page)).toHaveAttribute("data-zoom", "13.00");
  // La carte est restée sur le refuge : son point est au milieu.
  await page.locator(".catalogue-map").scrollIntoViewIfNeeded();
  const canvas = page.locator(".catalogue-map canvas");
  await expect(async () => {
    await canvas.click();
    await expect(page).toHaveURL(/\?fiche=r/, { timeout: 1000 });
  }).toPass({ timeout: 20_000 });
});

for (const address of ["/fr/refuges?fiche=rinconnu", "/fr/refuges?fiche=%3Cx%3E", "/fr/refuges?fiche="]) {
  test(`${address} : la fiche n'existe pas, la carte reste`, async ({ page }) => {
    await open(page, address);
    if (address.endsWith("=")) await expect(rows(page).first()).toBeVisible();
    else await expect(title(page, "Cette fiche n’existe pas ou plus.")).toBeVisible();
    await expect(page.locator(".catalogue-map canvas")).toBeVisible();
  });
}

test("catalogue en échec : ni liste vide, puis « Réessayer »", async ({ page }) => {
  await page.route("**/data/refuges/points.json", (route) => route.abort());
  await page.goto("/fr/refuges");
  await expect(page.locator(".catalogue-panel").getByRole("alert")).toContainText("Le catalogue n’a pas pu être chargé.");
  await expect(rows(page)).toHaveCount(0);
  await expect(page.getByText("Ce n’est pas la preuve")).toHaveCount(0);
  await page.unroute("**/data/refuges/points.json");
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(rows(page).first()).toBeVisible();
});

test("fiche en échec, puis « Réessayer »", async ({ page }) => {
  await page.route("**/data/refuges/N45E006.json", (route) => route.abort());
  await open(page, `/fr/refuges?fiche=${GOUTER.id}`);
  await expect(title(page, "La fiche n’a pas pu être chargée.")).toBeVisible();
  await page.unroute("**/data/refuges/N45E006.json");
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(title(page, GOUTER.name)).toBeVisible();
});

test("au clavier : chercher, ouvrir, revenir", async ({ page }) => {
  await open(page);
  await search(page).focus();
  await page.keyboard.type("gouter");
  await row(page, GOUTER.name).focus();
  await page.keyboard.press("Enter");
  await expect(title(page, GOUTER.name)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Revenir à la liste" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(row(page, GOUTER.name)).toBeFocused();
});

test("« Autour de moi » : rien sans le bouton, puis la liste au plus près", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 45.8517, longitude: 6.8306 });
  await open(page);
  await expect(rows(page).first()).not.toContainText("à vol d’oiseau");
  await page.getByRole("button", { name: "Autour de moi" }).click();
  await expect(rows(page).first()).toContainText("à vol d’oiseau");
  await expect(page.getByRole("img", { name: "Repère : Ta position" })).toBeVisible();
  await page.getByRole("button", { name: "Oublier ma position" }).click();
  await expect(rows(page).first()).not.toContainText("à vol d’oiseau");
});

test("géolocalisation refusée : c'est dit, la liste reste", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_ok, error) =>
      error?.({ code: 1, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3, message: "" });
  });
  await open(page);
  await page.getByRole("button", { name: "Autour de moi" }).click();
  await expect(page.getByText("Position refusée.")).toBeVisible();
  await expect(rows(page).first()).toBeVisible();
});

test("rien ne part vers un tiers pour le catalogue", async ({ page, network }) => {
  await open(page);
  await search(page).fill("gouter");
  await row(page, GOUTER.name).click();
  await expect(title(page, GOUTER.name)).toBeVisible();
  expect(network.requests.filter(({ url }) => /overpass|refuges\.info|openstreetmap\.org\/api/.test(url))).toEqual([]);
});

for (const width of [320, 375]) {
  test(`à ${width} px : rien ne déborde, cibles de 44 px, carte puis liste`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await open(page);
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(await overflow()).toBeLessThanOrEqual(0);
    const map = (await page.locator(".catalogue-map").boundingBox())!;
    expect((await search(page).boundingBox())!.y).toBeGreaterThan(map.y + map.height - 1);
    await page.getByRole("button", { name: /^Filtres/ }).click();
    expect(await overflow()).toBeLessThanOrEqual(0);
    const small = await page.locator(".catalogue :is(button, input:not([type=checkbox]), select)").evaluateAll((nodes) =>
      nodes.filter((n) => !n.closest(".maplibregl-control-container") && n.getClientRects().length && n.getBoundingClientRect().height < 44).map((n) => n.outerHTML.slice(0, 80)));
    expect(small).toEqual([]);
    await search(page).fill("gouter");
    await row(page, GOUTER.name).click();
    await expect(title(page, GOUTER.name)).toBeInViewport();
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`accessibilité (${colorScheme})`, () => {
    test.use({ colorScheme });
    test("liste, filtres et fiche", async ({ page }) => {
      const check = async () => {
        await settled(page);
        const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
      };
      await open(page);
      await page.getByRole("button", { name: /^Filtres/ }).click();
      await check();
      await search(page).fill("gouter");
      await row(page, GOUTER.name).click();
      await expect(title(page, GOUTER.name)).toBeVisible();
      await check();
    });
  });
}

test("captures", async ({ page }) => {
  test.skip(!process.env.CAPTURES, "à la demande : CAPTURES=1");
  test.setTimeout(120_000);
  const folder = path.join(__dirname, "../../build/captures-refuges");
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    for (const width of [320, 375, 1280]) {
      await page.setViewportSize({ width, height: width === 1280 ? 800 : 740 });
      await open(page);
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${folder}/liste-${width}-${colorScheme}.png`, fullPage: true });
      await page.getByRole("button", { name: /^Filtres/ }).click();
      await page.screenshot({ path: `${folder}/filtres-${width}-${colorScheme}.png` });
      await search(page).fill("tete rousse");
      await row(page, "Refuge de Tête Rousse").click();
      await expect(title(page, "Refuge de Tête Rousse")).toBeVisible();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${folder}/fiche-${width}-${colorScheme}.png`, fullPage: true });
    }
  }
});
