import type { Page, Route } from "@playwright/test";
import { expect, openMap, openSearch, seeWholeArc, test } from "./support";

/** Données fictives — ne pas utiliser pour une sortie. */
function body(service: { name: string; url: string }, zone: string, expired: boolean, startsInHours = -2) {
  const hour = 3_600_000;
  const now = Date.now() - (expired ? 120 * hour : 0);
  return {
    status: "ok", receivedAt: Date.now(),
    bulletins: [{
      id: "fictif", publishedAt: now - 2 * hour, validFrom: now + startsInHours * hour, validTo: now + (startsInHours + 24) * hour, nextUpdate: null,
      regions: [zone], attribution: [service],
      ratings: [{ level: 2, word: "limité", subdivision: "", period: "all_day", elevation: "au-dessus de 2000 m" }],
      problems: [{ type: "wind_slab", label: "Neige soufflée", period: "all_day", elevation: "au-dessus de 2000 m", aspects: ["N"], text: "Problème fictif." }],
      sections: [{ heading: "Activité avalancheuse", text: "Activité fictive." }],
      rings: [[[[5, 43], [15, 43], [15, 48], [5, 48], [5, 43]]]],
    }],
  };
}

const block = (page: Page) => page.getByRole("region", { name: "Bulletin d’avalanche" });

/** La vue de tout l'arc est centrée sur la Lombardie. */
async function openAtLombardy(page: Page) {
  await openMap(page);
  await seeWholeArc(page);
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
}

