import { expect, test } from "./support";

/** Pages de texte compactes : le contenu utile se voit dès l'arrivée, sans défilement. */
const PAGES = ["/fr/securite", "/fr/sources", "/fr/outils"];
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
];

for (const size of SIZES) {
  test.describe(`${size.width}×${size.height}`, () => {
    test.use({ viewport: size });
    for (const path of PAGES) {
      test(`${path} : le texte commence dans les 55 % du haut de la fenêtre`, async ({ page }) => {
        await page.goto(path);
        const first = page.locator(".page-text > p, .page-text > section p").first();
        const top = (await first.boundingBox())!.y;
        expect(top, `${path} : texte à ${Math.round(top)} px sur ${size.height}`).toBeLessThanOrEqual(size.height * 0.55);
        const title = page.locator("h1");
        expect(await title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)), path).toBeLessThanOrEqual(80);
        expect((await page.locator(".nappe").boundingBox())!.height, path).toBeLessThanOrEqual(80);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${path} : pas de défilement horizontal`).toBe(true);
      });
    }
  });
}

test("le titre des outils tient sur 2 lignes à 1280 px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/fr/outils");
  const lines = await page.locator("h1").evaluate((el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
  expect(lines).toBeLessThanOrEqual(2);
});

test("le tableau des sources prend toute la largeur du corps et défile dans son conteneur", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/fr/sources");
  const body = (await page.locator(".page-body").boundingBox())!;
  const scroller = page.locator(".table-scroll").first();
  expect((await scroller.boundingBox())!.width).toBeGreaterThan(body.width * 0.9);
  await expect(scroller).toHaveAttribute("aria-label", /.+/);
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await scroller.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
});

for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
  test(`${size.width} px : un lien du sommaire amène le titre visé sous le bandeau collant, pas dessous`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/fr/sources");
    for (const id of ["cotation", "part", "garanties"]) {
      await page.locator(`.page-summary a[href="#${id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect
        .poll(async () => {
          const band = (await page.locator(".page-summary").boundingBox())!;
          const head = (await page.locator(`#${id}`).boundingBox())!;
          return head.y - (band.y + band.height);
        }, { message: id })
        .toBeGreaterThanOrEqual(0);
    }
  });
}
