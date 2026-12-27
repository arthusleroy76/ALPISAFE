import { expect, test } from "./support";

/** Serveur principal : réseau gardiens éteint, comme en ligne. */
test("administration des refuges éteinte : 404, et rien dans robots.txt ni dans le plan du site", async ({ page, request }) => {
  const response = await page.goto("/fr/refuges/administration");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Cette page n’est pas sur la carte." })).toBeVisible();
  for (const file of ["/robots.txt", "/sitemap.xml"]) expect(await (await request.get(file)).text()).not.toContain("administration");
});