test("Lombardie : AINEVA proposé, demandé au clic avec le seul numéro de région, administration citée", async ({ page }) => {
  const asked: string[] = [];
  await page.route("**/api/avalanche/it**", (route) => {
    asked.push(new URL(route.request().url()).search);
    return route.fulfill({ json: body({ name: "ARPA Lombardia", url: "https://bollettini.aineva.it" }, "Zone fictive de Lombardie", false) });
  });
  await openAtLombardy(page);
  await expect(block(page).locator("option").first()).toHaveText("Selon le point : Lombardie, Italie (AINEVA)");
  expect(asked).toEqual([]);
  await block(page).getByRole("button", { name: "Voir le bulletin AINEVA pour ce point" }).click();
  await expect(block(page)).toContainText("Bulletin officiel de");
  await expect(block(page)).toContainText("ARPA Lombardia");
  await expect(block(page)).toContainText("Publié le");
  await expect(block(page)).toContainText("Valable du");
  await expect(block(page)).toContainText("Degré 2 sur 5 : limité");
  await expect(block(page)).toContainText("Activité fictive.");
  await expect(block(page)).toContainText("pas d’une pente");
  await expect(block(page).getByRole("link", { name: "AINEVA", exact: true })).toHaveAttribute("href", "https://bollettini.aineva.it");
  await expect(block(page).getByRole("link", { name: "CC BY 4.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
  expect(asked).toEqual(["?region=IT-25"]);
});

test("AINEVA en panne : l'état est dit, rien à la place, et on peut recommencer", async ({ page }) => {
  await page.route("**/api/avalanche/it**", (route) => route.fulfill({ status: 502, json: { status: "failed" } }));
  await openAtLombardy(page);
  await block(page).getByRole("button", { name: "Voir le bulletin AINEVA pour ce point" }).click();
  await expect(block(page).getByRole("alert")).toContainText("indisponible");
  await expect(block(page)).not.toContainText("Degré");
  await expect(block(page).getByRole("button", { name: "Réessayer" })).toBeVisible();
});

test("Val d'Aran expiré : la date d'expiration et la validité, aucun degré", async ({ page }) => {
  await page.route("**/api/avalanche/aran", (route) => route.fulfill({
    json: body({ name: "Lauegi, Conselh Generau d’Aran", url: "https://lauegi.report" }, "Zone fictive d’Aran", true),
  }));
  await openAtLombardy(page);
  await page.getByLabel("Source du bulletin").selectOption({ label: "Val d’Aran (Lauegi)" });
  await block(page).getByRole("button", { name: "Voir le bulletin du Val d’Aran pour ce point" }).click();
  await expect(block(page)).toContainText("Bulletin expiré depuis le");
  await expect(block(page)).toContainText("Il était valable à partir du");
  await expect(block(page)).not.toContainText("Degré");
  await expect(block(page)).not.toContainText("Activité fictive.");
  await expect(block(page).getByRole("link", { name: "Lire le bulletin officiel" })).toHaveAttribute("href", "https://lauegi.report");
});

const lombardy = { name: "ARPA Lombardia", url: "https://bollettini.aineva.it" };
const ask = (page: Page) => block(page).getByRole("button", { name: "Voir le bulletin AINEVA pour ce point" }).click();

test("changer de région après lecture : la réponse de Lombardie ne reste pas sous le Piémont", async ({ page }) => {
  const asked: string[] = [];
  await page.route("**/api/avalanche/it**", (route) => {
    asked.push(new URL(route.request().url()).search);
    return route.fulfill({ json: body(lombardy, "Zone fictive de Lombardie", false) });
  });
  await openAtLombardy(page);
  await ask(page);
  await expect(block(page)).toContainText("Zone fictive de Lombardie");
  await page.getByLabel("Source du bulletin").selectOption({ label: "Piémont, Italie (AINEVA)" });
  await expect(block(page).getByRole("button", { name: "Voir le bulletin AINEVA pour ce point" })).toBeVisible();
  await expect(block(page)).not.toContainText("Zone fictive de Lombardie");
  await expect(block(page)).not.toContainText("Degré");
  expect(asked).toEqual(["?region=IT-25"]);
});

test("publié le soir pour le lendemain : annoncé pas encore en vigueur", async ({ page }) => {
  await page.route("**/api/avalanche/it**", (route) => route.fulfill({ json: body(lombardy, "Zone fictive de Lombardie", false, 7) }));
  await openAtLombardy(page);
  await ask(page);
  await expect(block(page)).toContainText("n’est pas encore en vigueur");
  await expect(block(page)).toContainText("Valable du");
});

test("aucun bulletin reçu : dit tel quel, sans degré", async ({ page }) => {
  await page.route("**/api/avalanche/it**", (route) => route.fulfill({ json: { status: "ok", receivedAt: Date.now(), bulletins: [] } }));
  await openAtLombardy(page);
  await ask(page);
  await expect(block(page)).toContainText("Aucun bulletin en cours n’a été reçu d’AINEVA");
  await expect(block(page)).not.toContainText("Degré");
});

test("point hors des zones reçues : dit tel quel, sans degré", async ({ page }) => {
  const elsewhere = body(lombardy, "Zone fictive de Lombardie", false);
  elsewhere.bulletins[0].rings = [[[[0, 0], [1, 0], [1, 1], [0, 0]]]];
  await page.route("**/api/avalanche/it**", (route) => route.fulfill({ json: elsewhere }));
  await openAtLombardy(page);
  await ask(page);
  await expect(block(page)).toContainText("Aucun bulletin de cette région ne couvre ce point");
  await expect(block(page)).not.toContainText("Degré");
});

test.describe("réseau qui lâche", () => {
  test.use({ serviceWorkers: "block" });

  test("la section ne charge pas : le lien officiel reste et la page tient", async ({ page }) => {
    await openAtLombardy(page);
    await expect(block(page).getByRole("button", { name: "Voir le bulletin AINEVA pour ce point" })).toBeVisible();
    await page.reload();
    await openMap(page);
    await seeWholeArc(page);
    await page.getByRole("tab", { name: "Conditions" }).click();
    // Tout JavaScript demandé à partir d'ici échoue : les zones et la section Italie ne chargent pas.
    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
    await page.getByLabel("Source du bulletin").selectOption({ label: "Val d’Aran (Lauegi)" });
    await expect(block(page).getByRole("alert")).toContainText("n’a pas chargé");
    await expect(block(page).getByRole("link", { name: "Lire le bulletin officiel" })).toHaveAttribute("href", "https://lauegi.report");
  });
});

/** Le seul fichier JavaScript qui contient les micro-régions italiennes : retardé ou coupé selon `then`. */
const onZonesFile = (page: Page, then: (route: Route) => Promise<void>) =>
  page.route("**/_next/static/**/*.js", async (route) => {
    const response = await route.fetch();
    if ((await response.text()).includes("IT-23-AO-21")) return then(route);
    return route.fulfill({ response });
  });

/** Le point de vue « Mercantour » est en Italie, mais l'esquisse grossière de la France le couvre. */
async function takeMercantour(page: Page) {
  await openMap(page);
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Mercantour/ }).click();
  await expect(page.getByTestId("map-center")).toContainText("44.1400, 7.3500");
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
}

test("un bulletin lu reste quand le nouveau point tombe dans la même région", async ({ page }) => {
  let asked = 0;
  await page.route("**/api/avalanche/it**", (route) => { asked += 1; return route.fulfill({ json: body(lombardy, "Zone fictive de Lombardie", false) }); });
  await openAtLombardy(page);
  await ask(page);
  await expect(block(page)).toContainText("Zone fictive de Lombardie");
  const before = await page.getByTestId("map-center").textContent();
  const box = (await page.locator("canvas.maplibregl-canvas").boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 14, y, { steps: 8 });
  await page.waitForTimeout(300);
  await page.mouse.up();
  await expect(page.getByTestId("map-center")).not.toHaveText(before!);
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await expect(block(page).locator("option").first()).toHaveText("Selon le point : Lombardie, Italie (AINEVA)");
  await expect(block(page)).toContainText("Zone fictive de Lombardie");
  expect(asked).toBe(1);
});

test.describe("zones italiennes lentes ou absentes", () => {
  test.use({ serviceWorkers: "block" });
  // Un fichier encore relayé quand le parcours finit ferait échouer un test dont toutes les attentes sont passées.
  test.afterEach(({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

  test("pendant la recherche, aucune source n'est proposée et rien ne se lit", async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    await onZonesFile(page, async (route) => { await held; await route.continue(); });
    await takeMercantour(page);
    await expect(block(page).getByRole("status").filter({ hasText: "Recherche de la zone du bulletin" })).toBeVisible();
    await expect(block(page).locator("option").first()).toHaveText("Selon le point : aucune");
    await expect(block(page).getByRole("button", { name: /Voir le bulletin|Lire le bulletin/ })).toHaveCount(0);
    await expect(block(page).getByLabel("Massif")).toHaveCount(0);
    await expect(page.getByTestId("bulletin-uncovered")).toHaveCount(0);
    release();
    await expect(block(page).locator("option").first()).toHaveText("Selon le point : Piémont, Italie (AINEVA)");
  });

  test("fichier des zones en échec : dit à l'écran, aucune source d'office, le choix reste", async ({ page }) => {
    await onZonesFile(page, (route) => route.abort());
    await takeMercantour(page);
    await expect(block(page)).toContainText("Les zones d’Italie et du Val d’Aran n’ont pas chargé");
    await expect(block(page)).toContainText("Ce n’est pas une absence de danger");
    await expect(block(page).getByRole("link", { name: /Annuaire officiel/ })).toHaveAttribute("href", "https://www.avalanches.org/about/#members");
    await expect(block(page).locator("option").first()).toHaveText("Selon le point : aucune");
    await expect(block(page).getByRole("button", { name: /Voir le bulletin/ })).toHaveCount(0);
    await page.getByLabel("Source du bulletin").selectOption({ label: "Piémont, Italie (AINEVA)" });
    await expect(block(page).getByRole("button", { name: "Voir le bulletin AINEVA pour ce point" })).toBeVisible();
    await expect(block(page)).not.toContainText("aucune source n’est proposée");
    await expect(block(page)).toContainText("AlpiSafe n’a pas pu vérifier que cette source est celle de ton point");
  });
});
