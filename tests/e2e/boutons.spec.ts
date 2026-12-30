import type { Locator, Page } from "@playwright/test";
import { toneCouples } from "../../src/ui/styles/contrast";
import { openHome } from "./home-support";
import { expect, goToStep, importTrack, openMap, PALETTE, rgb, test } from "./support";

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
  test(`fond et encre de chaque ton, plein et secondaire, sans contour (thème ${mode})`, async ({ page }) => {
    await ouvrir(page);
    const { tons, inkMuted, surfaceAlt } = PALETTE[mode];
    const lire = (selecteur: string) => demo(page, mode).locator(selecteur).first().evaluate((el) => { const css = getComputedStyle(el); return [css.backgroundColor, css.color, css.borderTopColor]; });
    for (const ton of ["danger", "valide", "moyen"] as const) {
      const { fond, encre, texte } = tons[ton];
      expect(await lire(`.button-primary[data-tone="${ton}"]:enabled`), ton).toEqual([fond, encre, fond].map(rgb));
      const [voile, encreDuTon, trait] = await lire(`.button[data-tone="${ton}"]:not(.button-primary, .button-quiet):enabled`);
      expect([encreDuTon, trait], ton).toEqual([rgb(texte), "rgba(0, 0, 0, 0)"]);
      expect(voile, `${ton} : un fond teinté`).not.toBe("rgba(0, 0, 0, 0)");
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
  for (const [variante, etat] of [[".button-primary", "plein"], [".button-quiet", "plein"], [".button:not(.button-primary, .button-quiet)", "plein"], [".button-rond:not(.button-primary)", "plein"]]) {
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

test("ni au survol ni à l'appui, aucune surbrillance : le fond reste celui du repos, sans lueur ni dégradé", async ({ page }) => {
  await ouvrir(page);
  for (const variante of [".button-primary:not([data-tone])", '.button-primary[data-tone="valide"]', '.button-primary[data-tone="danger"]', '.button-primary[data-tone="moyen"]', ".button-quiet:not([data-tone])", '.button-quiet[data-tone="danger"]']) {
    const bouton = demo(page).locator(`${variante}:enabled`).first();
    const { fond } = await forme(bouton);
    /** Un seul calque, peint d'un bout à l'autre du fond de repos. */
    const uni = () => bouton.evaluate((el, repos) => {
      const image = getComputedStyle(el, "::after").borderImageSource;
      return getComputedStyle(el, "::before").content === "none" && image.startsWith("linear-gradient") && image.split(repos).length === 3;
    }, fond);
    await survoler(page, bouton);
    await repos(bouton).toMatchObject({ etat: "plein" });
    expect(await uni(), variante).toBe(true);
    await page.mouse.down();
    await page.waitForTimeout(150);
    expect(await uni(), variante).toBe(true);
    await page.mouse.up();
    await page.mouse.move(1, 1);
    await repos(bouton).toMatchObject({ etat: null });
  }
});

/** Hauteur de la forme à l'abscisse `x`, rapportée à celle du bouton. */
const taille = (bouton: Locator, x: number) => bouton.evaluate((el, part) => {
  const trace = (el as HTMLElement).style.getPropertyValue("--forme");
  const nombres = (trace.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  const large = (el as HTMLElement).offsetWidth;
  const points = nombres.flatMap((n, i) => (i % 2 ? [] : [[n, nombres[i + 1]]])).filter(([px]) => Math.abs(px - large * part) < 6);
  const ys = points.map(([, y]) => y);
  return ys.length ? (Math.max(...ys) - Math.min(...ys)) / (el as HTMLElement).offsetHeight : 1;
}, x);

test("à l'appui, le bouton se resserre sur le pointeur et là seulement, tant qu'on appuie ; il ne rapetisse pas", async ({ page }) => {
  await ouvrir(page);
  for (const variante of [".button-primary", ".button-quiet", ".button:not(.button-primary, .button-quiet)"]) {
    const bouton = demo(page).locator(`${variante}:enabled`).first();
    await survoler(page, bouton, .35, .5);
    await expect.poll(() => taille(bouton, .35), variante).toBeGreaterThan(1.03);
    await page.mouse.down();
    await expect.poll(() => taille(bouton, .35), variante).toBeLessThan(.86);
    await page.waitForTimeout(400);
    expect(await taille(bouton, .35), "le pincement tient").toBeLessThan(.86);
    expect(await taille(bouton, .8), "l'autre bout ne se resserre pas").toBeGreaterThan(.97);
    expect(await bouton.evaluate((el) => getComputedStyle(el).scale)).toMatch(/^(1|none)$/);
    const box = (await bouton.boundingBox())!;
    await page.mouse.move(box.x + box.width * .65, box.y + box.height * .5);
    await expect.poll(() => taille(bouton, .65), "le pincement suit le pointeur").toBeLessThan(.86);
    await page.mouse.up();
    await expect.poll(() => taille(bouton, .65), variante).toBeGreaterThan(1.03);
    await page.mouse.move(1, 1);
    await repos(bouton).toMatchObject({ etat: null, contour: "" });
  }
});

test("un menu contextuel qui avale le relâchement ne laisse pas le bouton pincé", async ({ page }) => {
  await ouvrir(page);
  const bouton = demo(page).locator(".button-primary:enabled").first();
  await survoler(page, bouton, .35, .5);
  await repos(bouton).toMatchObject({ etat: "plein" });
  await page.mouse.down();
  await expect.poll(() => taille(bouton, .35)).toBeLessThan(.86);
  await bouton.dispatchEvent("contextmenu");
  await expect.poll(() => taille(bouton, .35)).toBeGreaterThan(1.03);
  await page.mouse.up();
});

test("la pointe rejoint le pointeur juste sous le bouton ; appuyer là, hors du bouton, ne le resserre pas", async ({ page }) => {
  await ouvrir(page);
  const bouton = demo(page).locator(".button-primary:enabled").first();
  const box = await survoler(page, bouton, .5, .5);
  await repos(bouton).toMatchObject({ etat: "plein" });
  await page.mouse.move(box.x + box.width * .5, box.y + box.height + 6, { steps: 3 });
  await expect.poll(() => taille(bouton, .5)).toBeGreaterThan(1.12);
  await page.mouse.down();
  await page.waitForTimeout(300);
  expect(await taille(bouton, .5)).toBeGreaterThan(1.12);
  await page.mouse.up();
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
  await repos(bouton).toMatchObject({ etat: "plein" });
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
  await repos(bouton).toMatchObject({ etat: "plein" });
  await bouton.evaluate((el) => { el.classList.add("button-primary"); el.setAttribute("data-tone", "moyen"); });
  await expect.poll(() => bouton.evaluate((el) => el.style.getPropertyValue("--liquide-fond"))).toBe(rgb(PALETTE.light.tons.moyen.fond));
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

test("sur l'accueil, les boutons suivent le même système : pleins, et liquides à la souris", async ({ page }) => {
  await openHome(page);
  for (const bouton of [page.locator(".actions .button-primary"), page.locator(".actions .button:not(.button-primary)").first()]) {
    await survoler(page, bouton);
    await repos(bouton).toMatchObject({ etat: "plein", contour: expect.stringMatching(/^path\(/) });
    await page.mouse.move(1, 700);
    await repos(bouton).toMatchObject({ etat: null });
  }
});

test.describe("script en retard", () => {
  // Un script relayé par le service worker échapperait à la retenue.
  test.use({ serviceWorkers: "block" });

  test("souris arrêtée sur le bouton avant l'arrivée du script : il devient liquide sans autre mouvement", async ({ page }) => {
    await openHome(page);
    // Le script part au premier contact, à côté du bouton, et n'arrive qu'une fois la souris immobile.
    let laisser = () => {};
    const retenu = new Promise<void>((resolve) => { laisser = resolve; });
    await page.route("**/_next/static/**/*.js", async (route) => {
      await retenu;
      await route.continue();
    });
    const demande = page.waitForRequest(/_next\/static\/.*\.js/);
    await page.mouse.move(5, 700);
    await demande;
    const bouton = page.locator(".actions .button-primary");
    await survoler(page, bouton);
    laisser();
    await repos(bouton).toMatchObject({ etat: "plein", contour: expect.stringMatching(/^path\(/) });
  });
});

/** Fond, encre et trait calculés, à côté de ceux que demandent les variables du système. */
const couleurs = (bouton: Locator) => bouton.evaluate((el) => {
  const lire = (n: Element) => { const css = getComputedStyle(n); return [css.backgroundColor, css.color, css.borderTopColor]; };
  const temoin = document.createElement("i");
  temoin.style.cssText = "border: 1px solid var(--bouton-trait, red); background: var(--bouton-fond, red); color: var(--bouton-encre, red)";
  const disque = el.matches(".info-button") ? el.firstElementChild! : el;
  disque.append(temoin);
  const demande = lire(temoin);
  temoin.remove();
  return { rendu: lire(disque), demande };
});
const echelle = (cible: Locator) => cible.evaluate((el) => Number(getComputedStyle(el).scale.replace("none", "1")));
const allerA = (page: Page) => page.getByRole("button", { name: "Aller à", exact: true });
/** Le script chargé et le contour posé : la souris bouge jusque-là, car un mouvement fait pendant le chargement est perdu. */
const deformer = (page: Page) => expect(async () => {
  await survoler(page, allerA(page), .3);
  await survoler(page, allerA(page), .7);
  expect((await forme(allerA(page))).etat).toBe("plein");
}).toPass();

for (const [largeur, mot] of [[375, false], [1099, false], [1100, true]] as const) {
  test(`« Aller à » à ${largeur} px : ${mot ? "une pilule avec son mot" : "un bouton rond"}, aux couleurs du système`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 });
    await ouvrir(page, "/fr/meteo");
    const box = (await allerA(page).boundingBox())!;
    expect(box.height).toBeCloseTo(44, 1);
    if (mot) expect(box.width).toBeGreaterThan(80);
    else expect(box.width).toBeCloseTo(44, 1);
    expect((await allerA(page).locator("span").boundingBox())!.width > 1).toBe(mot);
    const { rendu, demande } = await couleurs(allerA(page));
    expect(rendu).toEqual(demande);
  });
}

test("« Aller à » se déforme à la souris et se resserre à l'appui, sauf avec « réduire les animations »", async ({ page }) => {
  await ouvrir(page, "/fr/meteo");
  await deformer(page);
  await repos(allerA(page)).toMatchObject({ etat: "plein", contour: expect.stringMatching(/^path\(/) });
  await page.mouse.down();
  await expect.poll(() => taille(allerA(page), .7)).toBeLessThan(.86);
  await page.mouse.move(1, 700);
  await page.mouse.up();
  await repos(allerA(page)).toMatchObject({ etat: null, contour: "" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await survoler(page, allerA(page));
  await page.mouse.down();
  await page.waitForTimeout(300);
  expect(await echelle(allerA(page))).toBe(1);
  await expect(page.locator("[data-liquide]")).toHaveCount(0);
});

test("sur l'accueil, « Aller à » est le même bouton qu'ailleurs, et revenir n'y laisse aucune forme", async ({ page }) => {
  await openHome(page);
  const { rendu, demande } = await couleurs(allerA(page));
  expect(rendu).toEqual(demande);
  expect(rendu[2], "aucun contour").toBe("rgba(0, 0, 0, 0)");
  await deformer(page);
  await page.locator(".nav-main").getByRole("link", { name: "Météo" }).click();
  await expect(page).toHaveURL(/\/fr\/meteo$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/fr$/);
  await page.mouse.move(1, 700);
  await expect(page.locator("[data-liquide]")).toHaveCount(0);
});

test.describe("le « i » d'information", () => {
  const info = (page: Page) => page.locator(".meteo-source .info-button");
  const disque = (page: Page) => info(page).locator("> span");

  test("un petit disque aux couleurs du système, dans une cible de 44 px", async ({ page }) => {
    await ouvrir(page, "/fr/meteo");
    const cible = (await info(page).boundingBox())!;
    expect(Math.min(cible.width, cible.height)).toBeGreaterThanOrEqual(43.9);
    expect((await disque(page).boundingBox())!.width).toBeCloseTo(24, 0);
    const ferme = await couleurs(info(page));
    expect(ferme.rendu).toEqual(ferme.demande);
    await info(page).click();
    await expect(info(page)).toHaveAttribute("aria-expanded", "true");
    const { accent, accentInk } = PALETTE.light;
    await expect.poll(async () => (await couleurs(info(page))).rendu).toEqual([accent, accentInk, accent].map(rgb));
    expect((await couleurs(info(page))).demande).toEqual([accent, accentInk, accent].map(rgb));
  });

  test("le disque s'écrase à l'appui, partout dans la cible, sans contour liquide", async ({ page }) => {
    await ouvrir(page, "/fr/meteo");
    // Le script est chargé : s'il n'y a pas de contour sur le « i », c'est voulu.
    await deformer(page);
    // Dans la cible de 44 px, mais hors du disque de 24 px.
    await survoler(page, info(page), .12, .5);
    await page.mouse.down();
    await expect.poll(() => echelle(disque(page))).toBeLessThan(.95);
    expect((await info(page).boundingBox())!.width).toBeGreaterThanOrEqual(43.9);
    await expect(page.locator("[data-liquide]")).toHaveCount(0);
    await page.mouse.up();
    await expect.poll(() => echelle(disque(page))).toBe(1);
  });

  for (const mode of [{ reducedMotion: "reduce" }, { forcedColors: "active" }] as const) {
    test(`${JSON.stringify(mode)} : rien ne s'écrase, l'état ouvert reste marqué`, async ({ page }) => {
      await page.emulateMedia(mode);
      await ouvrir(page, "/fr/meteo");
      await survoler(page, info(page));
      await page.mouse.down();
      await page.waitForTimeout(300);
      expect(await echelle(disque(page))).toBe(1);
      await page.mouse.up();
      await expect(info(page)).toHaveAttribute("aria-expanded", "true");
      // Comparé au fond de la page : en contraste forcé, un disque de cette couleur ne se voit pas.
      const fondDePage = await page.locator("body").evaluate((el) => getComputedStyle(el).backgroundColor);
      await expect.poll(async () => ["rgba(0, 0, 0, 0)", fondDePage].includes((await couleurs(info(page))).rendu[0])).toBe(false);
    });
  }
});

test.describe("noms de points et replis : le système, sans soulignement", () => {
  // Soixante caractères au plus, avec un mot composé comme sur les cartes suisses.
  const NOM = "Obergletscherhüttenwegverzweigungspunkt fictif du versant";
  const nom = (page: Page) => page.getByRole("list", { name: "Points de passage" }).getByRole("button", { name: NOM, exact: true });
  const repli = (page: Page) => page.getByTestId("elsewhere").locator("> summary");
  const signe = (cible: Locator) => cible.evaluate((el) => getComputedStyle(el, "::before").content.split(" / ")[0]);
  const ouvert = (cible: Locator) => cible.evaluate((el) => (el.parentElement as HTMLDetailsElement).open);

  async function ouvrirEtape(page: Page, etape: string) {
    await openMap(page);
    await importTrack(page, "montee-fictive.gpx");
    await page.getByRole("tab", { name: "Organisation" }).click();
    await goToStep(page, etape);
  }
  async function ajouterPoint(page: Page) {
    await ouvrirEtape(page, "Itinéraire");
    await page.getByLabel("Nom du point").fill(NOM);
    await page.getByLabel("Au kilomètre").fill("3");
    await page.getByRole("button", { name: "Ajouter ce point" }).click();
    await expect(nom(page)).toBeVisible();
  }

  for (const largeur of [375, 1280]) {
    test(`à ${largeur} px : ni soulignement ni débordement, 44 px au moins, texte à gauche`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await ajouterPoint(page);
      const mesurer = (cible: Locator) => cible.evaluate((el) => {
        const css = getComputedStyle(el);
        const texte = document.createRange();
        texte.selectNodeContents(el);
        const bouton = el.getBoundingClientRect();
        const ligne = texte.getBoundingClientRect();
        const cadre = el.closest("li, details")!.getBoundingClientRect();
        return {
          souligne: css.textDecorationLine, aligne: css.textAlign, voile: css.backgroundColor, hauteur: bouton.height,
          dedans: ligne.left >= bouton.left && ligne.right <= bouton.right && bouton.right <= cadre.right + 1,
          lignes: ligne.height / parseFloat(css.lineHeight), page: document.documentElement.scrollWidth <= innerWidth,
        };
      });
      const long = await mesurer(nom(page));
      expect(long).toMatchObject({ souligne: "none", aligne: "left", dedans: true, page: true });
      expect(long.voile).not.toBe("rgba(0, 0, 0, 0)");
      if (largeur === 375) expect(long.lignes, "le nom long passe à la ligne").toBeGreaterThan(1.5);
      const court = await mesurer(page.getByRole("button", { name: "Col fictif", exact: true }));
      expect(court.hauteur).toBeCloseTo(44, 0);
      await goToStep(page, "Conditions");
      await repli(page).scrollIntoViewIfNeeded();
      const ligne = await mesurer(repli(page));
      expect(ligne).toMatchObject({ souligne: "none", aligne: "left", dedans: true });
      expect(ligne.voile).not.toBe("rgba(0, 0, 0, 0)");
      expect(ligne.hauteur).toBeGreaterThanOrEqual(43.9);
    });
  }

  test("un repli s'ouvre et se ferme au clavier, son signe dit l'état", async ({ page }) => {
    await ouvrirEtape(page, "Conditions");
    await repli(page).focus();
    for (const [touche, etat, marque] of [["Enter", true, '"−"'], ["Space", false, '"+"']] as const) {
      await page.keyboard.press(touche);
      expect(await ouvert(repli(page)), touche).toBe(etat);
      expect(await signe(repli(page)), touche).toBe(marque);
    }
    await expect(page.locator("[data-liquide]")).toHaveCount(0);
  });

  test("à la souris, le nom et le repli suivent le pointeur ; le signe du repli reste", async ({ page }) => {
    await ajouterPoint(page);
    const deformerDe = (cible: Locator) => expect(async () => {
      await survoler(page, cible, .3);
      await survoler(page, cible, .7);
      expect((await forme(cible)).etat).toBe("plein");
    }).toPass();
    await deformerDe(nom(page));
    await goToStep(page, "Conditions");
    await deformerDe(repli(page));
    expect(await signe(repli(page))).toBe('"+"');
    await page.mouse.down();
    await expect.poll(() => taille(repli(page), .7)).toBeLessThan(.86);
    await page.mouse.up();
    expect(await ouvert(repli(page))).toBe(true);
    expect(await signe(repli(page))).toBe('"−"');
  });

  for (const mode of [{ reducedMotion: "reduce" }, { forcedColors: "active" }] as const) {
    test(`${JSON.stringify(mode)} : rien ne se déforme, le repli s'ouvre et garde son signe`, async ({ page }) => {
      await page.emulateMedia(mode);
      await ouvrirEtape(page, "Conditions");
      await survoler(page, repli(page));
      await page.mouse.down();
      await page.waitForTimeout(300);
      expect(await echelle(repli(page))).toBe(1);
      await page.mouse.up();
      expect(await ouvert(repli(page))).toBe(true);
      expect(await signe(repli(page))).toBe('"−"');
      await expect(page.locator("[data-liquide]")).toHaveCount(0);
    });
  }
});

test.describe("noms de glaciers et sommaire de la synthèse : le système", () => {
  const GLACIERS = "/fr/climat/glaciers-suisses";
  const glaciers = (page: Page) => page.getByRole("table").getByRole("button");
  const sommaire = (page: Page) => page.getByRole("navigation", { name: "Sommaire de la synthèse" }).getByRole("button");

  async function ouvrirSommaire(page: Page) {
    await openMap(page);
    await importTrack(page, "montee-fictive.gpx");
    await page.getByRole("tab", { name: "Organisation" }).click();
    await page.getByTestId("synthesis").getByRole("button", { name: /^Synthèse de la sortie/ }).click();
    await expect(sommaire(page).first()).toBeVisible();
  }
  const ecrans = [
    { nom: "noms de glaciers", ouvrir: (page: Page) => ouvrir(page, GLACIERS), boutons: glaciers },
    { nom: "sommaire", ouvrir: ouvrirSommaire, boutons: sommaire },
  ];

  for (const ecran of ecrans) {
    for (const largeur of [375, 768, 1280]) {
      test(`${ecran.nom} à ${largeur} px : boutons discrets de 44 px, texte à gauche, aucun mot coupé, sans se toucher`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: 800 });
        await ecran.ouvrir(page);
        await expect(ecran.boutons(page).first()).toBeVisible();
        const boutons = await ecran.boutons(page).evaluateAll((nodes) => nodes.map((el) => {
          const css = getComputedStyle(el);
          const texte = document.createRange();
          texte.selectNodeContents(el);
          const { left, right, top, bottom } = el.getBoundingClientRect();
          const lignes = [...texte.getClientRects()];
          const coupes: string[] = [];
          const feuilles = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          while (feuilles.nextNode()) {
            for (const mot of feuilles.currentNode.textContent!.matchAll(/[^\s-]+/g)) {
              texte.setStart(feuilles.currentNode, mot.index);
              texte.setEnd(feuilles.currentNode, mot.index + mot[0].length);
              if (texte.getClientRects().length > 1) coupes.push(mot[0]);
            }
          }
          return {
            coupes, nom: el.textContent, discret: el.matches(".button.button-quiet.button-petit"), souligne: css.textDecorationLine, decalage: Math.max(...lignes.map((l) => l.left - left - parseFloat(css.paddingLeft) - parseFloat(css.borderLeftWidth))), voile: css.backgroundColor,
            dedans: lignes.every((l) => l.left >= left && l.right <= right && l.top >= top && l.bottom <= bottom), left, right, top, bottom,
          };
        }));
        expect(boutons.length).toBeGreaterThanOrEqual(10);
        for (const [i, bouton] of boutons.entries()) {
          expect(bouton, bouton.nom!).toMatchObject({ discret: true, souligne: "none", dedans: true, coupes: [] });
          expect(bouton.decalage, `${bouton.nom} : chaque ligne part du bord gauche`).toBeLessThan(1);
          expect(bouton.voile, bouton.nom!).not.toBe("rgba(0, 0, 0, 0)");
          expect(bouton.bottom - bouton.top, bouton.nom!).toBeGreaterThanOrEqual(43.9);
          for (const autre of boutons.slice(i + 1)) {
            const ecart = Math.max(autre.left - bouton.right, bouton.left - autre.right, autre.top - bouton.bottom, bouton.top - autre.bottom);
            expect(ecart, `${bouton.nom} et ${autre.nom}`).toBeGreaterThanOrEqual(3.5);
          }
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      });
    }

    test(`${ecran.nom} : le contour suit la souris et se resserre à l'appui`, async ({ page }) => {
      await ecran.ouvrir(page);
      const bouton = ecran.boutons(page).nth(1);
      await expect(async () => {
        await survoler(page, bouton, .3);
        await survoler(page, bouton, .7);
        expect((await forme(bouton)).etat).toBe("plein");
      }).toPass();
      await page.mouse.down();
      await expect.poll(() => taille(bouton, .7)).toBeLessThan(.86);
      await page.mouse.up();
    });
  }
});
