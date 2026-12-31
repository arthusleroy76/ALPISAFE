import { ACTIONS, expectStopOn, openHome, snapType, swipe, turn } from "./home-support";
import { expect, test } from "./support";

test("sur téléphone : toutes les fonctions, aucune barre horizontale, commandes assez grandes", async ({ page }) => {
  await openHome(page);
  for (const [name] of ACTIONS) {
    const link = page.locator(".actions").getByRole("link", { name, exact: true });
    await expect(link).toBeVisible();
    expect((await link.boundingBox())!.height, name).toBeGreaterThanOrEqual(44);
  }
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  await expect(page.locator(".hero-credit")).toBeInViewport();
  // Un décor qui dépasse élargirait toute la page sur téléphone et pousserait la source hors de l'écran.
  expect(await page.evaluate(() => window.innerWidth)).toBe(page.viewportSize()!.width);
  for (const button of await page.getByRole("button", { name: /Tourner le relief/ }).all()) {
    const size = (await button.boundingBox())!;
    expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("au doigt : le balayage vertical fait défiler, le balayage horizontal tourne le relief", async ({ page }) => {
  await openHome(page);
  const session = await page.context().newCDPSession(page);
  await swipe(session, { x: 330, y: 220 }, { x: -220 });
  await expect.poll(() => turn(page)).not.toBe(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  await expect.poll(() => snapType(page)).toBe("y mandatory");
  for (const nth of [1, 2]) {
    await swipe(session, { x: 200, y: 700 }, { y: -520 });
    await expectStopOn(page, nth);
  }
});

test("page agrandie au pincement : l'arrêt par catégorie se retire, puis revient", async ({ page }) => {
  await openHome(page);
  await expect.poll(() => snapType(page)).toBe("y mandatory");
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setPageScaleFactor", { pageScaleFactor: 2 });
  await expect.poll(() => snapType(page)).toBe("none");
  await session.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1 });
  await expect.poll(() => snapType(page)).toBe("y mandatory");
});

test("une catégorie ouverte depuis le bas de l'accueil s'affiche par son haut", async ({ page }) => {
  await openHome(page);
  await expect.poll(() => snapType(page)).toBe("y mandatory");
  const link = page.locator(".actions").getByRole("link", { name: "Lire le bulletin d’avalanche", exact: true });
  await link.scrollIntoViewIfNeeded();
  await expectStopOn(page, 3);
  await link.tap();
  await expect(page).toHaveURL(/\/fr\/meteo\/avalanche$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("sur téléphone couché, la source du relief ne recouvre ni l'accroche ni sa traduction", async ({ page }) => {
  await openHome(page);
  for (const [width, height] of [[812, 375], [667, 375], [640, 360]]) {
    await page.setViewportSize({ width, height });
    for (const selector of ["h1", ".traduction"]) {
      await expect.poll(async () => {
        const [box, credit] = [(await page.locator(selector).boundingBox())!, (await page.locator(".hero-credit").boundingBox())!];
        return box.y + box.height - credit.y;
      }, { message: `${selector} à ${width} × ${height}` }).toBeLessThanOrEqual(0);
    }
  }
});
