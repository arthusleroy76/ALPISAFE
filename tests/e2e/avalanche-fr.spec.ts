import type { Page } from "@playwright/test";
import { chooseSource, expect, info, openMap, test, type Network } from "./support";

const asked = (network: Network) => network.requests.filter((r) => r.url.includes("/api/avalanche/fr") || r.url.includes("meteofrance"));
const section = (page: Page) => page.getByRole("region", { name: "Bulletin d’avalanche" });
const show = (page: Page) => section(page).getByRole("button", { name: "Voir le bulletin du massif" });

async function openWeather(page: Page) {
  await openMap(page);
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await chooseSource(page, "france");
}

test("rien ne part avant le choix du massif ; le bulletin est daté, nuancé, lié et sourcé", async ({ page, network }) => {
  await openWeather(page);
  await info(section(page)).click();
  await expect(section(page).getByText("seul le numéro du massif part", { exact: false })).toBeVisible();
  // Le centre de la carte est dans le Beaufortain : proposé, mais rien n'est demandé. Sans massif, pas de demande possible.
  await expect(section(page).getByLabel("Massif")).toHaveValue("5");
  await section(page).getByLabel("Massif").selectOption({ label: "Choisir un massif" });
  await expect(show(page)).toBeDisabled();
  await page.waitForTimeout(400);
  expect(asked(network)).toEqual([]);

  await section(page).getByLabel("Massif").selectOption({ label: "Belledonne" });
  await show(page).click();
  await expect(section(page).getByText("BERA, bulletin d’estimation du risque d’avalanche")).toBeVisible();
  await expect(section(page).getByText("Source : Météo-France (BERA)", { exact: false })).toBeVisible();
  await expect(section(page).getByText("Degré 3 sur 5 : marqué, au-dessus de 2100 m, évoluant vers 2 (limité)")).toBeVisible();
  await expect(section(page).getByText("Degré 2 sur 5 : limité, en dessous de 2100 m")).toBeVisible();
  await expect(section(page).getByText("Pentes les plus dangereuses : N, NE, NO")).toBeVisible();
  const rose = section(page).getByTestId("orientation-rose");
  await expect(rose).toBeVisible();
  const letter = await rose.locator("text").first().evaluate((el) => Number(el.getAttribute("font-size")) * (el as SVGTextElement).getScreenCTM()!.a);
  expect(letter, "les lettres de la rose se lisent").toBeGreaterThanOrEqual(11);
  // Deux niveaux, l'évolution du premier : trois pictogrammes de degré au moins.
  expect(await section(page).locator(".danger-icon").count()).toBeGreaterThanOrEqual(3);
  await expect(section(page).getByText(/à \d\d\sh\s\d\d, heure de Paris/).first()).toBeVisible();
  await expect(section(page).getByText("pas d’une pente en particulier", { exact: false })).toBeVisible();
  await expect(section(page).getByText("Tendance fictive.")).toBeVisible();
  await expect(section(page).getByText(/^Degré maximal annoncé : \d sur 5/)).toBeVisible();
  await expect(section(page).getByRole("link", { name: "Lire le BERA sur meteofrance.com" })).toHaveAttribute("href", "https://meteofrance.com/meteo-montagne");
  await expect(section(page).getByRole("link", { name: "Licence Ouverte 2.0" })).toHaveAttribute("href", "https://www.etalab.gouv.fr/licence-ouverte-open-licence");

  const relay = asked(network).map((r) => new URL(r.url));
  expect(relay).toHaveLength(1);
  expect(Object.fromEntries(relay[0].searchParams)).toEqual({ massif: "8" });
  expect(network.requests.some((r) => r.url.includes("cle-factice"))).toBe(false);

  // Un autre massif : l'ancien bulletin disparaît, rien ne part sans le bouton.
  await section(page).getByLabel("Massif").selectOption({ label: "Mont-Blanc" });
  await expect(section(page).getByText("Degré 3 sur 5", { exact: false })).toHaveCount(0);
  expect(asked(network)).toHaveLength(1);
  expect(network.unexpected).toEqual([]);
});

test("un bulletin expiré n'est pas montré", async ({ page, network }) => {
  network.down.add("bra-expired");
  await openWeather(page);
  await section(page).getByLabel("Massif").selectOption({ label: "Belledonne" });
  await show(page).click();
  await expect(section(page).getByText("n’est plus valable", { exact: false })).toBeVisible();
  await expect(section(page).getByText("Degré 3 sur 5", { exact: false })).toHaveCount(0);
});

test("sans bulletin ou sans réponse, AlpiSafe le dit sans rien combler", async ({ page, network }) => {
  network.down.add("bra-none");
  await openWeather(page);
  await section(page).getByLabel("Massif").selectOption({ label: "Belledonne" });
  await show(page).click();
  await expect(section(page).getByRole("status").filter({ hasText: "pas de bulletin pour ce massif" })).toBeVisible();
  await expect(section(page).getByText("Cela ne dit rien du danger", { exact: false })).toBeVisible();

  network.down.delete("bra-none");
  network.down.add("bra");
  await section(page).getByLabel("Massif").selectOption({ label: "Vanoise" });
  await show(page).click();
  await expect(section(page).getByRole("alert")).toContainText("Bulletin indisponible");
  await expect(section(page).getByText(/Degré \d sur 5/)).toHaveCount(0);
  network.down.delete("bra");
  await section(page).getByRole("button", { name: "Réessayer" }).click();
  await expect(section(page).getByText(/Degré \d sur 5/).first()).toBeVisible();
});

test("les rubriques du bulletin sont datées, avec unités, sans déborder à 375 px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openWeather(page);
  await section(page).getByLabel("Massif").selectOption({ label: "Belledonne" });
  await show(page).click();
  for (const name of ["Situations avalancheuses typiques", "Neige fraîche à 1800 m", "Épaisseur de neige hors-piste", "Qualité de la neige", "Météo du bulletin", "Degré maximal des sept derniers jours"]) {
    await expect(section(page).getByRole("heading", { name })).toBeVisible();
  }
  await expect(section(page).getByText("neige ventée")).toBeVisible();
  const fresh = section(page).getByRole("table", { name: /Neige fraîche/ });
  await expect(fresh.getByRole("row").filter({ hasText: "analyse" })).toHaveCount(4);
  await expect(fresh.getByRole("row").filter({ hasText: "prévision" })).toHaveCount(2);
  await expect(section(page).getByRole("table", { name: /Épaisseur/ }).getByRole("row", { name: /2500\s+m/ })).toContainText("111");
  await expect(section(page).getByRole("table", { name: /Météo/ })).toContainText("km/h");
  await expect(section(page).getByRole("table", { name: /sept derniers jours/ }).getByRole("row")).toHaveCount(8);
  await expect(section(page).getByText("pas une mesure à un endroit précis", { exact: false })).toHaveCount(2);
  for (const table of await section(page).getByRole("table").all()) {
    expect(await table.evaluate((el) => el.scrollWidth - el.parentElement!.clientWidth)).toBeLessThanOrEqual(0);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test("sur la carte, le « i » de la source est à côté de son libellé, pas seul sous la liste", async ({ page }) => {
  await openWeather(page);
  const list = (await page.getByLabel("Source du bulletin").boundingBox())!;
  const info = (await page.getByRole("button", { name: /^Choix de la source/ }).boundingBox())!;
  expect(info.y + info.height / 2).toBeLessThan(list.y);
});
