import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { de } from "../../src/shared/i18n/refuges/de";
import { en } from "../../src/shared/i18n/refuges/en";
import { es } from "../../src/shared/i18n/refuges/es";
import { fr, type RefugesWords } from "../../src/shared/i18n/refuges/fr";
import { it } from "../../src/shared/i18n/refuges/it";
import { expect, settled, test } from "./support";

/** Refuges & Abris en cinq langues, sur le serveur où `NEXT_PUBLIC_REFUGES_LANGUES` les ouvre toutes. */
const GOUTER = { id: "rfa813d3e9000", name: "Refuge du Goûter" };
const LANGUAGES = { en, it, es, de };
const NAMES = ["Français", "English", "Italiano", "Español", "Deutsch"];

/** Les massifs français sont des noms : ils restent tels quels partout où ils s'affichent. */
const MASSIFS = (JSON.parse(readFileSync("public/data/refuges/points.json", "utf8")) as { massifs: string[] }).massifs;

const view = (page: Page) => page.locator(".catalogue");
const rows = (page: Page) => page.locator(".catalogue-list li button");

async function open(page: Page, address: string, words: RefugesWords) {
  await page.goto(address);
  await expect(view(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await expect(page.getByText(words.page.loading)).toHaveCount(0);
}

/** Toute phrase française des mots, coupée à ses emplacements, que la langue n'écrit pas elle-même. */
function frenchOnly(words: RefugesWords): string[] {
  const leaves = (value: unknown): string[] => (typeof value === "string" ? [value] : Object.values(value as object).flatMap(leaves));
  const own = leaves(words).join("\n");
  return [...new Set(leaves({ ...fr, official: { ...fr.official, sourceNames: {}, natures: {} } })
    .flatMap((text) => text.split(/\{\w+\}/)).map((part) => part.trim()).filter((part) => part.length >= 4 && !own.includes(part)))];
}

/** Le texte lu à l'écran et les noms accessibles, sans les noms des lieux ni le choix de langue. */
const readable = (page: Page) => page.evaluate(() => {
  const data = document.querySelectorAll<HTMLElement>(".catalogue-list strong, .catalogue-sheet h2, .sheet-official strong, .catalogue-languages");
  data.forEach((node) => (node.style.display = "none"));
  const labels = [...document.querySelectorAll("body [aria-label], body [title], body [placeholder]")]
    .flatMap((node) => ["aria-label", "title", "placeholder"].map((name) => node.getAttribute(name) ?? ""));
  const text = [document.title, document.body.innerText, ...labels].join("\n");
  data.forEach((node) => (node.style.display = ""));
  return text;
});

async function expectNoFrench(page: Page, words: RefugesWords) {
  const text = await readable(page);
  const rest = [GOUTER.name, ...MASSIFS].reduce((left, name) => left.replaceAll(name, ""), text);
  // Chaque trouvaille avec sa ligne, pour la situer.
  const found = frenchOnly(words).flatMap((part) =>
    rest.split("\n").filter((line) => !line.startsWith(words.page.otherNames.split("{")[0])).filter((line) => new RegExp(`(?<![\\p{L}])${part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u").test(line)).map((line) => `${part} → ${line}`));
  expect(found).toEqual([]);
}

const axe = async (page: Page) => {
  await settled(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((violation) => `${violation.id} ${violation.nodes[0]?.target}`)).toEqual([]);
};
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const [locale, words] of Object.entries(LANGUAGES)) {
  const address = `/${locale}/refuges`;

  test(`${locale} : liste, filtres et fiche dans la langue, sans français hors des données`, async ({ page }) => {
    await open(page, address, words);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(words.page.title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${address}$`));
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute("href", /\/fr\/refuges$/);
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(6);
    await expect(page.getByRole("link", { name: words.frame.skip })).toHaveCount(1);
    await expect(page.locator(".site-header").getByRole("link", { name: words.frame.restInFrench })).toHaveAttribute("hreflang", "fr");
    await expect(rows(page)).toHaveCount(30);
    await expectNoFrench(page, words);

    await page.locator(".catalogue-panel .fold-toggle").click();
    await page.getByRole("combobox", { name: words.page.country }).selectOption("AD");
    const andorra = new Intl.DisplayNames([locale], { type: "region" }).of("AD")!;
    await expect(rows(page).first()).toContainText(andorra);
    await expectNoFrench(page, words);
    await page.getByRole("button", { name: words.page.reset }).click();

    await page.getByRole("searchbox", { name: words.page.search }).fill("gouter");
    await rows(page).filter({ hasText: GOUTER.name }).first().click();
    await expect(page).toHaveURL(new RegExp(`${address}\\?fiche=${GOUTER.id}$`));
    await expect(page.getByRole("heading", { level: 2, name: GOUTER.name })).toBeFocused();
    const sheet = page.getByRole("region", { name: words.sheet });
    await expect(sheet.getByRole("heading", { name: words.official.title })).toBeVisible();
    await expect(sheet.locator(".sheet-official li").first()).toContainText(words.official.sourceNames.ign);
    await expect(page.getByRole("img", { name: words.frame.marker.replace("{name}", GOUTER.name) })).toBeVisible();
    await expectNoFrench(page, words);
    await axe(page);
    await page.getByRole("button", { name: words.page.back }).click();
    await expect(page).toHaveURL(new RegExp(`${address}$`));
  });

  test(`${locale} : à 320 et 412 px, clair et sombre, rien ne déborde`, async ({ page }) => {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      for (const width of [320, 412]) {
        await page.setViewportSize({ width, height: 800 });
        await open(page, address, words);
        await page.locator(".catalogue-panel .fold-toggle").click();
        expect(await overflow(page), `${width} ${colorScheme}`).toBeLessThanOrEqual(0);
        const small = await page.locator(".catalogue-languages a, .site-header a, .site-header button").evaluateAll((nodes) =>
          nodes.filter((n) => n.getBoundingClientRect().height < 44 || n.getBoundingClientRect().width < 44).map((n) => n.textContent));
        expect(small).toEqual([]);
        await open(page, `${address}?fiche=${GOUTER.id}`, words);
        await expect(page.getByRole("heading", { level: 2, name: GOUTER.name })).toBeVisible();
        expect(await overflow(page), `fiche ${width} ${colorScheme}`).toBeLessThanOrEqual(0);
      }
      await axe(page);
    }
  });
}

