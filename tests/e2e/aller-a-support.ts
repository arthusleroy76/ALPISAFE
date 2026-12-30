import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { day, outing, seed } from "./carnet-support";
import { expect, test } from "./support";

/** « Aller à » : les mêmes parcours sur ordinateur et sur téléphone. */
const opener = (page: Page) => page.getByRole("button", { name: "Aller à" });
const box = (page: Page) => page.getByRole("dialog", { name: "Aller à" });
const field = (page: Page) => box(page).getByRole("combobox");
const options = (page: Page) => box(page).getByRole("option");

/** Un réseau calme ne suffit pas : sur une machine chargée, React pose ses écouteurs après, et une touche pressée avant se perd. */
async function visit(page: Page, path = "/fr/sources") {
  await page.goto(path, { waitUntil: "networkidle" });
  await expect.poll(() => opener(page).evaluate((button) => Object.keys(button).some((key) => key.startsWith("__reactProps")))).toBe(true);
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

  test("« woum » puis Entrée mène au carnet d’observations", async ({ page }) => {
    await visit(page);
    await opener(page).click();
    await field(page).fill("woum");
    await expect(options(page)).toHaveText(["Carnet d’observations"]);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/fr\/observation$/);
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
    const found = box(page).getByRole("group", { name: "Mes préparations" }).getByRole("option");
    await expect(found).toHaveText(LONG);
    expect(await box(page).evaluate((dialog) => [...dialog.querySelectorAll("*")].every((node) => node.getBoundingClientRect().right <= document.documentElement.clientWidth + 1))).toBe(true);
    await found.click();
    await expect(page).toHaveURL(/\/fr\/preparer\?sortie=longue$/);
    await expect(box(page)).toHaveCount(0);
  });

  test("sans stockage sur l’appareil, le groupe des sorties n’apparaît pas", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await seed(page, [outing({ id: "cachee", title: "Sortie gardée avant la panne" })]);
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException("refusé pour le test", "SecurityError");
      };
    });
    await visit(page);
    await opener(page).click();
    await field(page).fill("sortie");
    await expect(options(page).first()).toBeVisible();
    await expect(box(page).getByRole("option", { name: "Sortie gardée avant la panne" })).toHaveCount(0);
    await expect(box(page).getByRole("group", { name: "Mes préparations" })).toHaveCount(0);
    await expect(box(page).getByRole("alert")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("une sortie faite s’ouvre sur sa relecture", async ({ page }) => {
    await seed(page, [outing({ id: "finie", title: "Tour déjà fait", status: "faite", date: day(-3), done: { on: day(-3), note: "" } })]);
    await visit(page);
    await opener(page).click();
    await field(page).fill("deja fait");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/fr\/preparer\/relire\?sortie=finie$/);
  });

  test("flèche bas puis Entrée ouvre la deuxième option", async ({ page }) => {
    await visit(page);
    await opener(page).click();
    const second = options(page).nth(1);
    await expect(second).toHaveText("Préparer une sortie");
    await page.keyboard.press("ArrowDown");
    await expect(second).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/fr\/preparer$/);
  });

  test("une saisie modifiée remet la liste en haut", async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 500 });
    await visit(page);
    await opener(page).click();
    await field(page).fill("a");
    const list = box(page).locator(".aller-a-results");
    await page.keyboard.press("ArrowUp");
    await expect.poll(() => list.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
    await field(page).fill("al");
    await expect.poll(() => list.evaluate((node) => node.scrollTop)).toBe(0);
  });

  test("sur une faible hauteur, le dernier résultat reste atteignable", async ({ page }) => {
    for (const [width, height] of [[1093, 500], [844, 300]]) {
      await page.setViewportSize({ width, height });
      await visit(page);
      await opener(page).click();
      await field(page).fill("a");
      const frame = (await box(page).boundingBox())!;
      expect(frame.y + frame.height, `${width} x ${height}`).toBeLessThanOrEqual(height);
      // À la molette, comme une personne : un défilement programmé passerait aussi sur un bloc coupé.
      await box(page).locator(".aller-a-results").hover({ position: { x: 20, y: 10 }, force: true });
      for (let turn = 0; turn < 6; turn += 1) await page.mouse.wheel(0, 600);
      await expect
        .poll(() => options(page).last().evaluate((node) => {
          const r = node.getBoundingClientRect();
          return node.contains(document.elementFromPoint(r.left + 10, r.top + r.height / 2));
        }), `${width} x ${height}`)
        .toBe(true);
    }
  });

  test("Ctrl+Maj+K n’ouvre rien, et Ctrl+K rend le focus au bouton", async ({ page }) => {
    await visit(page);
    await page.keyboard.press("Control+Shift+K");
    await page.waitForTimeout(500);
    await expect(box(page)).toHaveCount(0);
    await page.keyboard.press("Control+k");
    await expect(field(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(opener(page)).toBeFocused();
  });

  test("un appui commencé dans la fenêtre et fini sur le voile ne la ferme pas", async ({ page }) => {
    await visit(page);
    await opener(page).click();
    const frame = (await box(page).boundingBox())!;
    const veil = { x: 5, y: page.viewportSize()!.height - 5 };
    await page.mouse.move(frame.x + 30, frame.y + 20);
    await page.mouse.down();
    await page.mouse.move(veil.x, veil.y);
    await page.mouse.up();
    await page.waitForTimeout(300);
    await expect(box(page)).toBeVisible();
    await page.mouse.click(veil.x, veil.y);
    await expect(box(page)).toHaveCount(0);
  });

  test("l’ancienne carte n’est plus proposée : « raquettes » et « pentes » mènent à la préparation, « calques » à rien", async ({ page }) => {
    await visit(page);
    await opener(page).click();
    await field(page).fill("calques");
    await expect(options(page)).toHaveCount(0);
    await field(page).fill("pentes");
    await expect(options(page)).toHaveText(["Préparer une sortie"]);
    await field(page).fill("raquettes");
    await expect(options(page)).toHaveText(["Préparer une sortie"]);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/fr\/preparer$/);
  });

  test("« / » et Ctrl+K ne s’ouvrent ni dans un champ, ni par-dessus une autre fenêtre", async ({ page }) => {
    await visit(page, "/fr/preparer");
    // La fenêtre est chargée d’abord : un raccourci mal gardé l’ouvrirait aussitôt.
    await page.keyboard.press("Control+k");
    await expect(box(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(box(page)).toHaveCount(0);

    const search = page.locator('.prep input[type="search"]').filter({ visible: true }).first();
    await search.click();
    await page.keyboard.type("a/b");
    await page.keyboard.press("Control+k");
    await expect(search).toHaveValue("a/b");
    await expect(box(page)).toHaveCount(0);

    await page.evaluate(() => document.body.insertAdjacentHTML("beforeend", '<textarea aria-label="Note d’essai"></textarea><dialog id="autre"><button>Autre</button></dialog>'));
    await page.getByRole("textbox", { name: "Note d’essai" }).focus();
    await page.keyboard.press("/");
    await page.keyboard.press("Control+k");
    await expect(box(page)).toHaveCount(0);

    await page.evaluate(() => (document.getElementById("autre") as HTMLDialogElement).showModal());
    await page.keyboard.press("/");
    await page.keyboard.press("Control+k");
    await page.waitForTimeout(300);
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

  test.describe("quand la fenêtre ne se charge pas", () => {
    // Le service worker servirait le morceau sans passer par le réseau simulé.
    test.use({ serviceWorkers: "block" });
    const CHUNKS = "**/_next/static/**/*.js";
    const wait = (page: Page) => page.locator(".aller-a-wait");

    test("le message, « Réessayer » et « Fermer » ; Échap et le bouton ferment aussi", async ({ page }) => {
      await visit(page);
      await page.route(CHUNKS, (route) => route.abort());
      await opener(page).click();
      await expect(wait(page).getByRole("alert")).toHaveText("La recherche n’a pas pu se charger.");
      await expect(wait(page)).not.toContainText("trace");
      await page.keyboard.press("Escape");
      await expect(wait(page)).toHaveCount(0);
      await expect(opener(page)).toBeFocused();

      await opener(page).click();
      await expect(wait(page).getByRole("alert")).toBeVisible();
      await opener(page).click();
      await expect(wait(page)).toHaveCount(0);
      await expect(opener(page)).toBeFocused();

      await opener(page).click();
      await wait(page).getByRole("button", { name: "Fermer" }).click();
      await expect(wait(page)).toHaveCount(0);
      await expect(opener(page)).toBeFocused();

      await opener(page).click();
      await expect(wait(page).getByRole("alert")).toBeVisible();
      await page.unroute(CHUNKS);
      await wait(page).getByRole("button", { name: "Réessayer" }).click();
      await expect(field(page)).toBeFocused();
      await expect(wait(page)).toHaveCount(0);
    });

    test("pendant l’attente, Échap ferme et rend le focus", async ({ page }) => {
      await visit(page);
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      await page.route(CHUNKS, async (route) => {
        await held;
        await route.continue();
      });
      await page.keyboard.press("Control+k");
      await expect(wait(page).getByRole("status")).toHaveText("Chargement…");
      await page.keyboard.press("Escape");
      await expect(wait(page)).toHaveCount(0);
      await expect(opener(page)).toBeFocused();
      release();
      await page.waitForTimeout(500);
      await expect(box(page)).toHaveCount(0);
    });
  });

  test("« Compte » n’est proposé que si les comptes sont allumés", async ({ page }) => {
    await visit(page);
    await opener(page).click();
    await field(page).fill("compte");
    await expect(box(page).getByRole("option", { name: "Compte" })).toHaveCount(0);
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

export function accountScenario() {
  test("« Compte » se trouve quand les comptes sont allumés", async ({ page }) => {
    await visit(page);
    await opener(page).click();
    await field(page).fill("compte");
    await expect(box(page).getByRole("option", { name: "Compte" })).toBeVisible();
  });
}
