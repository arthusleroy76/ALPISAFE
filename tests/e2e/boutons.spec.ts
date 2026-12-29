import type { Locator, Page } from "@playwright/test";
import { toneCouples } from "../../src/ui/styles/contrast";
import { openHome } from "./home-support";
import { expect, PALETTE, rgb, test } from "./support";

const DESIGN = "/fr/design";
const demo = (page: Page, mode: "light" | "dark" = "light") => page.locator(`[data-demo="${mode}"]`);
const forme = (bouton: Locator) => bouton.evaluate((el) => {
  const css = getComputedStyle(el);
  const calque = getComputedStyle(el, "::after");
  return {
    etat: el.getAttribute("data-liquide"), rayon: css.borderTopLeftRadius, fond: css.backgroundColor,
    contour: calque.content === "none" ? "" : calque.clipPath,
  };
});
const repos = (bouton: Locator) => expect.poll(() => forme(bouton));

/** Le script n'arrive qu'au premier survol. */
async function ouvrir(page: Page, adresse = DESIGN) {
  await page.goto(adresse, { waitUntil: "networkidle" });
}

async function survoler(page: Page, bouton: Locator, x = .8, y = .7) {
  await bouton.scrollIntoViewIfNeeded();
  const box = (await bouton.boundingBox())!;
  await page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps: 4 });
  return box;
}

for (const adresse of [DESIGN, "/fr/carte/outils"]) {
  test(`${adresse} : aucun bouton souligné, le discret sans bordure visible, toute cible d'au moins 44 px`, async ({ page }) => {
    await ouvrir(page, adresse);
    await expect(page.locator(".button:visible").first()).toBeVisible();
    const boutons = await page.locator(".button, .theme-toggle, .chip-button, .segmented label").filter({ visible: true }).evaluateAll((nodes) => nodes.map((n) => {
      const css = getComputedStyle(n);
      const box = n.getBoundingClientRect();
      return { nom: `${n.className} ${n.textContent?.trim()}`, souligne: css.textDecorationLine, discret: n.classList.contains("button-quiet"), bord: css.borderTopColor, fond: css.backgroundColor, largeur: box.width, hauteur: box.height };
    }));
    for (const bouton of boutons) {
      expect(bouton.souligne, bouton.nom).toBe("none");
      expect(Math.min(bouton.largeur, bouton.hauteur), bouton.nom).toBeGreaterThanOrEqual(43.9);
      if (bouton.discret) {
        expect(bouton.bord, bouton.nom).toBe("rgba(0, 0, 0, 0)");
        expect(bouton.fond, `${bouton.nom} : un voile le désigne`).not.toBe("rgba(0, 0, 0, 0)");
      }
    }
  });
}

for (const mode of ["light", "dark"] as const) {
  test(`fond et encre de chaque ton, à plat et à contour (thème ${mode})`, async ({ page }) => {
    await ouvrir(page);
    const { tons, inkMuted, surfaceAlt } = PALETTE[mode];
    const lire = (selecteur: string) => demo(page, mode).locator(selecteur).first().evaluate((el) => { const css = getComputedStyle(el); return [css.backgroundColor, css.color, css.borderTopColor]; });
    for (const ton of ["danger", "valide", "normal"] as const) {
      const { fond, encre, texte } = tons[ton];
      expect(await lire(`.button-primary[data-tone="${ton}"]:enabled`), ton).toEqual([fond, encre, fond].map(rgb));
      expect((await lire(`.button[data-tone="${ton}"]:not(.button-primary, .button-quiet):enabled`)).slice(1), ton).toEqual([texte, texte].map(rgb));
      expect((await lire(`.button-quiet[data-tone="${ton}"]:enabled`))[1], ton).toBe(rgb(texte));
    }
    // Désactivé : lisible à plat, sans opacité.
    for (const variante of ["button-primary", "button-quiet"]) {
      expect((await lire(`.${variante}:disabled`)).slice(0, 2)).toEqual([surfaceAlt, inkMuted].map(rgb));
      expect(await demo(page, mode).locator(`.${variante}:disabled`).first().evaluate((el) => [getComputedStyle(el).opacity, getComputedStyle(el).cursor])).toEqual(["1", "not-allowed"]);
    }
    for (const couple of toneCouples(PALETTE[mode]).filter((c) => c.nom.startsWith("désactivé"))) expect(couple.fond).toBe(surfaceAlt);
  });
}

test("au clavier : un contour d'au moins 2 px sur une pilule régulière, même sous la souris", async ({ page }) => {
  await ouvrir(page);
  const bouton = demo(page).locator(".button-primary").first();
  await demo(page).locator(".button").first().focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await survoler(page, bouton);
  for (const cible of [page.locator(":focus-visible"), bouton]) {
    if (cible === bouton) await bouton.focus();
    await cible.hover();
    await repos(cible).toMatchObject({ etat: null, rayon: "75px", contour: "" });
    expect(await cible.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth))).toBeGreaterThanOrEqual(2);
  }
});

