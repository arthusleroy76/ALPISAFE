import type { Page } from "@playwright/test";
import { expect, importTrack, openMap, test } from "./support";

/** Signes d'un site écrit par une machine, retirés le 23/12/2026 à la demande de la personne. */
const PAGES = ["/fr", "/fr/essai", "/fr/securite", "/fr/sources", "/fr/outils", "/fr/outils/sites-de-montagne", "/fr/massifs", "/fr/massifs/ecrins", "/fr/preparer", "/fr/carte", "/fr/carte/outils?panneau=sortie", "/fr/meteo", "/fr/meteo/avalanche", "/fr/meteo/retours", "/fr/meteo/webcams", "/fr/meteo/cartes"];

const signs = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const name = (el: Element) => `${el.tagName.toLowerCase()}.${el.getAttribute("class") ?? ""} « ${(el.textContent ?? "").trim().slice(0, 30)} »`;
    for (const el of document.querySelectorAll("body *")) {
      if (!el.getClientRects().length) continue;
      const css = getComputedStyle(el);
      const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent ?? "").join("").trim();
      if (text && css.textTransform === "uppercase") found.push(`capitales : ${name(el)}`);
      if (text && /^0\d$/.test(text) && !el.matches("td")) found.push(`numéro : ${name(el)}`);
      if (el.matches("[class*='eyebrow'], [class*='kicker'] + h1") || (el.matches("p, span") && el.nextElementSibling?.tagName === "H1")) found.push(`surtitre : ${name(el)}`);
      if (el.matches(".notice, .banner, .step-gaps, .suivi-state") && css.borderLeftWidth !== css.borderRightWidth) found.push(`trait à gauche : ${name(el)}`);
      if (el.matches("a, button") && (/[→←➔]/.test(el.textContent ?? "") || el.querySelector('path[d="M5 12h14M13 6l6 6-6 6"]'))) found.push(`flèche : ${name(el)}`);
      if (el.matches(".nappe")) found.push(`halo flou : ${name(el)}`);
      if (/[✔✖✓✗★✨]|\p{Extended_Pictographic}/u.test(text.replace(/[©®™]/g, ""))) found.push(`émoji : ${name(el)}`);
      if (el.matches(".pill, .statut, .bientot") && (css.borderTopWidth !== "0px" || css.borderTopLeftRadius !== "0px")) found.push(`pastille : ${name(el)}`);
    }
    return found;
  });

for (const path of PAGES) {
  test(`aucun signe de gabarit sur ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeAttached();
    if (path.includes("panneau=sortie")) await expect(page.locator(".panel-content")).toBeVisible();
    await expect.poll(() => signs(page)).toEqual([]);
  });
}

test("aucun signe de gabarit avec une trace : chiffres, étapes et messages", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  expect(await signs(page)).toEqual([]);
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(page.locator(".stepbar")).toBeVisible();
  expect(await signs(page)).toEqual([]);
});
