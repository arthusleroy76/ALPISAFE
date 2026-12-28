import type { Page } from "@playwright/test";
import { expect, info, openMap, test, type Network, openExplorer, openSearch, searchZone } from "./support";

/**
 * Serveur de parcours construit avec `NEXT_PUBLIC_C2C_URL=off` (projet « sans-camptocamp »,
 * voir playwright.config.ts) : les variables `NEXT_PUBLIC_*` sont figées au build.
 */
const asked = (network: Network) =>
  network.requests.filter((r) => new URL(r.url).pathname.startsWith("/api/itineraires") || new URL(r.url).pathname === "/api/osm").map((r) => new URL(r.url));
const section = (page: Page) => page.getByRole("region", { name: "Itinéraires en ligne" });
const results = (page: Page) => section(page).getByRole("list", { name: "Itinéraires trouvés" }).getByRole("button");

test("camptocamp coupé : seule OpenStreetMap est cherchée et annoncée, rien ne part au relais", async ({ page, network }) => {
  await openMap(page);
  // La liste de la zone n'existe qu'après « Rechercher dans cette zone ».
  await searchZone(page);
  await expect(results(page).first()).toBeVisible();
  await info(section(page)).click();
  const told = section(page).getByText("OpenStreetMap", { exact: false }).first();
  await expect(told).toBeVisible();
  await expect(section(page)).not.toContainText("camptocamp");
  // Le serveur n'est cité que pour les sentiers publiés par des organismes publics, jamais pour cette recherche-ci.
  const announced = (await section(page).innerText()).split(/(?<=\.)\s/).filter((sentence) => sentence.includes("par le serveur"));
  for (const sentence of announced) expect(sentence).toMatch(/^Quand le rectangle cherché touche la zone de .*(DataSud|Haute-Garonne)/);
  for (const pill of await results(page).locator(".pill").allTextContents()) expect(pill).toBe("OpenStreetMap");
  expect(asked(network).map((url) => url.pathname)).toEqual(["/api/osm"]);
});

test("camptocamp coupé : la page Sources ne le cite plus, OpenStreetMap reste", async ({ page }) => {
  await page.goto("/fr/sources");
  await expect(page.getByRole("main")).toContainText("OpenStreetMap via Overpass");
  await expect(page.getByRole("main")).not.toContainText("camptocamp");
});

test("camptocamp coupé : la recherche de lieux ne le cherche pas, ni ne le cite", async ({ page, network }) => {
  await openMap(page);
  await openExplorer(page);
  const search = page.getByRole("search");
  await info(search).click();
  await expect(search).not.toContainText("camptocamp");

  const field = page.getByRole("searchbox", { name: /Nom d’un sommet/ });
  await field.fill("lautaret");
  await field.press("Enter");
  await expect(search.getByRole("button", { name: /Col Fictif|Refuge Fictif/ }).first()).toBeVisible();
  await expect(search).not.toContainText("camptocamp");
  expect(network.requests.some((r) => new URL(r.url).pathname === "/api/itineraires/c2c")).toBe(false);
});

test("camptocamp coupé : la barre de l'onglet Trace cherche des lieux et dit que les itinéraires par nom ne sont pas branchés", async ({ page, network }) => {
  await openMap(page);
  const bar = page.getByRole("search").getByRole("searchbox", { name: "Rechercher un sommet, un lieu ou un itinéraire" });
  await bar.fill("col fictif");
  await bar.press("Enter");
  await expect(page.getByRole("button", { name: /Col Fictif/ })).toBeVisible();
  await expect(page.getByText("Les itinéraires par nom ne sont pas branchés ici", { exact: false })).toBeVisible();
  expect(asked(network)).toEqual([]);
  await page.getByRole("button", { name: /Col Fictif/ }).click();
  await page.getByRole("button", { name: "Itinéraires autour de Col Fictif" }).click();
  await expect(results(page).first()).toBeVisible();
});

test("source coupée : les refuges de refuges.info restent, sans le bloc camptocamp", async ({ page }) => {
  await openMap(page);
  await openSearch(page, "Refuges et cabanes");
  const huts = page.getByRole("region", { name: "Refuges et cabanes" });
  await expect(huts.getByRole("button", { name: "Autour du centre de la carte" })).toBeVisible();
  await expect(huts.getByRole("button", { name: /camptocamp/ })).toHaveCount(0);
});
