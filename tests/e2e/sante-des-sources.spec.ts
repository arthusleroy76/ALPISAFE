import type { Page } from "@playwright/test";
import { expect, test, type Network } from "./support";

const asked = (network: Network) => network.requests.filter((r) => r.url.includes("/api/sources/etat"));
const section = (page: Page) => page.getByRole("region", { name: "État des sources relayées" });
const button = (page: Page) => section(page).getByRole("button", { name: "Tester les sources maintenant" });
const summary = (page: Page) => section(page).getByRole("status");
const relayed = (page: Page) => section(page).getByRole("list", { name: "Relayées par AlpiSafe" }).getByRole("listitem");
const browser = (page: Page) => section(page).getByRole("list", { name: "Lues par ton navigateur" }).getByRole("listitem");
const row = (page: Page, name: string) => relayed(page).filter({ has: page.getByText(name, { exact: true }) });
const TIME = "\\d{2}\\sh\\s\\d{2}";

test("rien n’est demandé avant le bouton ; ensuite la liste, le résumé et la limite", async ({ page, network }) => {
  const scripts: Array<Promise<string>> = [];
  page.on("response", (response) => {
    if (new URL(response.url()).pathname.endsWith(".js")) scripts.push(response.text().catch(() => ""));
  });
  const listText = async () => (await Promise.all(scripts)).some((source) => source.includes("Lues par ton navigateur"));
  await page.goto("/fr/sources");
  await expect(button(page)).toBeVisible();
  await page.waitForTimeout(600);
  expect(asked(network)).toEqual([]);
  await expect(relayed(page)).toHaveCount(0);
  expect(scripts.length).toBeGreaterThan(0);
  expect(await listText(), "la liste n’est pas chargée avant le clic").toBe(false);

  await button(page).click();
  await expect(summary(page)).toHaveText("13 sources ont répondu, 1 n’est pas testée.");
  await expect(relayed(page)).toHaveCount(14);
  await expect(row(page, "SLF")).toHaveText(new RegExp(`^SLF : a répondu à ${TIME}$`));
  await expect(row(page, "Windy Webcams")).toContainText("non testée ici, pour ne pas entamer son quota");
  await expect(browser(page)).toHaveCount(6);
  await expect(browser(page).first()).toHaveText("Open-Meteo : lue par ton navigateur : AlpiSafe ne voit pas son état");
  await expect(section(page)).toContainText("Test fait par le serveur qui a répondu à cette page");
  expect(asked(network)).toHaveLength(1);
  expect(await listText(), "la liste est chargée au clic").toBe(true);

  // Les mêmes noms que le tableau du haut de la page.
  const table = await page.locator("#tableau tbody th").allTextContents();
  const listed = await section(page).locator("li b").allTextContents();
  for (const name of listed) expect(table).toContain(name);
});

test("chaque ligne porte l’heure de sa lecture, pas celle du test ; sans heure reçue, aucune", async ({ page }) => {
  await page.goto("/fr/sources");
  await button(page).click();
  await expect(row(page, "Météo-France")).toHaveText("Météo-France : a répondu");
  const minutes = async (text: Promise<string | null>) => {
    const [, hour, minute] = (await text)!.match(/(\d{2})\sh\s(\d{2})/)!;
    return Number(hour) * 60 + Number(minute);
  };
  const read = await minutes(row(page, "SLF").textContent());
  const tested = await minutes(section(page).getByText("Test fait par le serveur").textContent());
  expect((tested - read + 1440) % 1440).toBe(5);
});

test("une source coupée est dite en panne pendant que les autres répondent", async ({ page, network }) => {
  network.down.add("snow");
  await page.goto("/fr/sources");
  await button(page).click();
  await expect(summary(page)).toHaveText("12 sources ont répondu, 1 n’a pas répondu, 1 n’est pas testée.");
  await expect(row(page, "SLF, mesures de neige")).toHaveText(new RegExp(`n’a pas répondu \\(essai à ${TIME}\\)`));
  await expect(row(page, "SLF, mesures de neige")).toHaveClass(/notice-warn/);
  await expect(row(page, "AINEVA")).toContainText("a répondu à");
});

test("la route en échec le dit, puis un nouvel essai aboutit", async ({ page, network }) => {
  network.down.add("sources");
  await page.goto("/fr/sources");
  await button(page).click();
  await expect(summary(page)).toHaveText("L’état des sources n’a pas pu être lu. Réessaie dans une minute.");
  await expect(relayed(page)).toHaveCount(0);

  network.down.delete("sources");
  await button(page).click();
  await expect(relayed(page)).toHaveCount(14);
});

test("au clavier et à 360 px : le résumé reçoit le focus, rien ne déborde", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/fr/sources");
  expect((await button(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await button(page).focus();
  await page.keyboard.press("Enter");
  await expect(summary(page)).toContainText("ont répondu");
  await expect(summary(page)).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