test("changer de langue garde la fiche ouverte, français compris", async ({ page }) => {
  await open(page, `/fr/refuges?fiche=${GOUTER.id}`, fr);
  const choose = (label: string) => page.getByRole("navigation", { name: label });
  await expect(choose("Langue").getByRole("link")).toHaveText(NAMES);
  await expect(choose("Langue").locator('[aria-current="page"]')).toHaveText("Français");
  let current: RefugesWords = fr;
  for (const [name, locale, words] of [["Deutsch", "de", de], ["English", "en", en], ["Español", "es", es], ["Italiano", "it", it], ["Français", "fr", fr]] as const) {
    await choose(current.frame.languages).getByRole("link", { name }).click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/refuges\\?fiche=${GOUTER.id}$`));
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.getByRole("heading", { level: 2, name: GOUTER.name })).toBeVisible();
    current = words;
  }
});

test("hors de la page des refuges, rien n’est traduit", async ({ page }) => {
  expect((await page.request.get("/en/carte")).status()).toBe(404);
  await page.goto("/fr/sources");
  await expect(page.locator(".catalogue-languages")).toHaveCount(0);
});

for (const width of [320, 375]) {
  test(`à ${width} px, l'en-tête traduit tient sur une ligne : le bouton de thème ne passe pas sur le titre`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    for (const locale of Object.keys(LANGUAGES)) {
      await page.goto(`/${locale}/refuges`);
      const header = page.locator(".site-header");
      const middle = async (selector: string) => {
        const box = (await header.locator(selector).boundingBox())!;
        return box.y + box.height / 2;
      };
      expect(Math.abs((await middle(".theme-toggle")) - (await middle(".wordmark"))), locale).toBeLessThan(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), locale).toBeLessThanOrEqual(0);
    }
  });
}
