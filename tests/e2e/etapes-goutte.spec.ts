import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./support";
import { stored } from "./carnet-support";

const bar = (page: Page) => page.getByRole("navigation", { name: "Étapes de la préparation" });
const step = (page: Page, name: string) => bar(page).getByRole("link", { name: new RegExp(`^${name}`) });
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const lines = (page: Page) => page.locator(".carnet-row");

async function chooseMassif(page: Page) {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page).toHaveURL(/\?sortie=/);
}
/** L'écart entre le centre de la goutte et celui du point de l'étape ouverte, trajet fini. */
const gap = (page: Page, trail: ".prep-trail" | ".prep-mini") => page.locator(trail).evaluate(async (root, trail) => {
  const drop = root.querySelector(".prep-glide")!;
  await Promise.all(drop.getAnimations().map((animation) => animation.finished));
  const point = root.querySelector(trail === ".prep-mini" ? ".prep-point[data-current]" : "a[aria-current] .prep-point")!;
  const [a, b] = [drop.getBoundingClientRect(), point.getBoundingClientRect()];
  return Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2);
}, trail);

test("la goutte suit les pointillés, s'étire en route et se pose sur l'étape, dans les deux sens", async ({ page }) => {
  // Relevé au départ du trajet : sur une machine lente, il est fini avant qu'on le regarde.
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const animation = animate.apply(this, args);
      if (this.closest(".prep-trail") && this.matches(".prep-glide")) {
        const frames = (animation.effect as KeyframeEffect).getKeyframes();
        (window as unknown as { moves: unknown[] }).moves.push({ keys: Object.keys(frames[24]), middle: String(frames[24].transform), duration: Number(animation.effect!.getTiming().duration) });
      }
      return animation;
    };
    Object.assign(window, { moves: [] });
  });
  await chooseMassif(page);
  const drop = page.locator(".prep-trail .prep-glide");
  const moves = () => page.evaluate(() => (window as unknown as { moves: { keys: string[]; middle: string; duration: number }[] }).moves);
  expect(await moves()).toEqual([]);
  for (const name of ["Relire", "Météo"]) {
    await step(page, name).click();
    await expect(step(page, name)).toHaveAttribute("aria-current", "step");
    // À mi-course, elle n'est pas ronde et ne bouge que par `transform`.
    const moving = (await moves()).at(-1)!;
    expect(moving.keys.filter((key) => !["offset", "computedOffset", "easing", "composite"].includes(key))).toEqual(["transform"]);
    expect(moving.middle).toContain("scale(1.45, 0.78)");
    expect(moving.duration).toBeGreaterThanOrEqual(600);
    expect(moving.duration).toBeLessThanOrEqual(900);
    expect(await gap(page, ".prep-trail")).toBeLessThan(1);
    expect(await drop.evaluate((node) => node.getAnimations().length)).toBe(0);
  }
  // Juste après un redimensionnement.
  await page.setViewportSize({ width: 1500, height: 800 });
  expect(await gap(page, ".prep-trail")).toBeLessThan(1);
});

test("sur le tracé du téléphone aussi, et une étape changée en route ne la perd pas", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 800 });
  await chooseMassif(page);
  expect(await gap(page, ".prep-mini")).toBeLessThan(1);
  await button(page, "Continuer").click();
  await expect(title(page)).toHaveText("Quelle météo surveiller ?");
  await button(page, "Compléter plus tard").click();
  await expect(title(page)).toHaveText("Que sait-on des conditions ?");
  expect(await gap(page, ".prep-mini")).toBeLessThan(1);
});

test("animations réduites : la goutte est tout de suite à sa place", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await chooseMassif(page);
  await step(page, "Repli").click();
  await expect(step(page, "Repli")).toHaveAttribute("aria-current", "step");
  expect(await page.locator(".prep-trail .prep-glide").evaluate((node) => node.getAnimations().length)).toBe(0);
  expect(await gap(page, ".prep-trail")).toBeLessThan(1);
});

test("visitée n'est pas verte ; « Valider et continuer » pose la coche et le mot ; une modification les retire", async ({ page }) => {
  await chooseMassif(page);
  await step(page, "Repli").click();
  await expect(title(page)).toHaveText("Qu’est-ce qui ferait changer le plan ?");
  await expect(button(page, "Continuer")).toBeVisible();
  await expect(button(page, "Valider et continuer")).toHaveCount(0);
  await step(page, "Conditions").click();
  await expect(step(page, "Repli")).toHaveAttribute("data-state", "ouverte");
  await step(page, "Repli").click();
  await page.getByRole("textbox", { name: "Ce qui ferait changer le plan" }).fill("Vent fort au col");
  await button(page, "Valider et continuer").click();
  await expect(title(page)).toHaveText("Relire la préparation");
  await expect(step(page, "Repli")).toContainText(/Validée le \d\d\/\d\d/);
  const circle = step(page, "Repli").locator(".prep-sign circle");
  const green = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.color = "var(--as-ton-valide-fond)";
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  await expect(circle).toHaveCSS("fill", green);
  await expect(step(page, "Repli").locator(".prep-sign path")).toBeVisible();
  await step(page, "Repli").click();
  await expect(button(page, "Continuer")).toBeVisible();
  await page.getByRole("textbox", { name: "Ce qui ferait changer le plan" }).fill("Vent fort ou brouillard");
  await expect(step(page, "Repli")).toContainText("Renseignée");
  await expect(button(page, "Valider et continuer")).toBeVisible();
});