test("sous la souris, un contour calculé remplace la pilule, puis elle revient", async ({ page }) => {
  await ouvrir(page);
  for (const [variante, etat] of [[".button-primary", "plein"], [".button-quiet", "plein"], [".button:not(.button-primary, .button-quiet)", "contour"], [".button-rond:not(.button-primary)", "contour"]]) {
    const bouton = demo(page).locator(variante).first();
    const box = await survoler(page, bouton);
    await repos(bouton).toMatchObject({ etat, fond: "rgba(0, 0, 0, 0)", contour: expect.stringMatching(/^path\(/) });
    // La pointe suit encore le pointeur un peu hors du bouton.
    const avant = (await forme(bouton)).contour;
    await page.mouse.move(box.x + box.width * .5, box.y + box.height + 14, { steps: 3 });
    await repos(bouton).not.toHaveProperty("contour", avant);
    expect((await forme(bouton)).etat, variante).toBe(etat);
    await page.mouse.move(1, 1, { steps: 3 });
    await repos(bouton).toMatchObject({ etat: null, contour: "" });
    expect(await bouton.evaluate((el) => (el as HTMLElement).style.cssText), variante).toBe("");
  }
});

test("survoler un bouton près du bord ne crée aucun défilement", async ({ page }) => {
  await ouvrir(page);
  const bouton = demo(page).locator(".demo-ligne .button:enabled").first();
  const debord = () => bouton.evaluate((el) => {
    const boite = el.parentElement!;
    boite.style.overflow = "auto";
    boite.style.width = `${(el as HTMLElement).offsetWidth}px`;
    return [boite.scrollWidth, boite.scrollHeight];
  });
  const avant = await debord();
  await survoler(page, bouton);
  await repos(bouton).toMatchObject({ etat: "contour" });
  expect(await debord()).toEqual(avant);
});

test("avec « réduire les animations », le survol ne déforme rien, et aucun groupe ne fusionne", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ouvrir(page);
  for (const variante of [".button-primary", ".button-quiet"]) {
    const bouton = demo(page).locator(variante).first();
    const avant = await forme(bouton);
    await survoler(page, bouton);
    await survoler(page, bouton, .2, .3);
    await page.mouse.down();
    await page.waitForTimeout(300);
    expect(await forme(bouton), variante).toEqual({ ...avant, fond: expect.any(String) });
    await page.mouse.up();
  }
  await expect(page.locator("[data-fusion], .fusion i, [data-liquide]")).toHaveCount(0);
});

test("aucun calque découpé ou filtré ne contient de texte", async ({ page }) => {
  await ouvrir(page);
  const bouton = demo(page).locator(".button-primary").first();
  await survoler(page, bouton);
  await repos(bouton).toMatchObject({ etat: "plein" });
  const fautifs = await page.evaluate(() => [...document.querySelectorAll("body *")].flatMap((el) => {
    const css = getComputedStyle(el);
    const propre = (css.filter.includes("url(") || css.clipPath.startsWith("path")) && el.textContent?.trim();
    const pseudo = ["::before", "::after"].some((nom) => {
      const calque = getComputedStyle(el, nom);
      return (calque.filter.includes("url(") || calque.clipPath.startsWith("path")) && !['""', "none"].includes(calque.content);
    });
    return propre || pseudo ? [el.outerHTML.slice(0, 80)] : [];
  }));
  expect(fautifs).toEqual([]);
});

