import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support";

/** La bulle qui porte le détail d'envoi, sur « Cartes météo ». */
const tip = (page: Page) => page.locator("p.hint").filter({ hasText: "Image météo demandée" }).getByRole("button", { name: "Ce qui part : plus d’infos" });
const bubble = (page: Page) => page.locator(".info-bubble").filter({ hasText: "la zone et l’heure demandées" });

async function ouvrir(page: Page) {
  await page.goto("/fr/meteo/cartes");
  await expect(page.getByText("Image météo demandée à ton choix seulement")).toBeVisible();
  await expect(bubble(page)).toBeHidden();
  await tip(page).scrollIntoViewIfNeeded();
}

async function echapRendLeFocus(page: Page, bouton: Locator) {
  await page.keyboard.press("Escape");
  await expect(bubble(page)).toBeHidden();
  await expect(bouton).toBeFocused();
}

test("le détail d'envoi s'ouvre au clic, Échap le ferme et rend le focus", async ({ page }) => {
  await ouvrir(page);
  await tip(page).click();
  await expect(bubble(page)).toBeVisible();
  await echapRendLeFocus(page, tip(page));
});

test("le détail d'envoi s'ouvre au clavier", async ({ page }) => {
  await ouvrir(page);
  await tip(page).focus();
  await page.keyboard.press("Enter");
  await expect(bubble(page)).toBeVisible();
  await echapRendLeFocus(page, tip(page));
});

test.describe("au doigt", () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } });
  test("le détail d'envoi s'ouvre au toucher et tient dans la fenêtre", async ({ page }) => {
    await ouvrir(page);
    await tip(page).tap();
    await expect(bubble(page)).toBeVisible();
    const box = (await bubble(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    await echapRendLeFocus(page, tip(page));
  });
});

const ECRANS = ["/fr", "/fr/preparer", "/fr/sorties", "/fr/meteo", "/fr/meteo/avalanche", "/fr/meteo/cartes", "/fr/carte", "/fr/outils/debits-et-glace"];

for (const width of [375, 1280]) {
  test(`à ${width} px : aucun bouton ni onglet souligné, aucun débordement`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const ecran of ECRANS) {
      await page.goto(ecran);
      await expect(page.locator(".button, [role=tab], nav a").filter({ visible: true }).first()).toBeVisible();
      const soulignes = await page.locator(".button, .chip-button, .link-action, [role=tab], nav a, .segmented label, button").filter({ visible: true })
        .evaluateAll((nodes) => nodes.filter((node) => getComputedStyle(node).textDecorationLine.includes("underline")).map((node) => node.textContent?.trim()));
      expect(soulignes, ecran).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), ecran).toBeLessThanOrEqual(0);
    }
  });
}

test("une action posée seule se voit à son fond, sans trait", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page).toHaveURL(/\?sortie=/);
  const id = new URL(page.url()).searchParams.get("sortie");
  await page.goto(`/fr/preparer/relire?sortie=${id}`);
  const action = page.locator("a.link-action").filter({ visible: true }).first();
  await expect(action).toBeVisible();
  const [trait, fond] = await action.evaluate((node) => [getComputedStyle(node).textDecorationLine, getComputedStyle(node).backgroundColor]);
  expect(trait).toBe("none");
  expect(fond).not.toBe("rgba(0, 0, 0, 0)");
  expect((await action.boundingBox())!.height).toBeGreaterThanOrEqual(43.9);
});
