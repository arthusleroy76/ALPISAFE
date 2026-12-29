import type { Page } from "@playwright/test";
import { expect, importTrack, openMap, test } from "./support";

const warning = (over: object = {}) => ({
  id: "a", level: 2, type: 9, areas: ["Haute-Savoie"], onset: Date.now() - 3_600_000, expires: Date.now() + 86_400_000, sent: Date.now() - 3_600_000,
  sender: "METEO-FRANCE", description: "Définition fictive.", instruction: "Consigne fictive.", ...over,
});

/** Réponses fictives du relais : les parcours ne sollicitent jamais MeteoAlarm. */
async function relay(page: Page, body: unknown, status = 200) {
  const asked: string[] = [];
  await page.route("**/api/vigilance/fr**", (route) => {
    asked.push(new URL(route.request().url()).search);
    return route.fulfill({ status, json: body });
  });
  return asked;
}

async function open(page: Page, { fold = true } = {}) {
  await page.route((url) => url.hostname === "data.geopf.fr" && url.pathname.startsWith("/geocodage"), (route) => route.fulfill({
    headers: { "access-control-allow-origin": "*" },
    json: { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: [6.87, 45.92] }, properties: { toponym: "Col Fictif", category: ["col"], city: ["Lieu fictif"], depcode: ["74"] } }] },
  }));
  await page.goto("/fr/meteo/avalanche");
  await page.getByRole("searchbox").fill("col fictif");
  await page.getByRole("searchbox").press("Enter");
  await page.getByRole("button", { name: /Col Fictif/ }).click();
  if (fold) await page.locator("summary", { hasText: "Vigilances" }).click();
}

const ok = (warnings: unknown[]) => ({ status: "ok", warnings, updatedAt: Date.now(), readAt: Date.now() });

test("rien ne part avant le clic ; seul le département part ; la vigilance avalanches dit ses limites", async ({ page }) => {
  const asked = await relay(page, ok([warning()]));
  await open(page);
  const block = page.getByTestId("vigilances");
  await expect(block).toContainText("MeteoAlarm ne reçoit rien de toi");
  expect(asked).toEqual([]);
  await block.getByRole("button", { name: "Voir les vigilances" }).click();
  await expect(block).toContainText("Vigilance jaune avalanches");
  await expect(block).toContainText("Définition du niveau par Météo-France : Définition fictive.");
  await expect(block).toContainText("Elle ne remplace pas le bulletin d’estimation du risque d’avalanche du massif.");
  await expect(block).toContainText("Time delays between this website and the www.meteoalarm.org website are possible.");
  expect(asked).toEqual(["?dep=74"]);
});

test("aucune vigilance n'est pas un feu vert ; une panne ne se lit pas comme aucune vigilance", async ({ page }) => {
  await relay(page, ok([]));
  await open(page);
  const block = page.getByTestId("vigilances");
  await block.getByRole("button", { name: "Voir les vigilances" }).click();
  await expect(block).toContainText("Aucune vigilance jaune, orange ou rouge lue pour Haute-Savoie, pour le ");
  await expect(block).toContainText("Cela ne dit rien du danger en montagne.");
  await relay(page, { status: "failed" }, 502);
  await block.getByRole("button", { name: "Voir les vigilances" }).click();
  await expect(block.getByRole("alert")).toContainText("Vigilances non lues : le flux n’a pas répondu.");
  await expect(block).not.toContainText("Aucune vigilance");
});

test("synthèse : « Rassembler » les demande ; orange en tête, jaune après la ligne du bulletin d'avalanche", async ({ page }) => {
  const lower = async () => (await page.getByTestId("synthesis-vigilances").boundingBox())!.y > (await page.getByTestId("synthesis-avalanche").boundingBox())!.y;
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  const synthesis = page.getByTestId("synthesis");
  const open = synthesis.getByRole("button", { name: /Synthèse de la sortie/ });
  if ((await open.getAttribute("aria-expanded")) !== "true") await open.click();
  const gather = synthesis.getByRole("button", { name: "Rassembler les infos" });

  await relay(page, ok([warning()]));
  await gather.click();
  await expect(page.getByTestId("synthesis-vigilances")).toContainText("Vigilance jaune avalanches");
  expect(await lower()).toBe(true);

  await relay(page, ok([warning({ level: 3 })]));
  await gather.click();
  await expect(page.getByTestId("synthesis-vigilances")).toContainText("Vigilance orange avalanches");
  expect(await lower()).toBe(false);
});

test("sortie de deux jours partant aujourd'hui : la vigilance orange de demain est dite, en tête", async ({ page }) => {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
  await relay(page, ok([warning({ level: 3, onset: Date.now() + 86_400_000, expires: Date.now() + 2 * 86_400_000 })]));
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByLabel("Date de départ").fill(today);
  await page.getByLabel("Nombre de jours").fill("2");
  const synthesis = page.getByTestId("synthesis");
  const open = synthesis.getByRole("button", { name: /Synthèse de la sortie/ });
  if ((await open.getAttribute("aria-expanded")) !== "true") await open.click();
  await synthesis.getByRole("button", { name: "Rassembler les infos" }).click();
  const block = page.getByTestId("synthesis-vigilances");
  await expect(block).toContainText("Vigilance orange avalanches");
  await expect(block).not.toContainText("Aucune vigilance");
});

test("réseau coupé avant l'ouverture du bloc : la page reste, et le dit", async ({ page, context }) => {
  await open(page, { fold: false });
  await context.setOffline(true);
  await page.locator("summary", { hasText: "Vigilances" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Vigilances non lues" })).toBeVisible();
  await expect(page.locator("summary", { hasText: "Vigilances" })).toBeVisible();
});