test("la fusion pose un pâté par choix, suit un clic et soude les voisins", async ({ page }) => {
  await ouvrir(page);
  const zone = demo(page);
  const groupe = zone.locator(".segmented");
  const pate = groupe.locator(".fusion i");
  await expect(groupe).toHaveAttribute("data-fusion", "on");
  await expect(pate).toHaveCount(1);
  const sur = async (libelle: string) => {
    const [a, b] = await Promise.all([pate.boundingBox(), groupe.locator("label", { hasText: libelle }).boundingBox()]);
    return Math.abs(a!.x - b!.x) < 1.5 && Math.abs(a!.width - b!.width) < 1.5;
  };
  await expect.poll(() => sur("Liste")).toBe(true);
  await groupe.getByRole("radio", { name: "Profil" }).check();
  await expect.poll(() => sur("Profil")).toBe(true);
  expect(await groupe.locator("input:checked + span").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");

  const filtres = zone.locator(".demo-filtres");
  const choisis = filtres.locator(".fusion i[data-choisi]");
  await expect(choisis).toHaveCount(1);
  await filtres.getByRole("button", { name: "Raquettes" }).click();
  await expect(choisis).toHaveCount(2);
  await expect(filtres.locator(".fusion-traits b")).toHaveCount(1);
  // Les deux pâtés débordent dans l'intervalle et se chevauchent presque : le filtre fait le pont.
  await expect.poll(() => choisis.evaluateAll((nodes) => nodes[1].getBoundingClientRect().left - nodes[0].getBoundingClientRect().right)).toBeLessThan(0);
  await filtres.getByRole("button", { name: "Ski" }).click();
  await expect(choisis).toHaveCount(1);
  await expect(filtres.locator(".fusion-traits b")).toHaveCount(0);
});

test("au chargement, le pâté est déjà sous le choix coché : il n'arrive pas en glissant", async ({ page }) => {
  await page.addInitScript(() => {
    const ecarts: number[] = [];
    Object.assign(window, { ecarts });
    const relever = () => {
      const pate = document.querySelector(".segmented .fusion i")?.getBoundingClientRect();
      const choix = document.querySelector(".segmented input:checked + span")?.getBoundingClientRect();
      if (pate && choix) ecarts.push(Math.abs(pate.x - choix.x));
    };
    new MutationObserver(relever).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-fusion", "style"] });
  });
  await page.goto("/fr/meteo");
  await expect(page.locator(".segmented").first()).toHaveAttribute("data-fusion", "on");
  await page.waitForTimeout(300);
  const ecarts = await page.evaluate(() => (window as unknown as { ecarts: number[] }).ecarts);
  expect(ecarts.length).toBeGreaterThan(0);
  expect(Math.max(...ecarts)).toBeLessThan(3);
});

test("un bouton qui change de rôle sous la souris prend aussitôt ses nouvelles couleurs", async ({ page }) => {
  await ouvrir(page);
  // Par `id` : le bouton change de classe en cours de route.
  await demo(page).locator(".button:not(.button-primary, .button-quiet):enabled").first().evaluate((el) => { el.id = "role"; });
  const bouton = page.locator("#role");
  await survoler(page, bouton);
  await repos(bouton).toMatchObject({ etat: "contour" });
  await bouton.evaluate((el) => { el.classList.add("button-primary"); el.setAttribute("data-tone", "normal"); });
  await repos(bouton).toMatchObject({ etat: "plein" });
  expect(await bouton.evaluate((el) => el.style.getPropertyValue("--liquide-fond"))).toBe(rgb(PALETTE.light.tons.normal.fond));
});

for (const mode of [{ reducedMotion: "reduce" }, { forcedColors: "active" }, {}] as const) {
  test(`${JSON.stringify(mode)} : une fois chargée, la page se repose`, async ({ page }) => {
    await page.emulateMedia(mode);
    await page.goto("/fr/meteo");
    await expect(page.locator(".segmented").first()).toBeVisible();
    // Un composant qui se redessine sans fin ne laisse jamais de temps libre.
    await expect.poll(() => page.evaluate(() => new Promise((fini) => requestIdleCallback((reste) => fini(reste.didTimeout), { timeout: 1000 })))).toBe(false);
  });
}

test("en contraste forcé, aucun calque et le choix reste marqué", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await ouvrir(page);
  await expect(page.locator("[data-fusion], .fusion i")).toHaveCount(0);
  const bouton = demo(page).locator(".button-primary").first();
  await survoler(page, bouton);
  await page.waitForTimeout(300);
  await expect(page.locator("[data-liquide]")).toHaveCount(0);
  const fond = (el: Element) => getComputedStyle(el).backgroundColor;
  expect(await demo(page).locator('.button[aria-pressed="true"]').first().evaluate(fond)).not.toBe(await bouton.evaluate(fond));
});

test("l'accueil garde ses boutons, au repos comme au survol", async ({ page }) => {
  await openHome(page);
  const bouton = page.locator(".accueil .button-primary").first();
  const simple = page.locator(".accueil .button:not(.button-primary)").first();
  const lire = (cible: Locator) => cible.evaluate((el) => {
    const css = getComputedStyle(el);
    return [css.backgroundColor, css.color, css.borderTopColor, css.borderTopWidth, css.borderTopLeftRadius, css.letterSpacing, css.fontWeight, css.padding, css.minHeight, css.position, css.zIndex, css.scale, css.filter, css.textDecorationLine, getComputedStyle(el, "::before").content, getComputedStyle(el, "::after").content];
  });
  // Relevé le 29/12/2026 avant les boutons liquides.
  const reste = ["1px", "75px", "normal", "400", "11.2px 32px", "48px", "static", "auto", "none", "none", "none", "none", "none"];
  const avec = (fond: string, encre: string, trait: string) => [fond, encre, trait, ...reste];
  await expect.poll(() => lire(simple)).toEqual(avec("rgba(0, 0, 0, 0)", "rgb(255, 255, 255)", "rgba(255, 255, 255, 0.4)"));
  await expect.poll(() => lire(bouton)).toEqual(avec("rgb(255, 255, 255)", "rgb(0, 0, 0)", "rgb(255, 255, 255)"));
  await simple.hover();
  await expect.poll(() => lire(simple)).toEqual(["rgba(0, 0, 0, 0)", "rgb(255, 255, 255)", "rgb(255, 255, 255)", "1px", "75px", "0.8px", ...reste.slice(3)]);
  await expect(page.locator("[data-liquide]")).toHaveCount(0);
});
