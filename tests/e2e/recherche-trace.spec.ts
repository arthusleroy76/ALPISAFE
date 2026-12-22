import type { Page } from "@playwright/test";
import { expect, openMap, readCenter, test, type Network } from "./support";

const LABEL = "Rechercher un sommet, un lieu ou un itinéraire";
const bar = (page: Page) => page.getByRole("search").getByRole("searchbox", { name: LABEL });
const sent = (network: Network) =>
  network.requests.filter((r) => /geopf|photon|\/api\/itineraires|overpass/.test(r.url)).map((r) => new URL(r.url));

test("la barre ouvre l'onglet Trace, rien ne part avant Entrée", async ({ page, network }) => {
  await openMap(page);
  await expect(page.getByRole("tab", { name: "Sortie" })).toHaveAttribute("aria-selected", "true");
  // Premier champ de l'onglet : avant l'import GPX et tout autre champ.
  expect(await page.locator(".trace-tab input").first().evaluate((el) => el.getAttribute("type"))).toBe("search");
  await expect(bar(page)).toBeVisible();
  expect((await bar(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await bar(page).pressSequentially("col fictif", { delay: 30 });
  await page.waitForTimeout(600);
  expect(sent(network)).toEqual([]);
  await bar(page).press("Enter");
  await expect(page.getByRole("heading", { name: "Lieux" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Itinéraires", exact: true })).toBeVisible();
  expect(sent(network).some((url) => url.pathname === "/api/itineraires/c2c" && url.searchParams.get("q") === "col fictif")).toBe(true);
  expect(sent(network).some((url) => url.hostname === "overpass-api.de")).toBe(false);
});

test("un lieu recentre la carte, puis ses itinéraires autour se lancent au clic", async ({ page, network }) => {
  await openMap(page);
  await bar(page).fill("col fictif");
  await bar(page).press("Enter");
  await page.getByRole("list", { name: "Lieux" }).getByRole("button", { name: /Col Fictif/ }).click();
  await expect.poll(async () => {
    const { lat, lng } = await readCenter(page);
    return Math.abs(lat - 45.0641) < 0.002 && Math.abs(lng - 6.4079) < 0.002;
  }).toBe(true);
  const before = sent(network).filter((url) => url.searchParams.has("bbox")).length;
  await page.waitForTimeout(400);
  expect(sent(network).filter((url) => url.searchParams.has("bbox")).length).toBe(before);
  await page.getByRole("button", { name: "Itinéraires autour de Col Fictif" }).click();
  const list = page.getByRole("list", { name: "Itinéraires trouvés" });
  await expect(list.getByRole("button").first()).toBeVisible();
  // Chaque ligne a son pictogramme d'activité, masqué aux lecteurs d'écran, et son nom en texte.
  const first = list.getByRole("button").first();
  await expect(first.locator("svg[aria-hidden='true']").first()).toBeVisible();
  expect(((await first.locator("strong").textContent()) ?? "").trim().length).toBeGreaterThan(3);
});

test("un itinéraire trouvé par son nom : faits en pictogrammes avec leur texte, rose des orientations de la source", async ({ page }) => {
  await openMap(page);
  await bar(page).fill("face");
  await bar(page).press("Enter");
  await page.getByRole("list", { name: "Itinéraires camptocamp trouvés" }).getByRole("button", { name: /Face S/ }).click();
  const card = page.getByRole("article");
  await expect(card.getByRole("heading", { name: /Face S/ })).toBeVisible();
  const facts = card.getByRole("list", { name: "Faits de l’itinéraire" });
  await expect(facts.getByRole("listitem").filter({ hasText: /Cotation|Non coté/ })).toHaveCount(1);
  for (const item of await facts.getByRole("listitem").all()) {
    await expect(item.locator("svg[aria-hidden='true']")).toHaveCount(1);
    expect(((await item.textContent()) ?? "").trim().length).toBeGreaterThan(3);
  }
  await expect(card).toContainText("Orientations : S");
  const on = await card.getByTestId("orientation-rose").locator("[data-on='true']").evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-direction")));
  expect(on).toEqual(["S"]);
  await expect(card.getByTestId("orientation-rose").locator("[data-direction]")).toHaveCount(8);
});

test("sans orientation écrite par la source, pas de rose, une phrase", async ({ page }) => {
  await openMap(page);
  await bar(page).fill("face");
  await bar(page).press("Enter");
  await page.getByRole("list", { name: "Itinéraires camptocamp trouvés" }).getByRole("button", { name: /Depuis le Pont d.Arsine/ }).click();
  const card = page.getByRole("article");
  await expect(card).toContainText("Orientations non données par la source");
  await expect(card.getByTestId("orientation-rose")).toHaveCount(0);
  const text = (await card.innerText()).toLowerCase();
  for (const word of ["facile", "sûr", "recommandé"]) expect(text).not.toContain(word);
});

test("à 375 px la barre tient sans défilement horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openMap(page);
  await bar(page).fill("col fictif");
  await bar(page).press("Enter");
  await expect(page.getByRole("heading", { name: "Lieux" })).toBeVisible();
  const overflow = await page.locator("#panel-content").evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const box = await bar(page).boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(375);
});
