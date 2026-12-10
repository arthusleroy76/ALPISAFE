import { expect, openMap, test } from "./support";

const section = (page: import("@playwright/test").Page) => page.getByRole("region", { name: "Domaines skiables" });

test("rien ne part sans un geste ; la recherche dit ce qu'elle envoie et ce que les données ne disent pas", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => { if (request.url().includes("winter_sports") || decodeURIComponent(request.url()).includes("winter_sports")) asked.push(request.url()); });
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
  const ski = section(page);
  await expect(ski).toContainText("OpenStreetMap");
  expect(asked).toEqual([]);

  await ski.getByRole("button", { name: "Chercher autour du centre de la carte" }).click();
  const list = ski.getByRole("list", { name: "Domaines trouvés" });
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(list.getByRole("listitem").first()).toContainText("Domaine fictif du Col");
  await expect(list.getByRole("listitem").nth(1)).toContainText("Domaine sans nom");
  await expect(ski).toContainText("1 piste de ski alpin");
  for (const words of [/ni l’ouverture/i, /ni l’enneigement/i]) await expect(ski).toContainText(words);
  expect(asked).toHaveLength(1);
  const text = (await ski.innerText()).toLowerCase();
  for (const word of ["sûr", "ouvert aujourd", "rouge"]) expect(text).not.toContain(word);
});

test("un domaine se montre sur la carte ; Overpass occupé se dit sans vider la carte", async ({ page, network }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
  const ski = section(page);
  await ski.getByRole("button", { name: "Chercher autour du centre de la carte" }).click();
  await ski.getByRole("button", { name: /Montrer Domaine fictif du Col/ }).click();
  await expect(page.getByTestId("map-center")).toContainText("45.99");

  network.down.add("osm-busy");
  await ski.getByRole("button", { name: "Chercher autour du centre de la carte" }).click();
  await expect(ski.getByRole("alert")).toContainText("Overpass est occupé");
});
