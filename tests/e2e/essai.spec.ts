import AxeBuilder from "@axe-core/playwright";
import { frEssai } from "../../src/shared/i18n/fr-essai";
import { expect, test } from "./support";

test("la page d'essai : hors index, cinq missions dont les départs répondent", async ({ page, request }) => {
  await page.goto("/fr/essai");
  await expect(page).toHaveTitle("Essayer AlpiSafe");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  await expect(page.getByRole("heading", { level: 3 })).toHaveText(frEssai.missions.map((mission) => mission.title));
  for (const { title, from } of frEssai.missions) {
    const start = page.getByRole("link", { name: frEssai.startName(from.label, title), exact: true });
    await expect(start).toHaveText(from.label);
    await expect(start).toHaveAttribute("href", from.href);
    expect((await request.get(from.href)).status(), from.href).toBe(200);
    const report = page.getByRole("link", { name: frEssai.reportName(title), exact: true });
    await expect(report).toHaveText(frEssai.report);
    expect(await report.getAttribute("href")).toMatch(/^mailto:/);
    for (const link of [start, report]) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 375, height: 800 } });
    test("tient à 375 px, sans erreur d'accessibilité", async ({ page }) => {
      await page.goto("/fr/essai");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => null))));
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(result.violations.map((v) => v.id)).toEqual([]);
    });
  });
}

test("aucun menu ni pied de page n'y mène", async ({ page }) => {
  for (const path of ["/fr", "/fr/securite", "/fr/outils", "/fr/essai"]) {
    await page.goto(path);
    await expect(page.locator('a[href="/fr/essai"]'), path).toHaveCount(0);
  }
});
