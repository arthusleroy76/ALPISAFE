import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { outing, seed } from "./carnet-support";
import { expect, test } from "./support";

/** « Aller à » : les mêmes parcours sur ordinateur et sur téléphone. */
const opener = (page: Page) => page.getByRole("button", { name: "Aller à" });
const box = (page: Page) => page.getByRole("dialog", { name: "Aller à" });
const field = (page: Page) => box(page).getByRole("combobox");
const options = (page: Page) => box(page).getByRole("option");

/** La page est prête quand ses raccourcis le sont : React a posé ses écouteurs. */
async function visit(page: Page, path = "/fr/sources") {
  await page.goto(path, { waitUntil: "networkidle" });
}

const LONG = "Traversée fictive du col au nom interminable par la combe nord puis le long retour en forêt jusqu’au hameau d’en bas";

export function allerAScenarios() {
  test("le bouton ouvre la fenêtre sur les destinations principales, Échap rend le focus", async ({ page }) => {
    await visit(page);
    await opener(page).click();
    await expect(field(page)).toBeFocused();
    await expect(options(page).first()).toHaveText("Carte");
    await expect(box(page).getByRole("group", { name: "Pages" })).toBeVisible();
    await expect(box(page).getByRole("group")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(box(page)).toHaveCount(0);
    await expect(opener(page)).toBeFocused();
  });

  test("« / » puis « ava » puis Entrée mène au bulletin d’avalanche", async ({ page }) => {
    await visit(page);
    await page.keyboard.press("/");
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveValue("");
    await page.keyboard.type("ava");
    await expect(options(page).first()).toHaveText("Bulletin d’avalanche");
    await expect(options(page).first()).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/fr\/meteo\/avalanche$/);
    await expect(box(page)).toHaveCount(0);
  });

  test("Ctrl+K ouvre, les flèches choisissent, un massif s’ouvre", async ({ page }) => {
    await visit(page);
    await page.keyboard.press("Control+k");
    await field(page).fill("italie");
    await expect(box(page).getByRole("group", { name: "Massifs" })).toBeVisible();
    await expect(box(page).getByRole("status")).toHaveText(/^\d+ résultats$/);
    await field(page).fill("vanoise");
    await expect(box(page).getByRole("status")).toHaveText("1 résultat");
    await field(page).fill("mont");
    const names = await options(page).allInnerTexts();
    await page.keyboard.press("ArrowUp");
    await expect(options(page).nth(names.length - 1)).toHaveAttribute("aria-selected", "true");
    await expect(field(page)).toHaveAttribute("aria-activedescendant", (await options(page).nth(names.length - 1).getAttribute("id"))!);
    await page.keyboard.press("ArrowDown");
    await expect(options(page).first()).toHaveAttribute("aria-selected", "true");
    await field(page).fill("vanoise");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/fr\/massifs\/vanoise$/);
  });

  test("une sortie gardée, même au titre très long, se retrouve et s’ouvre", async ({ page }) => {
    await seed(page, [outing({ id: "longue", title: LONG })]);
    await visit(page);
    await opener(page).click();
    await field(page).fill("interminable");
    const found = box(page).getByRole("group", { name: "Mes sorties" }).getByRole("option");
    await expect(found).toHaveText(LONG);
    expect(await box(page).evaluate((dialog) => [...dialog.querySelectorAll("*")].every((node) => node.getBoundingClientRect().right <= document.documentElement.clientWidth + 1))).toBe(true);
    await found.click();
    await expect(page).toHaveURL(/\/fr\/preparer\?sortie=longue$/);
    await expect(box(page)).toHaveCount(0);
  });

  test("sans stockage sur l’appareil, le groupe des sorties n’apparaît pas", async ({ page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException("refusé pour le test", "SecurityError");
      };
    });
    await visit(page);
    await opener(page).click();
    await field(page).fill("sortie");
    await expect(options(page).first()).toBeVisible();
    await expect(box(page).getByRole("group", { name: "Mes sorties" })).toHaveCount(0);
    await expect(box(page).getByRole("alert")).toHaveCount(0);
  });

  test("« / » tapé dans un champ n’ouvre rien", async ({ page }) => {
    await visit(page, "/fr/preparer");
    const search = page.locator('.prep input[type="search"]').filter({ visible: true }).first();
    await search.click();
    await page.keyboard.type("a/b");
    await page.keyboard.press("Control+k");
    await expect(search).toHaveValue("a/b");
    await expect(box(page)).toHaveCount(0);
  });

  test("la touche « / » se coupe, et le choix est gardé", async ({ page, isMobile }) => {
    test.skip(isMobile, "le réglage n'est pas montré sans clavier physique");
    await visit(page);
    await opener(page).click();
    await box(page).getByRole("checkbox", { name: "Ouvrir aussi avec la touche /" }).uncheck();
    await page.keyboard.press("Escape");
    await visit(page);
    await page.keyboard.press("/");
    await page.keyboard.press("Control+k");
    await expect(box(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(box(page)).toHaveCount(0);
    await page.keyboard.press("/");
    await page.waitForTimeout(300);
    await expect(box(page)).toHaveCount(0);
  });

  test("aucun résultat : une phrase et un lien vers les outils", async ({ page }) => {
    await visit(page);
    await opener(page).click();
    await field(page).fill("zzzz");
    await expect(options(page)).toHaveCount(0);
    await expect(field(page)).toHaveAttribute("aria-expanded", "false");
    await expect(box(page).getByText("Rien ne correspond.", { exact: false })).toBeVisible();
    await box(page).getByRole("link", { name: "Voir tous les outils" }).click();
    await expect(page).toHaveURL(/\/fr\/outils$/);
    await expect(box(page)).toHaveCount(0);
  });

  test("cibles de 44 px et aucune violation d’accessibilité, en clair et en sombre", async ({ page }) => {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await visit(page);
      await opener(page).click();
      await field(page).fill("a");
      await expect(options(page).first()).toBeVisible();
      for (const target of [field(page), options(page).first(), box(page).getByRole("button", { name: "Fermer" })]) {
        expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      const { violations } = await new AxeBuilder({ page }).include("dialog.aller-a").analyze();
      expect(violations.map((violation) => violation.id)).toEqual([]);
    }
  });

  headerScenario();
}

/** Rejoué sur le serveur où les comptes sont allumés : le lien « Compte » y serre l’en-tête. */
export function headerScenario() {
  test("l’en-tête tient à toutes les largeurs, sans retour à la ligne ni chevauchement", async ({ page }) => {
    for (const width of [320, 375, 412, 768, 900, 1099, 1100, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await visit(page);
      const trouble = await page.locator(".site-header").evaluate((header) => {
        const boxes = [...header.querySelectorAll("a, button")].map((node) => ({ name: node.textContent || node.className, r: node.getBoundingClientRect() })).filter(({ r }) => r.width > 0);
        const out = boxes.filter(({ r }) => r.left < 0 || r.right > document.documentElement.clientWidth + 0.5 || r.bottom > header.getBoundingClientRect().bottom + 0.5 || r.height > 46).map(({ name }) => `hors cadre : ${name}`);
        boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
          if (a.r.left < b.r.right - 0.5 && b.r.left < a.r.right - 0.5 && a.r.top < b.r.bottom - 0.5 && b.r.top < a.r.bottom - 0.5) out.push(`${a.name} chevauche ${b.name}`);
        }));
        return out;
      });
      expect(trouble, `${width} px`).toEqual([]);
      const size = (await opener(page).boundingBox())!;
      expect(Math.min(size.width, size.height), `${width} px`).toBeGreaterThanOrEqual(44);
    }
  });
}
