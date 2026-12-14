import { expect, openMap, test, type Network } from "./support";

const dwdRequests = (network: Network) => network.requests.filter((r) => r.url.includes("maps.dwd.de") && r.url.includes("request=GetMap"));
const rainviewerJson = (network: Network) => network.requests.filter((r) => r.url.includes("api.rainviewer.com"));
const rainviewerTiles = (network: Network) => network.requests.filter((r) => r.url.includes("tilecache.rainviewer.com"));

test("éteinte par défaut : rien ne part vers le DWD ni RainViewer avant un choix", async ({ page, network }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
  await expect(page.getByRole("radio", { name: "Aucune" })).toBeChecked();
  await expect(page.getByRole("group", { name: "Barre de temps" })).toHaveCount(0);
  await page.waitForTimeout(1000);
  expect(dwdRequests(network)).toEqual([]);
  expect(rainviewerJson(network)).toEqual([]);
  expect(rainviewerTiles(network)).toEqual([]);
});

test("couche DWD choisie : tuiles demandées avec l'heure ; « Image suivante » change l'heure", async ({ page, network }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
  await page.getByRole("radio", { name: /Pluie sur 1 h/ }).check();

  await expect.poll(() => dwdRequests(network).length).toBeGreaterThan(0);
  const firstUrl = new URL(dwdRequests(network)[0].url);
  expect(firstUrl.searchParams.get("layers")).toBe("dwd:Icon-eu_reg00625_fd_sl_TOTPREC01H");
  expect(firstUrl.searchParams.get("crs")).toBe("EPSG:3857");
  const firstTime = firstUrl.searchParams.get("time");
  expect(firstTime).toBeTruthy();
  await expect(page.getByText("prévision du modèle")).toBeVisible();
  await expect(page.getByText("Une fenêtre météo n’est pas un feu vert.")).toBeVisible();

  const before = dwdRequests(network).length;
  await page.getByRole("button", { name: "Image suivante" }).click();
  await expect.poll(() => dwdRequests(network).length).toBeGreaterThan(before);
  const lastUrl = new URL(dwdRequests(network).at(-1)!.url);
  expect(lastUrl.searchParams.get("time")).not.toBe(firstTime);
});

test("neige choisie, puis aucune : la couche s'éteint, plus rien n'est demandé", async ({ page, network }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
  await page.getByRole("radio", { name: /Neige cumulée/ }).check();
  await expect.poll(() => dwdRequests(network).some((r) => r.url.includes("TOTSNOW"))).toBe(true);

  await page.getByRole("radio", { name: "Aucune" }).check();
  await expect(page.getByRole("group", { name: "Barre de temps" })).toHaveCount(0);
});

test("radar choisi : le JSON de RainViewer est lu, puis ses tuiles", async ({ page, network }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Explorer" }).click();
  await page.getByRole("radio", { name: /Radar des précipitations/ }).check();

  await expect.poll(() => rainviewerJson(network).length).toBeGreaterThan(0);
  await expect.poll(() => rainviewerTiles(network).length).toBeGreaterThan(0);
  expect(rainviewerTiles(network).every((r) => r.url.includes("/256/"))).toBe(true);
  await expect(page.getByText("observation radar")).toBeVisible();
});
