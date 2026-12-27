import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support";

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const share = (page: Page) => page.getByRole("region", { name: "Donner le programme" });
const bar = (page: Page) => page.getByRole("navigation", { name: "Étapes de la préparation" });

async function touchable(targets: Locator) {
  for (const target of await targets.all()) {
    const box = (await target.boundingBox())!;
    expect(box.height, await target.evaluate((element) => element.outerHTML.slice(0, 120))).toBeGreaterThanOrEqual(44);
  }
}

for (const width of [360, 412]) {
  test(`${width} px : partager puis lire un programme long, sans débordement, cibles au doigt`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/fr/preparer");
    await page.getByRole("button", { name: "Vanoise", exact: true }).click();
    await expect(page).toHaveURL(/sortie=/);
    const long = `${"Refugefictifsansespace".repeat(5)} ${"texte fictif assez long. ".repeat(18)}`.slice(0, 600);
    /** La barre s'efface tant qu'un champ a le focus. */
    const go = async (name: RegExp) => {
      await page.evaluate(() => (document.activeElement as HTMLElement).blur());
      await bar(page).getByRole("button", { name: "Toutes les étapes" }).click();
      await page.getByRole("dialog").getByRole("link", { name }).click();
    };
    await go(/Organisation/);
    await page.getByLabel("Route, navette, stationnement").fill(long);
    await go(/Repli/);
    await page.getByRole("textbox", { name: "Ce qui ferait changer le plan" }).fill(long);
    await page.getByRole("textbox", { name: "Repli, report ou renoncement" }).fill(long);
    await go(/Relire/);

    await share(page).getByLabel("Personne à prévenir (facultatif)").fill("Alex Fictif");
    await share(page).getByLabel("Son téléphone (facultatif)").fill("06 39 98 00 00");
    await expect(share(page)).toContainText("Lien long : certaines messageries le coupent.");
    await touchable(share(page).locator("button, a.button, input:not([type=checkbox]), label:has(input[type=checkbox])"));
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    await page.goto((await share(page).getByRole("link", { name: "Voir ce que verra la personne" }).getAttribute("href"))!);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vanoise");
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await touchable(page.locator(".programme a, .programme button"));
    // L'exception d'un pays reste sur sa ligne, à côté de son numéro.
    for (const row of await page.locator(".programme-late > ul > li").all()) expect((await row.boundingBox())!.height).toBeLessThanOrEqual(46);
  });
}
