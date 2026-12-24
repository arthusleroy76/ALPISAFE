import { expect, openMap, searchZone, test } from "./support";

/** Second serveur, construit sans `SKITOUR_API_KEY` : rien ne s'affiche, rien ne part. */
test("sans clé Skitour : ni bloc, ni demande, ni relais", async ({ page, network, request }) => {
  await openMap(page);
  await searchZone(page);
  await expect(page.getByRole("region", { name: "Itinéraires en ligne" }).getByRole("list", { name: "Itinéraires trouvés" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Topos de ski sur Skitour" })).toHaveCount(0);
  await page.waitForTimeout(600);
  expect(network.requests.filter((r) => r.url.includes("skitour"))).toEqual([]);
  expect((await request.get("/api/itineraires/skitour?lat=45.3&lng=5.77")).status()).toBe(404);
  await page.goto("/fr/sources");
  await expect(page.getByText("Ce qui part quand tu demandes les topos de Skitour")).toHaveCount(0);
});
