import type { Page } from "@playwright/test";
import { expect, test } from "./support";

/** Refonte « Glacier », lot 1 : couleurs, police, formes, en-tête, pied de page et pages de texte. */
const TEXT_PAGES = ["/fr/sources", "/fr/securite", "/fr/marketplace"];

const fontsUsed = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((nodes) => [...new Set(nodes.flatMap((n) => [n, ...n.querySelectorAll("*")]).map((n) => getComputedStyle(n).fontFamily))]);

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`pages de texte, thème ${colorScheme === "light" ? "clair" : "sombre"}`, () => {
    test.use({ colorScheme });
    test("le fond suit le thème, un titre géant, la nappe une seule fois sous lui, un sommaire qui mène aux sections", async ({ page }) => {
      for (const path of TEXT_PAGES) {
        await page.goto(path);
        expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), path).toBe(colorScheme === "light" ? "rgb(255, 255, 255)" : "rgb(0, 0, 0)");
        const title = page.locator("h1");
        expect(await title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)), path).toBeGreaterThanOrEqual(64);
        const nappe = page.locator(".nappe");
        await expect(nappe, path).toHaveCount(1);
        await expect(nappe).toHaveAttribute("aria-hidden", "true");
        expect((await nappe.boundingBox())!.y, `${path} : la nappe est sous le titre, jamais derrière`).toBeGreaterThanOrEqual((await title.boundingBox())!.y + (await title.boundingBox())!.height);
        const summary = page.getByRole("navigation", { name: "Sommaire" });
        const links = summary.getByRole("link");
        expect(await links.count(), path).toBeGreaterThanOrEqual(2);
        for (const link of await links.all()) {
          const href = (await link.getAttribute("href"))!;
          expect(href, path).toMatch(/^#[a-z-]+$/);
          await expect(page.locator(href), `${path} ${href}`).toHaveCount(1);
          expect((await link.boundingBox())!.height, `${path} ${href}`).toBeGreaterThanOrEqual(44);
        }
        expect(await summary.evaluate((el) => getComputedStyle(el).position), path).toBe("sticky");
        await expect(page.locator(".page .button-primary")).toHaveCount(0);
        for (const font of await fontsUsed(page, ".site-header, .page, .site-footer")) expect(font, path).toMatch(/^"Inter Variable"/);
      }
    });
  });
}

test("la page introuvable a la même grammaire : titre géant et nappe sous lui", async ({ page }) => {
  await page.goto("/fr/page-inexistante");
  await expect(page.locator("h1")).toHaveText("Cette page n’est pas sur la carte.");
  await expect(page.locator(".nappe")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "carte des Alpes" })).toBeVisible();
});

test("en-tête : transparent, 66 px, logo en minuscules à gauche, menu en petites capitales à droite", async ({ page }) => {
  await page.goto("/fr/sources");
  const header = await page.locator(".site-header").evaluate((el) => {
    const css = getComputedStyle(el);
    return { height: el.getBoundingClientRect().height, background: css.backgroundColor, border: css.borderBottomWidth, shadow: css.boxShadow };
  });
  expect(header).toEqual({ height: 66, background: "rgba(0, 0, 0, 0)", border: "0px", shadow: "none" });
  const logo = page.locator(".wordmark");
  expect(await logo.evaluate((el) => getComputedStyle(el).textTransform)).toBe("lowercase");
  expect((await logo.boundingBox())!.x).toBeLessThan(80);
  for (const link of await page.locator(".site-header nav a").all()) {
    const style = await link.evaluate((el) => ({ transform: getComputedStyle(el).textTransform, size: parseFloat(getComputedStyle(el).fontSize) }));
    expect(style.transform).toBe("uppercase");
    expect(style.size).toBeLessThanOrEqual(12);
    expect((await link.boundingBox())!.x, "le menu est à droite").toBeGreaterThan(640 - 200);
  }
});

test("pied de page en petits blocs gris : les pages, les sources des données, la mise en garde", async ({ page }) => {
  await page.goto("/fr/securite");
  const footer = page.locator(".site-footer");
  for (const name of ["Carte", "Préparer une sortie", "Marketplace", "Sources et données", "Sécurité et limites"]) {
    const link = footer.getByRole("link", { name, exact: true });
    await expect(link).toBeVisible();
    expect((await link.boundingBox())!.height, name).toBeGreaterThanOrEqual(44);
  }
  await expect(footer).toContainText("OpenStreetMap");
  await expect(footer).toContainText("ne remplace ni l’expérience");
  const blocks = await footer.locator(":scope > div > *").evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().top));
  expect(blocks.length, "plusieurs blocs côte à côte sur ordinateur").toBeGreaterThanOrEqual(3);
  expect(new Set(blocks.map(Math.round)).size, "les blocs sont alignés sur une ligne").toBe(1);
});

test("formes : boutons et bouton de thème en pilule, sans ombre portée", async ({ page }) => {
  await page.goto("/fr/carte");
  for (const selector of [".button >> nth=0", ".theme-toggle"]) {
    const shape = await page.locator(selector).evaluate((el) => ({ radius: getComputedStyle(el).borderTopLeftRadius, shadow: getComputedStyle(el).boxShadow }));
    expect(shape, selector).toEqual({ radius: "75px", shadow: "none" });
  }
});

test("la nappe dérive doucement, et s'arrête avec « réduire les animations »", async ({ page }) => {
  await page.goto("/fr/securite");
  expect(await page.locator(".nappe i").first().evaluate((el) => getComputedStyle(el).animationName)).not.toBe("none");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await page.locator(".nappe i").first().evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
});