test("rechargée juste après le choix du lieu, une préparation neuve est toujours là", async ({ page }) => {
  // Le délai qui regroupe les saisies ne finit jamais : un brouillon qui l'attendrait ne serait pas écrit.
  await page.addInitScript(() => {
    const later = window.setTimeout;
    window.setTimeout = ((run: TimerHandler, delay?: number, ...args: unknown[]) => (delay === 500 ? 0 : later(run, delay, ...args))) as typeof window.setTimeout;
  });
  await chooseMassif(page);
  await expect.poll(async () => (await stored(page)).length).toBe(1);
  await page.reload();
  await step(page, "Relire").click();
  await expect(button(page, "Enregistrer ma préparation")).toBeVisible();
});

test("enregistrer, recharger, retrouver, rouvrir, modifier : toujours une seule préparation", async ({ page }) => {
  await chooseMassif(page);
  await step(page, "Relire").click();
  await expect(title(page)).toHaveText("Relire la préparation");
  await button(page, "Enregistrer ma préparation").click();
  await expect(page.getByRole("status").filter({ hasText: "Préparation enregistrée sur cet appareil." })).toBeVisible();
  await expect(button(page, "Enregistrer ma préparation")).toHaveCount(0);
  await page.reload();
  await page.getByRole("link", { name: "Voir mes préparations" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mes préparations");
  await expect(lines(page)).toHaveCount(1);
  await expect(lines(page)).toContainText("Enregistrée");
  const [before] = await stored(page) as unknown as { editedAt: string }[];

  // Ouvrir et changer d'étape sans rien saisir ne la modifie pas.
  await page.getByRole("link", { name: "Rouvrir : Vanoise" }).click();
  await expect(title(page)).toHaveText("Relire la préparation");
  await step(page, "Météo").click();
  await step(page, "Repli").click();
  await expect(title(page)).toHaveText("Qu’est-ce qui ferait changer le plan ?");
  await expect(page.getByText(/Gardée sur cet appareil à/).filter({ visible: true })).toBeVisible();
  expect((await stored(page) as unknown as { editedAt: string }[])[0].editedAt).toBe(before.editedAt);

  await page.getByRole("textbox", { name: "Ce qui ferait changer le plan" }).fill("Orage annoncé");
  await step(page, "Relire").click();
  await button(page, "Mettre à jour ma préparation").click();
  await expect(page.getByRole("link", { name: "Voir mes préparations" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: "Voir mes préparations" })).toBeVisible();
  await page.goto("/fr/sorties");
  await expect(lines(page)).toHaveCount(1);
  expect((await stored(page) as unknown as { editedAt: string }[])[0].editedAt > before.editedAt).toBe(true);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations).toEqual([]);
});

for (const width of [1200, 1280]) {
  test(`à ${width} px, les actions de « Relire » tiennent dans la barre, sans être coupées`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await chooseMassif(page);
    await step(page, "Relire").click();
    const inside = () => page.locator(".prep-actions:visible").evaluate((actions) => {
      const frame = actions.getBoundingClientRect();
      return [...actions.querySelectorAll(".button, p:not(.sr-only)")].filter((item) => item.getClientRects().length).every((item) => {
        const box = item.getBoundingClientRect();
        return box.left >= frame.left && box.right <= frame.right && box.bottom <= frame.bottom;
      });
    });
    await expect(button(page, "Enregistrer ma préparation")).toBeVisible();
    expect(await inside()).toBe(true);
    await button(page, "Enregistrer ma préparation").click();
    await expect(page.getByRole("link", { name: "Voir mes préparations" })).toBeVisible();
    expect(await inside()).toBe(true);
  });
}

test("enregistrée au clavier, le focus passe au lien « Voir mes préparations »", async ({ page }) => {
  await chooseMassif(page);
  await step(page, "Relire").click();
  await button(page, "Enregistrer ma préparation").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Voir mes préparations" })).toBeFocused();
});

test("une écriture qui échoue n'annonce rien comme enregistré", async ({ page }) => {
  await chooseMassif(page);
  await step(page, "Relire").click();
  await expect(button(page, "Enregistrer ma préparation")).toBeVisible();
  await expect(page.getByText(/Gardée sur cet appareil à/).filter({ visible: true }).or(bar(page))).not.toHaveCount(0);
  await page.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException("plein", "QuotaExceededError"); }; });
  await button(page, "Enregistrer ma préparation").click();
  await expect(page.getByRole("alert").filter({ hasText: "La préparation n’est pas enregistrée" })).toBeVisible();
  await expect(button(page, "Enregistrer ma préparation")).toBeVisible();
  await expect(page.getByRole("link", { name: "Voir mes préparations" })).toHaveCount(0);
});
