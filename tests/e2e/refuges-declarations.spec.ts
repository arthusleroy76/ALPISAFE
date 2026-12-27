import { fakeCatalogue, FIRST } from "./refuges-fictifs";
import { expect, test } from "./support";

/** Serveur principal : le réseau gardiens est éteint, comme en ligne. */
test("réseau gardiens éteint : la fiche n'a pas de bloc et ne demande rien à la base", async ({ page, network }) => {
  await fakeCatalogue(page);
  await page.goto(`/fr/refuges?fiche=${FIRST.id}`);
  await expect(page.getByRole("heading", { level: 2, name: FIRST.name })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "Selon les organismes publics" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("Déclaré par le refuge")).toHaveCount(0);
  expect(network.requests.filter(({ url }) => /\/(rest|auth)\/v1\/|supabase/.test(url))).toEqual([]);
});
